import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Not, Repository } from 'typeorm';
import Stripe from 'stripe';
import { getEnvironment } from '../../config/environment';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { SubscriptionStatus } from '../shared/enums/domain.enums';
import { UserEntity } from '../users/entities/user.entity';
import { UserPlan } from '../users/entities/user.enums';
import { isDowngrade } from './subscription-plans';
import { ChangePlanDto } from './dto/change-plan.dto';
import { ScheduleDowngradeDto } from './dto/schedule-downgrade.dto';
import { CreateCheckoutSessionDto } from './dto/create-checkout-session.dto';
import { SubscriptionEntity } from './entities/subscription.entity';
import { SubscriptionPlanEntity } from './entities/subscription-plan.entity';
import { StripeEventEntity } from './entities/stripe-event.entity';
import { BillingPeriod, UpdateSubscriptionDto } from './dto/update-subscription.dto';
import { mapSubscriptionEntity, mapSubscriptionPlans, mapSubscriptionPlanEntity } from './subscriptions.mapper';
import { StripeClient } from './stripe.client';
import { CareCircleMemberEntity } from '../circle/entities/care-circle-member.entity';
import { CircleMemberStatus } from '../shared/enums/domain.enums';
import { FeatureFlagsService } from '../platform-config/feature-flags.service';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { EmailService } from '../notifications/email.service';
import { UserPreferencesEntity } from '../users/entities/user-preferences.entity';
import { CareProfileEntity } from '../profiles/entities/care-profile.entity';

type SubscriptionAuditContext = {
  userId: string;
  userEmail: string;
  userFullName: string | null;
  ipAddress: string | null | undefined;
  userAgent: string | null | undefined;
};

const UNIQUE_VIOLATION = '23505';

/**
 * Statuses that entitle the user to their paid plan.
 *
 * Everything else falls back to Essential. The previous implementation assigned the paid
 * plan from the price id regardless of status, so a cancelled or unpaid subscription kept
 * full access until someone noticed.
 */
const ENTITLING_STATUSES = new Set<SubscriptionStatus>([SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING]);

@Injectable()
export class SubscriptionsService {
  private readonly logger = new Logger(SubscriptionsService.name);

  constructor(
    @InjectRepository(SubscriptionEntity)
    private readonly subscriptionRepository: Repository<SubscriptionEntity>,
    @InjectRepository(SubscriptionPlanEntity)
    private readonly planRepository: Repository<SubscriptionPlanEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    @InjectRepository(CareCircleMemberEntity)
    private readonly circleMemberRepository: Repository<CareCircleMemberEntity>,
    @InjectRepository(CareProfileEntity)
    private readonly careProfileRepository: Repository<CareProfileEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
    @InjectRepository(StripeEventEntity)
    private readonly stripeEventRepository: Repository<StripeEventEntity>,
    private readonly stripe: StripeClient,
    private readonly featureFlags: FeatureFlagsService,
    private readonly entitlements: EntitlementsService,
    // Only to tell a paused member that their access has gone and why. Nothing else in this
    // service sends mail; billing speaks through Stripe's own receipts.
    private readonly email: EmailService,
    // Only to move the account off a profile that has just been archived, so nobody opens
    // the app onto a read-only record with no explanation.
    @InjectRepository(UserPreferencesEntity)
    private readonly userPreferenceRepository: Repository<UserPreferencesEntity>,
  ) {}

  /**
   * Plans come from the database now, so pricing and copy are editable from the admin console
   * without a deploy. `subscription-plans.ts` remains only as the fallback for an environment
   * whose plan table has not been seeded yet.
   */
  async getPlans() {
    const rows = await this.planRepository.find({ where: { isPublic: true }, order: { sortOrder: 'ASC' } });

    if (rows.length === 0) {
      return mapSubscriptionPlans();
    }

    return rows.map((row) => mapSubscriptionPlanEntity(row));
  }

  /**
   * Starts a 14-day trial on the plan chosen before registration.
   *
   * No Stripe object and no card. A Stripe checkout session collects payment details the
   * moment it opens, so running registration through it was why people were asked for a card
   * during what was supposed to be a free trial. The card is collected at the end of the
   * trial instead, through the ordinary checkout flow.
   *
   * Without this the account kept the column default of `essential` and landed on the free
   * plan regardless of what was chosen on the pricing page.
   */
  async startTrial(userId: string, plan: UserPlan, billingPeriod: 'monthly' | 'annual' = 'annual') {
    // There is no trial to start on a plan nobody can select.
    if (plan === UserPlan.ESSENTIAL) return null;

    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) return null;

    const existing = await this.subscriptionRepository.findOne({ where: { userId } });
    // Registration can be retried, and a second call must not extend the trial.
    if (existing) return existing;

    const now = new Date();
    const subscription = this.subscriptionRepository.create({
      userId,
      plan,
      status: SubscriptionStatus.TRIALING,
      stripeCustomerId: user.stripeCustomerId ?? null,
      stripeSubscriptionId: null,
      stripePriceId: null,
      trialEndsAt: this.addDays(now, 14),
      currentPeriodStart: now,
      currentPeriodEnd: this.addDays(now, billingPeriod === 'annual' ? 365 : 30),
      cancelAtPeriodEnd: false,
    });

    const saved = await this.subscriptionRepository.save(subscription);

    user.plan = plan;
    await this.userRepository.save(user);

    return saved;
  }

  async createEmbeddedCheckoutSession(
    userId: string,
    userEmail: string,
    dto: CreateCheckoutSessionDto,
    context: SubscriptionAuditContext,
  ) {
    // The kill switch admins see as "Subscription checkout" in the console. It was defined
    // in the flag registry but checked nowhere, so turning it off did nothing — the same gap
    // `waitlist_mode` had. Enforced here, before any Stripe object is created, so flipping it
    // stops new subscriptions immediately. Existing ones keep billing and renewing, which is
    // what the flag's stated impact promises.
    if (!(await this.featureFlags.isEnabled('subscription_checkout'))) {
      throw new ForbiddenException('Subscriptions are not available right now.');
    }

    if (dto.plan === UserPlan.ESSENTIAL) {
      throw new BadRequestException('The Essential plan does not require checkout.');
    }

    const { user } = await this.loadUserAndSubscription(userId);
    const priceId = this.getPriceId(dto.plan, dto.billingPeriod);
    const customerId = await this.ensureStripeCustomer(user, userEmail);
    const env = getEnvironment();
    const returnUrl = `${env.frontendUrl.replace(/\/+$/, '')}/settings?billing=return&session_id={CHECKOUT_SESSION_ID}`;

    const session = await this.stripe.client.checkout.sessions.create(
      {
        mode: 'subscription',
        ui_mode: 'embedded',
        customer: customerId,
        line_items: [{ price: priceId, quantity: 1 }],
        return_url: returnUrl,
        allow_promotion_codes: true,
        // Carried on both the session and the subscription: the session metadata is what
        // `checkout.session.completed` arrives with, the subscription metadata is what every
        // later `customer.subscription.*` and invoice event can be traced back through.
        metadata: { userId, plan: dto.plan, billingPeriod: dto.billingPeriod },
        subscription_data: {
          metadata: { userId, plan: dto.plan, billingPeriod: dto.billingPeriod },
        },
      },
      {
        // A network timeout on this call used to risk a second session — and a second
        // subscription — on retry. Keyed on the user and price so a genuine later purchase
        // of a different plan is still a distinct request.
        idempotencyKey: `checkout:${userId}:${priceId}`,
      },
    );

    if (!session.client_secret) {
      throw new InternalServerErrorException('Stripe did not return an embedded checkout client secret.');
    }

    await this.logAudit(context, {
      action: 'create_checkout_session',
      resourceType: 'subscription',
      resourceId: null,
      metadata: { plan: dto.plan, billingPeriod: dto.billingPeriod, priceId, stripeSessionId: session.id },
    });

    return { clientSecret: session.client_secret, sessionId: session.id };
  }

  /**
   * A Stripe-hosted page where the customer can change their card, see invoices, and cancel.
   * Cheaper to use than to rebuild, and it keeps PCI scope out of this codebase entirely.
   */
  async createBillingPortalSession(userId: string, context: SubscriptionAuditContext) {
    const { user } = await this.loadUserAndSubscription(userId);
    if (!user.stripeCustomerId) {
      throw new BadRequestException('There is no billing account for this user yet.');
    }

    const env = getEnvironment();
    const returnUrl = env.stripePortalReturnUrl || `${env.frontendUrl.replace(/\/+$/, '')}/settings`;

    const session = await this.stripe.client.billingPortal.sessions.create({
      customer: user.stripeCustomerId,
      return_url: returnUrl,
      ...(await this.portalConfiguration()),
    });

    await this.logAudit(context, {
      action: 'create_billing_portal_session',
      resourceType: 'subscription',
      resourceId: null,
      metadata: { stripeCustomerId: user.stripeCustomerId },
    });

    return { url: session.url };
  }

  /**
   * A portal configuration with plan switching turned off.
   *
   * Stripe's portal is where cards are replaced, invoices are read and subscriptions are
   * cancelled — all of which Welluna is happy to hand over. Plan switching is the one thing
   * it must not offer, because the portal has no idea how many care profiles the account
   * holds, and a customer who moves from Family to Solo there lands on a plan that allows
   * one profile while holding four. Stripe would have no reason to refuse; it is not Stripe's
   * question to answer.
   *
   * So plans change in the app instead, through `changePlan`, where the profile count is
   * checked first and the customer can be shown exactly which profiles to remove.
   *
   * The configuration is created once and reused. If Stripe refuses to create one, the
   * session is still opened against the account's default configuration: the portal is also
   * how somebody fixes a card that is about to fail, and refusing them that in order to
   * close a hole already closed at checkout, at the API and in the webhook would be the
   * wrong trade. The failure is logged rather than swallowed.
   */
  private portalConfigurationId: string | null = null;

  private async portalConfiguration(): Promise<{ configuration?: string }> {
    if (this.portalConfigurationId) {
      return { configuration: this.portalConfigurationId };
    }

    const env = getEnvironment();
    const site = env.frontendUrl.replace(/\/+$/, '');

    try {
      const configuration = await this.stripe.client.billingPortal.configurations.create({
        business_profile: {
          headline: 'Welluna billing',
          privacy_policy_url: `${site}/privacy`,
          terms_of_service_url: `${site}/terms`,
        },
        features: {
          customer_update: { enabled: true, allowed_updates: ['email', 'address', 'tax_id'] },
          invoice_history: { enabled: true },
          payment_method_update: { enabled: true },
          subscription_cancel: { enabled: true, mode: 'at_period_end' },
          // The point of the whole configuration.
          subscription_update: { enabled: false },
        },
      });

      this.portalConfigurationId = configuration.id;
      return { configuration: configuration.id };
    } catch (error) {
      this.logger.error(
        `Could not create the restricted billing portal configuration: ${(error as Error).message}. ` +
          'Falling back to the account default, which may offer plan switching.',
      );
      return {};
    }
  }

  /**
   * Whether somebody else's plan already covers this account.
   *
   * A care circle member is invited onto an account holder's plan; they are not a customer
   * in their own right and have nothing to pay. Without this, accepting an invitation
   * dropped the invitee straight onto the payment screen, which makes it impossible to
   * actually join a care circle.
   */
  /**
   * Whether this account is somebody else's guest rather than a customer.
   *
   * Two conditions, and both matter. They have to be an accepted, active member of a care
   * profile somebody else owns -- that is who invited them -- and they must own no care
   * profile of their own. Owning one is what an account holder does, and an account holder
   * who happens to have joined a friend's circle still pays for their own plan; covering
   * them would take their subscription away from them.
   */
  private async isCoveredByAnotherAccount(userId: string) {
    const ownsAProfile = await this.careProfileRepository.count({
      where: { ownerId: userId, deletedAt: IsNull() },
    });
    if (ownsAProfile > 0) return false;

    const membership = await this.circleMemberRepository
      .createQueryBuilder('member')
      .innerJoin('member.profile', 'profile')
      .where('member.userId = :userId', { userId })
      .andWhere('member.status = :status', { status: CircleMemberStatus.ACTIVE })
      .andWhere('member.inviteAccepted = true')
      .andWhere('profile.ownerId != :userId', { userId })
      .andWhere('profile.deletedAt IS NULL')
      .getOne();

    return Boolean(membership);
  }

  async getCurrentSubscription(userId: string, context: SubscriptionAuditContext) {
    const { user, subscription } = await this.loadUserAndSubscription(userId);
    const covered = await this.isCoveredByAnotherAccount(userId);

    await this.logAudit(context, {
      action: 'view_subscription',
      resourceType: 'subscription',
      resourceId: subscription?.id ?? null,
      metadata: { plan: subscription?.plan ?? user.plan, coveredByAccountHolder: covered },
    });

    return mapSubscriptionEntity(subscription, user, new Date(), covered);
  }

  async updateSubscription(userId: string, dto: UpdateSubscriptionDto, context: SubscriptionAuditContext) {
    const { user, subscription } = await this.loadUserAndSubscription(userId);
    const currentPlan = subscription?.plan ?? user.plan;

    if (dto.plan === currentPlan && subscription) {
      return mapSubscriptionEntity(subscription, user);
    }


    /*
      Downgrading to the free plan is the one change that needs no payment, so it is the only
      one handled here. Everything else goes through checkout or the billing portal, and the
      plan is set from the Stripe webhook that follows.

      This used to be three conditions joined by AND -- not the free plan, *and* Stripe
      configured, *and* the account already has a Stripe subscription -- so it refused only
      when all three held. An account that had never paid has no `stripeSubscriptionId`,
      which meant `PATCH /subscriptions/me {"plan":"family"}` from the browser moved it onto
      Family with a fresh fourteen-day trial, repeatable for as long as somebody cared to
      send the request. Granting a paid plan is the webhook's job alone.
    */
    if (dto.plan !== UserPlan.ESSENTIAL) {
      throw new BadRequestException(
        subscription?.stripeSubscriptionId
          ? 'Change your paid plan through the billing portal so Stripe can prorate it.'
          : 'Choose a paid plan through checkout.',
      );
    }

    const now = new Date();
    const trialEndsAt = dto.plan === UserPlan.ESSENTIAL ? null : this.addDays(now, 14);
    const currentPeriodEnd = dto.plan === UserPlan.ESSENTIAL ? null : this.addDays(now, dto.billingPeriod === 'annual' ? 365 : 30);

    const nextSubscription =
      subscription ??
      this.subscriptionRepository.create({
        userId,
        stripeCustomerId: user.stripeCustomerId,
        stripeSubscriptionId: user.stripeSubscriptionId,
        stripePriceId: null,
      });

    nextSubscription.plan = dto.plan;
    nextSubscription.status = dto.plan === UserPlan.ESSENTIAL ? SubscriptionStatus.ACTIVE : SubscriptionStatus.TRIALING;
    nextSubscription.trialEndsAt = trialEndsAt;
    nextSubscription.currentPeriodStart = dto.plan === UserPlan.ESSENTIAL ? null : now;
    nextSubscription.currentPeriodEnd = currentPeriodEnd;
    nextSubscription.cancelAtPeriodEnd = false;

    const saved = await this.subscriptionRepository.save(nextSubscription);
    user.plan = dto.plan;
    user.stripeCustomerId = saved.stripeCustomerId;
    user.stripeSubscriptionId = saved.stripeSubscriptionId;
    await this.userRepository.save(user);

    await this.logAudit(context, {
      action: 'update_subscription',
      resourceType: 'subscription',
      resourceId: saved.id,
      metadata: {
        previousPlan: currentPlan,
        plan: dto.plan,
        billingPeriod: dto.billingPeriod ?? null,
        status: saved.status,
      },
    });

    return mapSubscriptionEntity(saved, user);
  }

  /**
   * Move an existing subscription onto a different plan, in place.
   *
   * Every plan change used to go through a fresh embedded checkout, which is correct for a
   * first purchase and wrong for anybody who already pays. `checkout.sessions.create` in
   * `mode: 'subscription'` creates a **second** subscription rather than moving the first;
   * `handleCheckoutCompleted` then overwrote `user.stripeSubscriptionId` with the new id and
   * the original was left running, invisible to the app and still billing the customer every
   * month. Switching plans twice would have left three.
   *
   * Updating the subscription item is what a plan change actually is. Stripe prorates it,
   * the customer keeps one subscription, and `customer.subscription.updated` carries the new
   * plan back through the same single writer every other path uses.
   */
  async changePlan(userId: string, dto: ChangePlanDto, context: SubscriptionAuditContext) {
    if (dto.plan === UserPlan.ESSENTIAL) {
      throw new BadRequestException('Essential is not a paid plan. Cancel the subscription instead.');
    }

    const { user, subscription } = await this.loadUserAndSubscription(userId);
    const currentPlan = subscription?.plan ?? user.plan;

    /*
      A downgrade is a different operation and goes somewhere else.

      Not a tidiness point. This path updates the subscription item immediately and lets
      Stripe prorate it, which on the way *down* means crediting the customer for time they
      have already paid for and have not used — a refund the client explicitly does not
      want, and a day's notice before losing access to records they may still need. The
      other path waits for the period to end and asks first what should stay active.
    */
    if (isDowngrade(currentPlan, dto.plan)) {
      throw new BadRequestException(
        'Moving to a smaller plan takes effect at the end of the period you have already paid for. Use the downgrade flow so you can choose what stays active.',
      );
    }
    const stripeSubscriptionId = subscription?.stripeSubscriptionId ?? user.stripeSubscriptionId;

    // An upgrade can never leave the account over its limits, so there is nothing to check
    // on the way up; `assertCanSwitchToPlan` is what the downgrade path runs instead.
    if (!stripeSubscriptionId || !this.stripe.isConfigured()) {
      throw new BadRequestException('There is no active subscription to change. Choose a plan through checkout.');
    }

    const priceId = this.getPriceId(dto.plan, dto.billingPeriod);
    const current = await this.stripe.client.subscriptions.retrieve(stripeSubscriptionId);

    if (current.status === 'canceled' || current.status === 'incomplete_expired') {
      throw new BadRequestException('This subscription has ended. Choose a plan through checkout.');
    }

    const item = current.items?.data?.[0];
    if (!item) {
      throw new InternalServerErrorException('That Stripe subscription has no billable item to move.');
    }

    if (item.price?.id === priceId) {
      /*
        Stripe is already charging for the plan being asked for, so there is no billing
        change to make — but there may well be records still parked, and that is the half
        of an upgrade people actually notice.

        The two can disagree. A scheduled downgrade that has been applied locally but not
        yet rolled over in Stripe, a webhook that arrived twice, a plan put back by hand in
        the dashboard: in each case the price matches and the archive does not. Returning
        early used to mean "upgrade" quietly did nothing at all, with a 200 to say it had
        worked. Doing the restore first makes the request idempotent in the direction that
        matters: ask twice and nothing breaks, ask once after a half-finished change and it
        finishes it.
      */
      await this.releasePendingDowngrade(userId, 'already on this price');
      // Stripe is the authority on which plan is being paid for, so re-apply what it says
      // rather than what the local row happens to hold; that is also what brings the
      // archived records back, through the one writer every path uses.
      await this.applyStripeSubscription(current);
      await this.restoreParkedRecords(userId, dto.plan);

      const { user: settledUser, subscription: settled } = await this.loadUserAndSubscription(userId);
      return mapSubscriptionEntity(settled, settledUser);
    }

    const updated = await this.stripe.client.subscriptions.update(current.id, {
      // `deleted` on the old item and a new one would be the alternative; replacing by id
      // keeps it a single item and lets Stripe prorate against what was already paid.
      items: [{ id: item.id, price: priceId }],
      proration_behavior: 'create_prorations',
      // A plan change is a decision to continue, so it clears a pending cancellation.
      cancel_at_period_end: false,
      metadata: { ...(current.metadata ?? {}), userId, plan: dto.plan, billingPeriod: dto.billingPeriod },
    });

    await this.applyStripeSubscription(updated);

    // Going up cancels anything that was waiting to go down, and brings back whatever a
    // previous downgrade had parked. "Upgrading again reactivates them instantly" is the
    // promise the archive is sold on; it has to be kept here, not in a nightly job.
    await this.releasePendingDowngrade(userId, 'upgraded');
    await this.restoreParkedRecords(userId, dto.plan);

    await this.logAudit(context, {
      action: 'change_plan',
      resourceType: 'subscription',
      resourceId: subscription?.id ?? null,
      metadata: {
        previousPlan: subscription?.plan ?? user.plan,
        plan: dto.plan,
        billingPeriod: dto.billingPeriod,
        priceId,
        stripeSubscriptionId: updated.id,
      },
    });

    const { user: refreshedUser, subscription: refreshed } = await this.loadUserAndSubscription(userId);
    return mapSubscriptionEntity(refreshed, refreshedUser);
  }

  /**
   * What moving down to `plan` would actually do, before anybody agrees to it.
   *
   * Carries the effective date as well as the three limits, because the date is half the
   * answer: "you would lose two profiles" and "you would lose two profiles on 13 December,
   * and nothing before then" are different sentences, and only the second is true.
   */
  async previewDowngrade(userId: string, plan: UserPlan, context: SubscriptionAuditContext) {
    const { user, subscription } = await this.loadUserAndSubscription(userId);
    const preview = await this.entitlements.getDowngradePreview(userId, plan);

    await this.logAudit(context, {
      action: 'preview_downgrade',
      resourceType: 'subscription',
      resourceId: subscription?.id ?? null,
      metadata: { plan, from: subscription?.plan ?? user.plan },
    });

    return {
      ...preview,
      currentPlan: subscription?.plan ?? user.plan,
      effectiveAt: this.downgradeEffectiveAt(subscription)?.toISOString() ?? null,
    };
  }

  /**
   * When a downgrade would take hold: the end of the period already paid for.
   *
   * Falls back to the trial end for an account still inside one, and to null when Stripe
   * has told us neither — in which case the caller has to say "at the end of your current
   * period" rather than invent a date.
   */
  private downgradeEffectiveAt(subscription: SubscriptionEntity | null) {
    return subscription?.currentPeriodEnd ?? subscription?.trialEndsAt ?? null;
  }

  /**
   * Agree now, apply at the end of the period already paid for.
   *
   * ## Why a Stripe subscription schedule
   *
   * The obvious implementation — update the subscription item with
   * `proration_behavior: 'none'` — changes the price *now* and simply declines to adjust
   * the money, which means the customer is on the smaller plan immediately despite having
   * paid through to the end of the month. The other obvious one, recording it locally and
   * changing Stripe later, leaves Stripe billing the old price until a job we wrote
   * remembers to act, and nothing reconciles the two if it does not.
   *
   * A schedule says the thing we actually mean: this price until this date, then that one.
   * Stripe holds it, Stripe applies it, and `customer.subscription.updated` tells us when
   * it has — which is also what triggers the parking below, so the records and the billing
   * can never move on different days.
   *
   * `end_behavior: 'release'` hands the subscription back once the second phase starts, so
   * it carries on renewing at the new price like any other.
   */
  async scheduleDowngrade(userId: string, dto: ScheduleDowngradeDto, context: SubscriptionAuditContext) {
    const { user, subscription } = await this.loadUserAndSubscription(userId);
    const currentPlan = subscription?.plan ?? user.plan;

    if (!isDowngrade(currentPlan, dto.plan)) {
      throw new BadRequestException('That is not a smaller plan. Change up through the plan picker, which applies at once.');
    }

    // What the owner chose has to fit before Stripe is told anything.
    await this.entitlements.assertSelectionFits(userId, dto.plan, {
      profileIds: dto.keepProfileIds ?? [],
      circleMemberIds: dto.keepCircleMemberIds ?? [],
    });

    const stripeSubscriptionId = subscription?.stripeSubscriptionId ?? user.stripeSubscriptionId;
    if (!stripeSubscriptionId || !this.stripe.isConfigured()) {
      throw new BadRequestException('There is no active subscription to change.');
    }

    /*
      Let go of whatever schedule is already attached, before asking for another.

      Stripe allows one schedule per subscription, so a second `create` is refused outright.
      The id is read from Stripe rather than from our own column on purpose: the two can
      disagree — a schedule that completed, a row cleared by a rollover, a change made in
      the dashboard — and trusting our bookkeeping here would make every later downgrade on
      that account fail with an error about a schedule the customer has never heard of.
    */
    const liveSubscription = await this.stripe.client.subscriptions.retrieve(stripeSubscriptionId);
    const attachedSchedule =
      typeof liveSubscription.schedule === 'string' ? liveSubscription.schedule : liveSubscription.schedule?.id ?? null;

    for (const id of new Set([attachedSchedule, subscription?.stripeScheduleId].filter(Boolean) as string[])) {
      await this.releaseStripeSchedule(id);
    }

    const priceId = dto.plan === UserPlan.ESSENTIAL ? null : this.getPriceId(dto.plan, dto.billingPeriod);
    let scheduleId: string | null = null;
    let effectiveAt = this.downgradeEffectiveAt(subscription);

    if (priceId) {
      const schedule = await this.stripe.client.subscriptionSchedules.create({
        from_subscription: stripeSubscriptionId,
      });
      const phase = schedule.phases[0];

      const updated = await this.stripe.client.subscriptionSchedules.update(schedule.id, {
        end_behavior: 'release',
        phases: [
          {
            // The current phase, repeated verbatim. Stripe replaces the whole array on an
            // update, so leaving it out would rewrite what the customer is paying now.
            items: (phase.items ?? []).map((item) => ({
              price: typeof item.price === 'string' ? item.price : item.price.id,
              quantity: item.quantity ?? 1,
            })),
            start_date: phase.start_date,
            end_date: phase.end_date,
            proration_behavior: 'none',
          },
          {
            items: [{ price: priceId, quantity: 1 }],
            iterations: 1,
            proration_behavior: 'none',
            metadata: { userId, plan: dto.plan, billingPeriod: dto.billingPeriod },
          },
        ],
        metadata: { userId, plan: dto.plan, billingPeriod: dto.billingPeriod },
      });

      scheduleId = updated.id;
      const phaseEnd = updated.phases?.[0]?.end_date;
      if (phaseEnd) effectiveAt = this.fromUnix(phaseEnd);
    } else {
      // Essential is not a Stripe price: it is what is left when a subscription ends. So
      // the "downgrade" is a cancellation at period end, which Stripe already models.
      const cancelled = await this.stripe.client.subscriptions.update(stripeSubscriptionId, {
        cancel_at_period_end: true,
      });
      await this.applyStripeSubscription(cancelled);
      effectiveAt = this.fromUnix(cancelled.cancel_at ?? null) ?? effectiveAt;
    }

    const row =
      subscription ?? this.subscriptionRepository.create({ userId, stripeCustomerId: user.stripeCustomerId, stripeSubscriptionId });
    row.pendingPlan = dto.plan;
    row.pendingPlanEffectiveAt = effectiveAt;
    row.pendingPlanSelection = {
      profileIds: [...new Set(dto.keepProfileIds ?? [])],
      circleMemberIds: [...new Set(dto.keepCircleMemberIds ?? [])],
    };
    row.stripeScheduleId = scheduleId;
    const saved = await this.subscriptionRepository.save(row);

    await this.logAudit(context, {
      action: 'schedule_downgrade',
      resourceType: 'subscription',
      resourceId: saved.id,
      metadata: {
        from: currentPlan,
        plan: dto.plan,
        billingPeriod: dto.billingPeriod,
        effectiveAt: effectiveAt?.toISOString() ?? null,
        keepingProfiles: saved.pendingPlanSelection.profileIds?.length ?? 0,
        keepingCircleMembers: saved.pendingPlanSelection.circleMemberIds?.length ?? 0,
        stripeScheduleId: scheduleId,
      },
    });

    return mapSubscriptionEntity(saved, user);
  }

  /**
   * Change your mind.
   *
   * Nothing has happened yet — that is the whole shape of this feature — so calling it off
   * is releasing a Stripe schedule and forgetting a row. Worth having as its own endpoint
   * rather than "downgrade back to the plan you are on", which reads as a no-op and is not.
   */
  async cancelPendingDowngrade(userId: string, context: SubscriptionAuditContext) {
    const { user, subscription } = await this.loadUserAndSubscription(userId);

    if (!subscription?.pendingPlan) {
      throw new BadRequestException('There is no scheduled plan change to cancel.');
    }

    const was = subscription.pendingPlan;
    await this.releasePendingDowngrade(userId, 'cancelled by the customer');

    // A move to Essential is held as `cancel_at_period_end` rather than a schedule.
    if (was === UserPlan.ESSENTIAL && subscription.stripeSubscriptionId && this.stripe.isConfigured()) {
      const resumed = await this.stripe.client.subscriptions.update(subscription.stripeSubscriptionId, {
        cancel_at_period_end: false,
      });
      await this.applyStripeSubscription(resumed);
    }

    await this.logAudit(context, {
      action: 'cancel_pending_downgrade',
      resourceType: 'subscription',
      resourceId: subscription.id,
      metadata: { plan: was },
    });

    const { user: freshUser, subscription: fresh } = await this.loadUserAndSubscription(userId);
    return mapSubscriptionEntity(fresh, freshUser);
  }

  private async releaseStripeSchedule(scheduleId: string) {
    if (!this.stripe.isConfigured()) return;
    try {
      await this.stripe.client.subscriptionSchedules.release(scheduleId);
    } catch (error) {
      // Already released, already completed, or gone. None of those should stop the local
      // row being cleared — leaving it set would show the customer a change that is not
      // coming.
      this.logger.warn(`Could not release Stripe schedule ${scheduleId}: ${(error as Error).message}`);
    }
  }

  /** Forget a scheduled downgrade, in Stripe and locally. Safe to call when there is none. */
  private async releasePendingDowngrade(userId: string, reason: string) {
    const subscription = await this.subscriptionRepository.findOne({ where: { userId } });
    if (!subscription?.pendingPlan) return;

    if (subscription.stripeScheduleId) {
      await this.releaseStripeSchedule(subscription.stripeScheduleId);
    }

    this.logger.log(`Scheduled downgrade to ${subscription.pendingPlan} for user ${userId} released: ${reason}.`);
    subscription.pendingPlan = null;
    subscription.pendingPlanEffectiveAt = null;
    subscription.pendingPlanSelection = {};
    subscription.stripeScheduleId = null;
    await this.subscriptionRepository.save(subscription);
  }

  /**
   * Cancels at the end of the paid period, in Stripe first.
   *
   * The previous implementation only wrote the local row, so the customer lost access while
   * Stripe carried on charging them — the worst possible direction for this bug to run. The
   * local status is deliberately *not* set to canceled here either: the subscription is still
   * active and paid for until the period ends, and `customer.subscription.updated` will carry
   * the real state back.
   */
  async cancelSubscription(userId: string, context: SubscriptionAuditContext) {
    const { user, subscription } = await this.loadUserAndSubscription(userId);
    if (!subscription || subscription.plan === UserPlan.ESSENTIAL) {
      throw new BadRequestException('There is no paid subscription to cancel.');
    }

    if (subscription.stripeSubscriptionId && this.stripe.isConfigured()) {
      const updated = await this.stripe.client.subscriptions.update(subscription.stripeSubscriptionId, {
        cancel_at_period_end: true,
      });
      await this.applyStripeSubscription(updated);
    } else {
      // No Stripe record to cancel — a locally-created trial, or an unconfigured environment.
      subscription.cancelAtPeriodEnd = true;
      subscription.status = SubscriptionStatus.CANCELED;
      await this.subscriptionRepository.save(subscription);
    }

    const { user: refreshedUser, subscription: refreshed } = await this.loadUserAndSubscription(userId);

    await this.logAudit(context, {
      action: 'cancel_subscription',
      resourceType: 'subscription',
      resourceId: refreshed?.id ?? null,
      metadata: {
        plan: refreshed?.plan ?? null,
        cancelAtPeriodEnd: refreshed?.cancelAtPeriodEnd ?? null,
        currentPeriodEnd: refreshed?.currentPeriodEnd?.toISOString() ?? null,
      },
    });

    return mapSubscriptionEntity(refreshed, refreshedUser);
  }

  /** Undoes a pending cancellation while the period is still running. */
  async resumeSubscription(userId: string, context: SubscriptionAuditContext) {
    const { subscription } = await this.loadUserAndSubscription(userId);
    if (!subscription?.stripeSubscriptionId) {
      throw new BadRequestException('There is no Stripe subscription to resume.');
    }
    if (!subscription.cancelAtPeriodEnd) {
      throw new BadRequestException('This subscription is not scheduled to cancel.');
    }

    const updated = await this.stripe.client.subscriptions.update(subscription.stripeSubscriptionId, {
      cancel_at_period_end: false,
    });
    await this.applyStripeSubscription(updated);

    const { user, subscription: refreshed } = await this.loadUserAndSubscription(userId);

    await this.logAudit(context, {
      action: 'resume_subscription',
      resourceType: 'subscription',
      resourceId: refreshed?.id ?? null,
      metadata: { plan: refreshed?.plan ?? null },
    });

    return mapSubscriptionEntity(refreshed, user);
  }

  // --- Webhooks -------------------------------------------------------------

  /**
   * Entry point for `POST /subscriptions/webhook`.
   *
   * Three properties this has to hold, in order:
   *
   *   1. **Authenticity.** `constructEvent` verifies the signature and rejects a payload
   *      outside the tolerance window, which is what stops a captured body being replayed.
   *   2. **Exactly-once.** Stripe retries anything that is not 2xx, so the event id is
   *      claimed in the database before the handler runs; a duplicate delivery loses the
   *      insert race and returns without re-applying anything.
   *   3. **Never 500 on an event we simply do not handle.** A non-2xx tells Stripe to retry
   *      forever, so an unrecognised type is acknowledged rather than refused.
   */
  async handleWebhook(rawBody: Buffer | undefined, signature: string | undefined) {
    if (!rawBody || !signature) {
      throw new UnauthorizedException('Missing Stripe webhook signature.');
    }

    let event: Stripe.Event;
    try {
      event = this.stripe.constructEvent(rawBody, signature);
    } catch (error) {
      // A missing secret is our fault, not the caller's, and must stay a 500 so Stripe keeps
      // retrying once it is configured. Only an actual verification failure becomes a 401 —
      // that one will never succeed on retry, so telling Stripe to stop is correct.
      if (error instanceof InternalServerErrorException) {
        throw error;
      }

      this.logger.warn(`Rejected Stripe webhook: ${(error as Error).message}`);
      throw new UnauthorizedException('Invalid Stripe webhook signature.');
    }

    if (!(await this.claimEvent(event))) {
      this.logger.log(`Stripe event ${event.id} (${event.type}) already processed; skipping.`);
      return { received: true, duplicate: true };
    }

    try {
      await this.dispatch(event);
      await this.stripeEventRepository.update({ eventId: event.id }, { processedAt: new Date() });
      return { received: true };
    } catch (error) {
      const message = (error as Error).message.slice(0, 500);
      await this.stripeEventRepository.update({ eventId: event.id }, { errorMessage: message });
      this.logger.error(`Stripe event ${event.id} (${event.type}) failed: ${message}`);
      // Rethrown so Stripe retries. The claim row stays unprocessed, and the retry is let
      // through by `claimEvent` precisely because `processedAt` is still null.
      throw error;
    }
  }

  /**
   * Reserves the event id. Returns false when this event has already been applied.
   *
   * Written as an insert that may violate the primary key rather than a read-then-write,
   * because two deliveries of the same event can arrive concurrently and a check-then-act
   * would let both through.
   */
  private async claimEvent(event: Stripe.Event) {
    const existing = await this.stripeEventRepository.findOne({ where: { eventId: event.id } });
    if (existing) {
      // A row left unprocessed means the previous attempt threw. Let the retry run.
      return existing.processedAt === null;
    }

    try {
      await this.stripeEventRepository.insert({ eventId: event.id, eventType: event.type });
      return true;
    } catch (error) {
      if ((error as { code?: string }).code === UNIQUE_VIOLATION) {
        return false;
      }
      throw error;
    }
  }

  private async dispatch(event: Stripe.Event) {
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded':
        await this.handleCheckoutCompleted(event.data.object);
        return;

      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted':
      case 'customer.subscription.paused':
      case 'customer.subscription.resumed':
      case 'customer.subscription.trial_will_end':
        await this.applyStripeSubscription(event.data.object);
        return;

      // Renewals. `paid` is the modern name; `succeeded` still arrives on older API
      // versions, and handling both costs nothing.
      case 'invoice.paid':
      case 'invoice.payment_succeeded':
        await this.syncSubscriptionForInvoice(event.data.object, SubscriptionStatus.ACTIVE);
        return;

      case 'invoice.payment_failed':
        await this.syncSubscriptionForInvoice(event.data.object, SubscriptionStatus.PAST_DUE);
        return;

      // SCA: the customer has to authenticate before the renewal clears. Not yet a failure,
      // but access should not silently continue as if paid.
      case 'invoice.payment_action_required':
        await this.syncSubscriptionForInvoice(event.data.object, SubscriptionStatus.PAST_DUE);
        return;

      case 'charge.refunded':
        await this.handleRefund(event.data.object);
        return;

      case 'charge.dispute.created':
        await this.handleDisputeOpened(event.data.object);
        return;

      case 'charge.dispute.closed':
        await this.handleDisputeClosed(event.data.object);
        return;

      default:
        // Acknowledged, not refused. Stripe sends far more than this service cares about,
        // and a 500 on each would be an endless retry storm.
        this.logger.debug(`Unhandled Stripe event type: ${event.type}`);
    }
  }

  private async handleCheckoutCompleted(session: Stripe.Checkout.Session) {
    const userId = session.metadata?.userId;
    const subscriptionId = typeof session.subscription === 'string' ? session.subscription : session.subscription?.id;
    if (!userId || !subscriptionId) {
      return;
    }

    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      this.logger.warn(`checkout.session.completed referenced unknown user ${userId}.`);
      return;
    }

    const customerId = typeof session.customer === 'string' ? session.customer : session.customer?.id ?? null;
    user.stripeCustomerId = customerId ?? user.stripeCustomerId;
    user.stripeSubscriptionId = subscriptionId;
    await this.userRepository.save(user);

    // The session alone does not carry period dates or the live status. Fetching the
    // subscription makes the local row correct immediately rather than waiting for the
    // `customer.subscription.created` delivery, which may arrive out of order.
    const stripeSubscription = await this.stripe.client.subscriptions.retrieve(subscriptionId);
    await this.applyStripeSubscription(stripeSubscription);
  }

  /** Single writer for subscription state. Every event path funnels through here. */
  private async applyStripeSubscription(stripeSubscription: Stripe.Subscription) {
    const priceId = stripeSubscription.items?.data?.[0]?.price?.id ?? null;
    const plan = this.getPlanForPriceId(priceId);
    const user = await this.findUserForStripeSubscription(stripeSubscription);
    if (!user) {
      this.logger.warn(`No user matches Stripe subscription ${stripeSubscription.id}; ignoring.`);
      return;
    }

    const subscription =
      (await this.subscriptionRepository.findOne({ where: { userId: user.id } })) ??
      this.subscriptionRepository.create({ userId: user.id });

    const customerId =
      typeof stripeSubscription.customer === 'string' ? stripeSubscription.customer : stripeSubscription.customer.id;
    const status = this.toSubscriptionStatus(stripeSubscription.status);
    const item = stripeSubscription.items?.data?.[0];

    subscription.stripeCustomerId = customerId;
    subscription.stripeSubscriptionId = stripeSubscription.id;
    subscription.stripePriceId = priceId;
    subscription.plan = plan;
    subscription.status = status;
    // Period dates moved onto the subscription item in the 2025 API versions; the
    // subscription-level fields remain on older ones. Read both so this survives either.
    subscription.currentPeriodStart = this.fromUnix(
      item?.current_period_start ?? (stripeSubscription as unknown as { current_period_start?: number }).current_period_start,
    );
    subscription.currentPeriodEnd = this.fromUnix(
      item?.current_period_end ?? (stripeSubscription as unknown as { current_period_end?: number }).current_period_end,
    );
    subscription.trialEndsAt = this.fromUnix(stripeSubscription.trial_end);
    subscription.cancelAtPeriodEnd = Boolean(stripeSubscription.cancel_at_period_end);

    await this.subscriptionRepository.save(subscription);
    await this.applyPlanToUser(user, plan, status, stripeSubscription.id, customerId);
  }

  /**
   * The entitlement decision, in one place.
   *
   * A paid plan is granted only while the subscription is actually entitling. Anything else
   * — cancelled, unpaid, incomplete, disputed — falls back to Essential, which is what
   * `EntitlementsService` then enforces limits against.
   */
  private async applyPlanToUser(
    user: UserEntity,
    plan: UserPlan,
    status: SubscriptionStatus,
    stripeSubscriptionId: string | null,
    stripeCustomerId: string | null,
  ) {
    const effectivePlan = ENTITLING_STATUSES.has(status) ? plan : UserPlan.ESSENTIAL;

    if (user.plan !== effectivePlan) {
      this.logger.log(`User ${user.id}: plan ${user.plan} -> ${effectivePlan} (subscription ${status}).`);
    }

    const previousPlan = user.plan;
    user.plan = effectivePlan;
    user.stripeSubscriptionId = stripeSubscriptionId ?? user.stripeSubscriptionId;
    user.stripeCustomerId = stripeCustomerId ?? user.stripeCustomerId;
    await this.userRepository.save(user);

    /*
      The moment the schedule rolls over.

      Stripe moves the subscription to the second phase and sends
      `customer.subscription.updated`; every path funnels through here, so this is where the
      records are parked — the same event, the same transaction of thought. Doing it on a
      timer instead would mean the billing and the records could move on different days, and
      whichever went first would be wrong for as long as the gap lasted.
    */
    if (effectivePlan !== previousPlan) {
      await this.applyPendingSelection(user, effectivePlan);
      await this.restoreParkedRecords(user.id, effectivePlan);
    }

    await this.parkOverflowForPlan(user, effectivePlan);
  }

  /**
   * Park whatever the new plan cannot hold, following the choices the owner made when they
   * agreed to it.
   *
   * Nothing here deletes. Profiles are archived, members are paused, documents are left
   * exactly where they are — being over on storage blocks the next upload and nothing else.
   * A downgrade must never cost more than a cancellation, which keeps everything.
   *
   * Runs only when a pending downgrade matches the plan that has just arrived. A plan
   * change nobody scheduled — an invoice failing, say — parks nothing, because nobody was
   * asked what to keep; `flagPlanTooSmallForProfiles` records that case instead.
   */
  private async applyPendingSelection(user: UserEntity, plan: UserPlan) {
    const subscription = await this.subscriptionRepository.findOne({ where: { userId: user.id } });
    if (!subscription?.pendingPlan || subscription.pendingPlan !== plan) return;

    const keepProfiles = new Set(subscription.pendingPlanSelection?.profileIds ?? []);
    const keepMembers = new Set(subscription.pendingPlanSelection?.circleMemberIds ?? []);
    const now = new Date();

    const profiles = await this.careProfileRepository.find({
      where: { ownerId: user.id, deletedAt: IsNull(), archivedAt: IsNull() },
      select: { id: true, fullName: true },
    });

    const toArchive = profiles.filter((profile) => !keepProfiles.has(profile.id));
    if (toArchive.length > 0) {
      await this.careProfileRepository.update(
        { id: In(toArchive.map((profile) => profile.id)) },
        { archivedAt: now },
      );

      /*
        Move the account off an archived profile if that is where it opens.

        Otherwise the first thing the customer sees on renewal morning is the app sitting on
        a read-only record with every control dead — the single most alarming way to learn
        that a plan change has happened, and the one most likely to read as data loss. The
        profile is fine; it is just no longer the one to land on.
      */
      const archivedIds = toArchive.map((profile) => profile.id);
      const stillActive = profiles.find((profile) => keepProfiles.has(profile.id));

      if (stillActive) {
        await this.userPreferenceRepository
          .createQueryBuilder()
          .update()
          .set({ defaultProfileId: stillActive.id })
          .where('user_id = :userId', { userId: user.id })
          .andWhere('default_profile_id IN (:...archivedIds)', { archivedIds })
          .execute();
      }
    }

    // Members of a profile that has just been archived are left alone: the profile is
    // read-only for everybody, so pausing them as well would be a second restriction doing
    // the same work, and an upgrade would then have to undo two things instead of one.
    const activeProfileIds = profiles.filter((profile) => keepProfiles.has(profile.id)).map((profile) => profile.id);
    let paused = 0;

    if (activeProfileIds.length > 0) {
      const members = await this.circleMemberRepository.find({
        where: activeProfileIds.map((profileId) => ({ profileId, status: CircleMemberStatus.ACTIVE })),
        select: { id: true, email: true, fullName: true, profileId: true },
      });
      const toPause = members.filter((member) => !keepMembers.has(member.id));

      if (toPause.length > 0) {
        await this.circleMemberRepository.update(
          { id: In(toPause.map((member) => member.id)) },
          { status: CircleMemberStatus.PAUSED },
        );
        paused = toPause.length;
        await this.notifyPausedMembers(user, plan, toPause);
      }
    }

    /*
      The schedule has done its job, so let it go rather than merely forgetting the id.

      With `end_behavior: 'release'` Stripe releases it on its own once the second phase
      starts, and releasing an already-released schedule is a no-op that logs a warning —
      so this costs nothing in the normal case and covers the one where the phase ended
      some other way. Clearing the column without it leaves a schedule attached in Stripe
      that nothing on our side knows about, and the next downgrade is refused.
    */
    if (subscription.stripeScheduleId) {
      await this.releaseStripeSchedule(subscription.stripeScheduleId);
    }

    subscription.pendingPlan = null;
    subscription.pendingPlanEffectiveAt = null;
    subscription.pendingPlanSelection = {};
    subscription.stripeScheduleId = null;
    await this.subscriptionRepository.save(subscription);

    this.logger.log(
      `Applied the scheduled move to ${plan} for user ${user.id}: ${toArchive.length} profile(s) archived, ${paused} member(s) paused.`,
    );

    await this.auditLogRepository.save(
      this.auditLogRepository.create({
        userId: user.id,
        action: 'apply_scheduled_downgrade',
        resourceType: 'subscription',
        resourceId: subscription.id,
        metadata: {
          plan,
          archivedProfiles: toArchive.map((profile) => profile.id),
          pausedMembers: paused,
        },
      }),
    );
  }

  /**
   * Tell the people who have just lost access, because nothing else will.
   *
   * A paused member's next visit is a profile that has simply vanished from their account.
   * They did nothing, they were not removed, and without a note from us the only available
   * reading is that the family cut them out.
   *
   * Failures are logged and swallowed: an email that will not send is not a reason to leave
   * the account billing for a plan it is not on.
   */
  private async notifyPausedMembers(
    user: UserEntity,
    plan: UserPlan,
    members: Array<{ email: string; fullName: string | null }>,
  ) {
    const planRow = await this.planRepository.findOne({ where: { key: plan }, select: { key: true, name: true } });
    const planName = planRow?.name ?? plan;
    const accountHolder = user.fullName?.trim() || user.email;

    for (const member of members) {
      try {
        await this.email.sendCircleMemberPaused({
          to: member.email,
          memberName: member.fullName,
          accountHolder,
          planName,
        });
      } catch (error) {
        this.logger.error(`Could not tell ${member.email} that their access is paused: ${(error as Error).message}`);
      }
    }
  }

  /**
   * Bring back whatever a smaller plan had parked, as far as the new one reaches.
   *
   * "Upgrading again reactivates them instantly" is the promise that makes archiving
   * acceptable, so it runs on the plan change itself rather than on a nightly sweep.
   *
   * Order matters: oldest first, and a profile the owner marked as themselves ahead of the
   * rest. Going from Solo back to Duo restores one of three archived profiles, and the one
   * it restores should be predictable rather than whatever the planner returned first.
   */
  private async restoreParkedRecords(userId: string, plan: UserPlan) {
    const limits = await this.entitlements.getLimitsForPlan(plan);

    const archived = await this.careProfileRepository.find({
      where: { ownerId: userId, deletedAt: IsNull(), archivedAt: Not(IsNull()) },
      select: { id: true, isSelf: true, createdAt: true },
      order: { isSelf: 'DESC', createdAt: 'ASC' },
    });
    if (archived.length === 0) return;

    const activeCount = await this.careProfileRepository.count({
      where: { ownerId: userId, deletedAt: IsNull(), archivedAt: IsNull() },
    });
    const room = limits.maxProfiles === null ? archived.length : Math.max(0, limits.maxProfiles - activeCount);
    const restoring = archived.slice(0, room);
    if (restoring.length === 0) return;

    await this.careProfileRepository.update({ id: In(restoring.map((profile) => profile.id)) }, { archivedAt: null });

    // And the members paused on them, as far as the new allowance reaches.
    for (const profile of restoring) {
      const seats = limits.maxCircleMembersPerProfile;
      const activeMembers = await this.circleMemberRepository.count({
        where: { profileId: profile.id, status: Not(In([CircleMemberStatus.INACTIVE, CircleMemberStatus.PAUSED])) },
      });
      const pausedMembers = await this.circleMemberRepository.find({
        where: { profileId: profile.id, status: CircleMemberStatus.PAUSED },
        select: { id: true, createdAt: true },
        order: { createdAt: 'ASC' },
      });
      const memberRoom = seats === null ? pausedMembers.length : Math.max(0, seats - activeMembers);
      const restoreMembers = pausedMembers.slice(0, memberRoom);
      if (restoreMembers.length > 0) {
        await this.circleMemberRepository.update(
          { id: In(restoreMembers.map((member) => member.id)) },
          { status: CircleMemberStatus.ACTIVE },
        );
      }
    }

    // Profiles that stayed active through the downgrade can have paused members too.
    const stillActive = await this.careProfileRepository.find({
      where: { ownerId: userId, deletedAt: IsNull(), archivedAt: IsNull() },
      select: { id: true },
    });
    for (const profile of stillActive) {
      if (restoring.some((restored) => restored.id === profile.id)) continue;
      const seats = limits.maxCircleMembersPerProfile;
      const activeMembers = await this.circleMemberRepository.count({
        where: { profileId: profile.id, status: Not(In([CircleMemberStatus.INACTIVE, CircleMemberStatus.PAUSED])) },
      });
      const pausedMembers = await this.circleMemberRepository.find({
        where: { profileId: profile.id, status: CircleMemberStatus.PAUSED },
        select: { id: true, createdAt: true },
        order: { createdAt: 'ASC' },
      });
      const memberRoom = seats === null ? pausedMembers.length : Math.max(0, seats - activeMembers);
      const restoreMembers = pausedMembers.slice(0, memberRoom);
      if (restoreMembers.length > 0) {
        await this.circleMemberRepository.update(
          { id: In(restoreMembers.map((member) => member.id)) },
          { status: CircleMemberStatus.ACTIVE },
        );
      }
    }

    this.logger.log(`Restored ${restoring.length} archived care profile(s) for user ${userId} on ${plan}.`);
  }

  /**
   * Park whatever a plan cannot hold, when nobody was asked what to keep.
   *
   * `applyPendingSelection` covers the case where the customer chose. This covers every
   * other way an account can end up on a plan too small for it: a price changed by hand in
   * the Stripe dashboard, a subscription lapsing to Essential over an unpaid invoice, a
   * first purchase of a smaller plan than the trial they were on.
   *
   * **It parks rather than refuses.** An earlier version blocked those paths and told the
   * customer to delete care profiles until they fit, which contradicted the rest of the
   * feature: being over an allowance archives, it does not destroy. Refusing also failed in
   * the one direction that matters — a lapsed invoice is not a request we can decline, so
   * the account simply sat over its limit with nothing enforcing anything.
   *
   * **The order is stated, not incidental.** The profile the owner marked as themselves
   * stays, then the oldest: the same order the planner proposes and the same order an
   * upgrade restores in, so a customer who never opened the planner still gets the answer
   * it would have suggested. Nothing is lost either way, which is what makes choosing on
   * their behalf acceptable here and would not make deleting on their behalf acceptable.
   */
  private async parkOverflowForPlan(user: UserEntity, plan: UserPlan) {
    const limits = await this.entitlements.getLimitsForPlan(plan);
    if (limits.maxProfiles === null) return;

    const active = await this.careProfileRepository.find({
      where: { ownerId: user.id, deletedAt: IsNull(), archivedAt: IsNull() },
      select: { id: true, fullName: true, isSelf: true, createdAt: true },
      order: { isSelf: 'DESC', createdAt: 'ASC' },
    });
    if (active.length <= limits.maxProfiles) return;

    const overflow = active.slice(limits.maxProfiles);
    await this.careProfileRepository.update(
      { id: In(overflow.map((profile) => profile.id)) },
      { archivedAt: new Date() },
    );

    this.logger.warn(
      `User ${user.id} landed on "${plan}" (${limits.maxProfiles} care profiles) holding ${active.length}; ` +
        `archived ${overflow.length} without being asked, because the change did not come through the downgrade flow.`,
    );

    await this.auditLogRepository.save(
      this.auditLogRepository.create({
        userId: user.id,
        action: 'plan_over_profile_limit',
        resourceType: 'subscription',
        resourceId: null,
        metadata: {
          plan,
          allowed: limits.maxProfiles,
          held: active.length,
          archived: overflow.map((profile) => profile.id),
          chosenByOwner: false,
        },
      }),
    );
  }

  /**
   * Re-reads the subscription from Stripe after an invoice event rather than trusting the
   * status implied by the event name. A failed renewal that the customer immediately fixes
   * can otherwise leave the local row stuck on `past_due`.
   */
  private async syncSubscriptionForInvoice(invoice: Stripe.Invoice, fallbackStatus: SubscriptionStatus) {
    const subscriptionId = this.subscriptionIdFromInvoice(invoice);
    if (!subscriptionId) {
      return;
    }

    if (this.stripe.isConfigured()) {
      try {
        const stripeSubscription = await this.stripe.client.subscriptions.retrieve(subscriptionId);
        await this.applyStripeSubscription(stripeSubscription);
        return;
      } catch (error) {
        this.logger.warn(`Could not re-read subscription ${subscriptionId}: ${(error as Error).message}`);
      }
    }

    const local = await this.subscriptionRepository.findOne({ where: { stripeSubscriptionId: subscriptionId } });
    if (!local) {
      return;
    }

    local.status = fallbackStatus;
    await this.subscriptionRepository.save(local);

    const user = await this.userRepository.findOne({ where: { id: local.userId } });
    if (user) {
      await this.applyPlanToUser(user, local.plan, fallbackStatus, local.stripeSubscriptionId, local.stripeCustomerId);
    }
  }

  /**
   * A full refund ends the subscription; a partial one does not.
   *
   * Partial refunds are routinely goodwill gestures on an otherwise healthy account, so
   * cancelling on any refund would punish exactly the customers support was trying to help.
   */
  private async handleRefund(charge: Stripe.Charge) {
    const local = await this.localSubscriptionForCharge(charge);
    if (!local?.stripeSubscriptionId) {
      return;
    }

    const fullyRefunded = charge.amount_refunded >= charge.amount;
    if (!fullyRefunded) {
      this.logger.log(`Partial refund on charge ${charge.id}; leaving subscription ${local.stripeSubscriptionId} active.`);
      return;
    }

    await this.cancelStripeSubscriptionImmediately(local.stripeSubscriptionId, `full refund of charge ${charge.id}`);
  }

  /**
   * A dispute freezes access while it is open. Stripe has already pulled the funds back, and
   * continuing to serve a paid plan against money that is gone is the wrong default.
   */
  private async handleDisputeOpened(dispute: Stripe.Dispute) {
    const local = await this.localSubscriptionForCharge(dispute.charge);
    if (!local) {
      return;
    }

    local.status = SubscriptionStatus.PAST_DUE;
    await this.subscriptionRepository.save(local);

    const user = await this.userRepository.findOne({ where: { id: local.userId } });
    if (user) {
      await this.applyPlanToUser(user, local.plan, SubscriptionStatus.PAST_DUE, local.stripeSubscriptionId, local.stripeCustomerId);
    }

    this.logger.warn(`Dispute ${dispute.id} opened; subscription ${local.stripeSubscriptionId} suspended pending outcome.`);
  }

  /** Won disputes restore the subscription; lost ones end it. */
  private async handleDisputeClosed(dispute: Stripe.Dispute) {
    const local = await this.localSubscriptionForCharge(dispute.charge);
    const subscriptionId = local?.stripeSubscriptionId;
    if (!subscriptionId) {
      return;
    }

    if (dispute.status === 'won' || dispute.status === 'warning_closed') {
      if (this.stripe.isConfigured()) {
        const stripeSubscription = await this.stripe.client.subscriptions.retrieve(subscriptionId);
        await this.applyStripeSubscription(stripeSubscription);
      }
      this.logger.log(`Dispute ${dispute.id} closed in our favour; subscription ${subscriptionId} restored.`);
      return;
    }

    await this.cancelStripeSubscriptionImmediately(subscriptionId, `lost dispute ${dispute.id}`);
  }

  private async cancelStripeSubscriptionImmediately(subscriptionId: string, reason: string) {
    if (this.stripe.isConfigured()) {
      try {
        const cancelled = await this.stripe.client.subscriptions.cancel(subscriptionId);
        await this.applyStripeSubscription(cancelled);
        this.logger.log(`Cancelled Stripe subscription ${subscriptionId}: ${reason}.`);
        return;
      } catch (error) {
        // Already cancelled in Stripe is a normal race, not a failure. Fall through to the
        // local write so our state still converges.
        this.logger.warn(`Could not cancel ${subscriptionId} in Stripe (${(error as Error).message}); updating locally.`);
      }
    }

    const local = await this.subscriptionRepository.findOne({ where: { stripeSubscriptionId: subscriptionId } });
    if (!local) {
      return;
    }

    local.status = SubscriptionStatus.CANCELED;
    local.cancelAtPeriodEnd = true;
    await this.subscriptionRepository.save(local);

    const user = await this.userRepository.findOne({ where: { id: local.userId } });
    if (user) {
      await this.applyPlanToUser(user, local.plan, SubscriptionStatus.CANCELED, local.stripeSubscriptionId, local.stripeCustomerId);
    }
  }

  // --- Helpers --------------------------------------------------------------

  private subscriptionIdFromInvoice(invoice: Stripe.Invoice) {
    const raw = invoice as unknown as {
      subscription?: string | { id: string } | null;
      parent?: { subscription_details?: { subscription?: string | { id: string } | null } };
    };

    // `invoice.subscription` moved under `parent.subscription_details` in the 2025 API
    // versions. Both are read so this keeps working across an account version change.
    const candidate = raw.subscription ?? raw.parent?.subscription_details?.subscription ?? null;
    if (!candidate) {
      return null;
    }

    return typeof candidate === 'string' ? candidate : candidate.id;
  }

  /**
   * Resolves a charge to the local subscription row, via the Stripe customer.
   *
   * Deliberately not via the invoice. `Charge.invoice` was removed from the typed surface in
   * the pinned API version, and the charge -> payment intent -> invoice hop is both an extra
   * network call and a shape that has already moved once. The customer id is on the charge,
   * is stable across versions, and is exactly what the local row is keyed on — and this
   * product stores one subscription per user, so the mapping is unambiguous.
   */
  private async localSubscriptionForCharge(charge: Stripe.Charge | string) {
    const resolved = typeof charge === 'string' ? await this.stripe.client.charges.retrieve(charge) : charge;
    const customerRef = resolved.customer;
    if (!customerRef) {
      this.logger.warn(`Charge ${resolved.id} has no customer; cannot map it to a subscription.`);
      return null;
    }

    const customerId = typeof customerRef === 'string' ? customerRef : customerRef.id;
    return this.subscriptionRepository.findOne({ where: { stripeCustomerId: customerId } });
  }

  private addDays(date: Date, days: number) {
    const next = new Date(date);
    next.setUTCDate(next.getUTCDate() + days);
    return next;
  }

  private getPriceId(plan: UserPlan, billingPeriod: BillingPeriod) {
    const env = getEnvironment();
    const prices: Record<string, string> = {
      [`${UserPlan.SOLO}:${BillingPeriod.MONTHLY}`]: env.stripeSoloMonthlyPriceId,
      [`${UserPlan.SOLO}:${BillingPeriod.ANNUAL}`]: env.stripeSoloAnnualPriceId,
      [`${UserPlan.DUO}:${BillingPeriod.MONTHLY}`]: env.stripeDuoMonthlyPriceId,
      [`${UserPlan.DUO}:${BillingPeriod.ANNUAL}`]: env.stripeDuoAnnualPriceId,
      [`${UserPlan.FAMILY}:${BillingPeriod.MONTHLY}`]: env.stripeFamilyMonthlyPriceId,
      [`${UserPlan.FAMILY}:${BillingPeriod.ANNUAL}`]: env.stripeFamilyAnnualPriceId,
    };

    const priceId = prices[`${plan}:${billingPeriod}`];
    if (!priceId) {
      throw new BadRequestException('Stripe price is not configured for this plan.');
    }

    return priceId;
  }

  private getPlanForPriceId(priceId: string | null) {
    if (!priceId) {
      return UserPlan.ESSENTIAL;
    }

    const env = getEnvironment();
    const plans: Record<string, UserPlan> = {
      [env.stripeSoloMonthlyPriceId]: UserPlan.SOLO,
      [env.stripeSoloAnnualPriceId]: UserPlan.SOLO,
      [env.stripeDuoMonthlyPriceId]: UserPlan.DUO,
      [env.stripeDuoAnnualPriceId]: UserPlan.DUO,
      [env.stripeFamilyMonthlyPriceId]: UserPlan.FAMILY,
      [env.stripeFamilyAnnualPriceId]: UserPlan.FAMILY,
    };

    return plans[priceId] ?? UserPlan.ESSENTIAL;
  }

  /**
   * Maps Stripe's status vocabulary onto ours.
   *
   * Note what the default is. This used to return `ACTIVE` for anything unrecognised, which
   * meant `incomplete` and `incomplete_expired` — a subscription whose very first payment
   * never cleared — granted the paid plan. Unknown now fails closed.
   *
   * `incomplete*` maps to `unpaid` rather than gaining its own enum value because the status
   * column is a Postgres enum, and `ALTER TYPE … ADD VALUE` cannot run inside the single
   * transaction these migrations execute in. The distinction does not change entitlement.
   */
  private toSubscriptionStatus(status: Stripe.Subscription.Status): SubscriptionStatus {
    switch (status) {
      case 'active':
        return SubscriptionStatus.ACTIVE;
      case 'trialing':
        return SubscriptionStatus.TRIALING;
      case 'past_due':
        return SubscriptionStatus.PAST_DUE;
      case 'canceled':
        return SubscriptionStatus.CANCELED;
      case 'unpaid':
      case 'incomplete':
      case 'incomplete_expired':
        return SubscriptionStatus.UNPAID;
      case 'paused':
        return SubscriptionStatus.PAST_DUE;
      default:
        this.logger.warn(`Unrecognised Stripe subscription status "${status}"; treating as unpaid.`);
        return SubscriptionStatus.UNPAID;
    }
  }

  private fromUnix(value: number | null | undefined) {
    return typeof value === 'number' ? new Date(value * 1000) : null;
  }

  private async ensureStripeCustomer(user: UserEntity, userEmail: string) {
    if (user.stripeCustomerId) {
      return user.stripeCustomerId;
    }

    const customer = await this.stripe.client.customers.create(
      {
        email: userEmail,
        name: user.fullName ?? undefined,
        metadata: { userId: user.id },
      },
      // Without this, a retried signup creates a second customer for the same person and the
      // two subscriptions then race each other through the webhook.
      { idempotencyKey: `customer:${user.id}` },
    );

    user.stripeCustomerId = customer.id;
    await this.userRepository.save(user);
    return customer.id;
  }

  private async findUserForStripeSubscription(stripeSubscription: Stripe.Subscription) {
    const userId = stripeSubscription.metadata?.userId;
    if (userId) {
      const user = await this.userRepository.findOne({ where: { id: userId } });
      if (user) return user;
    }

    const customerId =
      typeof stripeSubscription.customer === 'string' ? stripeSubscription.customer : stripeSubscription.customer.id;
    return this.userRepository.findOne({ where: { stripeCustomerId: customerId } });
  }

  private async loadUserAndSubscription(userId: string) {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found.');
    }

    const subscription = await this.subscriptionRepository.findOne({ where: { userId } });
    return { user, subscription };
  }

  private async logAudit(
    context: SubscriptionAuditContext,
    payload: {
      action: string;
      resourceType: string;
      resourceId?: string | null;
      metadata?: Record<string, unknown>;
    },
  ) {
    await this.auditLogRepository.save(
      this.auditLogRepository.create({
        userId: context.userId,
        userEmail: context.userEmail,
        userName: context.userFullName ?? context.userEmail,
        action: payload.action,
        resourceType: payload.resourceType,
        resourceId: payload.resourceId ?? null,
        profileId: null,
        ipAddress: context.ipAddress ?? null,
        userAgent: context.userAgent ?? null,
        metadata: payload.metadata ?? {},
      }),
    );
  }
}
