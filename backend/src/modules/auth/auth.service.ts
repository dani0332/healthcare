import { BadRequestException, ForbiddenException, Injectable, Logger, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomBytes, randomInt } from 'crypto';
import { CareCircleMemberEntity } from '../circle/entities/care-circle-member.entity';
import { findInviteByToken } from '../circle/invite-lookup';
import { invitedEmailLockMessage } from '../circle/invite-email-lock';
import { getEnvironment } from '../../config/environment';
import { SecurityTokenPurpose, UserPlan } from '../users/entities/user.enums';
import { UserEntity } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { AuthResponsePayload, AuthTokenPair } from './auth.types';
import { mapUserToAuthResponse, normalizeEmail } from './auth.utils';
import { PasswordService } from './services/password.service';
import { AuthSessionService } from './services/auth-session.service';
import { MfaService } from './services/mfa.service';
import { EmailService } from '../notifications/email.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { AUTH_LOGIN_PORTALS, type AuthLoginPortal , EMAIL_CODE_TTL_MINUTES } from './auth.constants';

/**
 * The plan a trial starts on when registration carried no choice.
 *
 * The entry tier, so somebody who signed up without passing through pricing still gets a
 * working account for fourteen days and can change plan from Settings.
 */
const DEFAULT_TRIAL_PLAN = UserPlan.SOLO;

@Injectable()
export class AuthService {
  private readonly env = getEnvironment();
  private readonly logger = new Logger(AuthService.name);
  private readonly verificationResendCooldownMs = 60 * 1000;

  constructor(
    private readonly usersService: UsersService,
    private readonly passwordService: PasswordService,
    private readonly authSessionService: AuthSessionService,
    private readonly mfaService: MfaService,
    private readonly emailService: EmailService,
    private readonly subscriptionsService: SubscriptionsService,
    /**
     * Read directly, rather than through CircleService, because the circle module imports
     * this one -- registration only needs to compare one address against one row.
     */
    @InjectRepository(CareCircleMemberEntity)
    private readonly circleRepository: Repository<CareCircleMemberEntity>,
  ) {}

  private buildTokenEnvelope(pair: AuthTokenPair) {
    return {
      accessToken: pair.accessToken,
      refreshToken: pair.refreshToken,
      accessExpiresAt: pair.accessExpiresAt,
      refreshExpiresAt: pair.refreshExpiresAt,
    };
  }

  private async buildEmailVerificationChallenge(user: UserEntity) {
    const code = randomInt(100000, 1000000).toString();
    const tokenHash = this.passwordService.hashToken(code);
    const expiresAt = new Date(Date.now() + EMAIL_CODE_TTL_MINUTES * 60 * 1000);

    await this.usersService.createSecurityToken(user.id, SecurityTokenPurpose.EMAIL_VERIFICATION, tokenHash, expiresAt, {
      purpose: SecurityTokenPurpose.EMAIL_VERIFICATION,
      generatedAt: new Date().toISOString(),
      delivery: 'email_otp',
    });

    return {
      code,
      link: `${this.env.frontendUrl}/auth/verify-email`,
    };
  }

  private async buildLoginVerificationChallenge(user: UserEntity, rememberMe?: boolean) {
    const code = randomInt(100000, 1000000).toString();
    const tokenHash = this.passwordService.hashToken(code);
    const expiresAt = new Date(Date.now() + EMAIL_CODE_TTL_MINUTES * 60 * 1000);

    await this.usersService.createSecurityToken(user.id, SecurityTokenPurpose.LOGIN_VERIFICATION, tokenHash, expiresAt, {
      purpose: SecurityTokenPurpose.LOGIN_VERIFICATION,
      generatedAt: new Date().toISOString(),
      delivery: 'email_otp',
      // Carried on the challenge because the choice is made at the password step and the
      // session is not issued until the emailed code comes back.
      rememberMe: Boolean(rememberMe),
    });

    return {
      code,
      link: `${this.env.frontendUrl}/auth/verify-login`,
    };
  }

  private async buildSecurityToken(user: UserEntity, purpose: SecurityTokenPurpose, path: string) {
    const token = randomBytes(32).toString('hex');
    const tokenHash = this.passwordService.hashToken(token);
    const expiresAt = new Date(Date.now() + (purpose === SecurityTokenPurpose.PASSWORD_RESET ? 1000 * 60 * 60 : 1000 * 60 * 60 * 24));

    await this.usersService.createSecurityToken(user.id, purpose, tokenHash, expiresAt, {
      purpose,
      generatedAt: new Date().toISOString(),
    });

    return {
      token,
      link: `${this.env.frontendUrl}${path}?token=${encodeURIComponent(token)}`,
    };
  }

  private async deliverAuthEmailOrThrow(
    context: string,
    userMessage: string,
    deliver: () => Promise<void>,
  ) {
    try {
      await deliver();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown email delivery error.';
      this.logger.error(`${context} failed: ${message}`);
      throw new ServiceUnavailableException(userMessage);
    }
  }

  private async deliverAuthEmailBestEffort(context: string, deliver: () => Promise<void>) {
    try {
      await deliver();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown email delivery error.';
      this.logger.warn(`${context} failed after the main action succeeded: ${message}`);
    }
  }

  async register(
    dto: {
      email: string;
      password: string;
      fullName: string;
      plan?: UserPlan;
      billingPeriod?: 'monthly' | 'annual';
      inviteToken?: string;
    },
    ipAddress?: string,
  ): Promise<AuthResponsePayload> {
    // An account opened from an invite link has to be the invited address. Blocking this
    // only at acceptance let anybody holding a forwarded link register with their own
    // address, verify it, and be refused at the last step -- by which point an account
    // exists that the invitation was never for.
    if (dto.inviteToken) {
      const invite = await findInviteByToken(this.circleRepository, dto.inviteToken);

      if (!invite) {
        throw new BadRequestException('This invite link is invalid.');
      }

      // Spent first. Acceptance clears the expiry, so the other order reports every
      // already-used link as expired and sends people off to ask for a replacement they
      // do not need -- the same trap the accept path had.
      if (invite.spent) {
        throw new BadRequestException('This invite link has already been used.');
      }

      if (invite.expired) {
        throw new BadRequestException('This invite link has expired. Please request a new invitation.');
      }

      if (invite.email !== normalizeEmail(dto.email)) {
        throw new ForbiddenException(invitedEmailLockMessage(invite.email));
      }
    }

    const passwordHash = await this.passwordService.hash(dto.password);
    const user = await this.usersService.createUser({
      email: normalizeEmail(dto.email),
      passwordHash,
      fullName: dto.fullName,
    });

    /**
     * Every new account gets its 14-day trial, with no Stripe object and no card.
     *
     * The plan chosen at pricing is used when there is one. When there is not — somebody who
     * reached /signup directly — the entry plan is used rather than no plan at all. Leaving
     * it unset meant the account kept the column default of `essential`, which the paywall
     * treats as unpaid, so a brand new account's first screen was a demand for payment
     * instead of the dashboard.
     *
     * Best-effort: a trial that failed to start is recoverable, whereas failing registration
     * would leave an account created but unusable and unverifiable.
     */
    try {
      await this.subscriptionsService.startTrial(
        user.id,
        dto.plan ?? DEFAULT_TRIAL_PLAN,
        dto.billingPeriod ?? 'annual',
      );
    } catch (error) {
      this.logger.error(`Could not start the trial for ${user.email}: ${(error as Error).message}`);
    }

    const verification = await this.buildEmailVerificationChallenge(user);
    await this.deliverAuthEmailOrThrow(
      'Registration verification email delivery',
      'Your account was created, but we could not send the verification email right now. Please try signing in again in a few minutes.',
      () => this.emailService.sendVerificationEmail(user.email, user.fullName, verification.code, verification.link),
    );

    return {
      authenticated: false,
      user: mapUserToAuthResponse(user),
      pendingVerification: true,
      message: 'Verification code sent. Check your email to activate your account.',
      debugToken: this.env.authDebugTokens ? verification.code : undefined,
      debugLink: this.env.authDebugTokens ? verification.link : undefined,
    };
  }

  async login(
    user: UserEntity,
    dto: { portal: AuthLoginPortal; rememberMe?: boolean },
    ipAddress?: string,
  ): Promise<AuthResponsePayload> {
    const freshUser = await this.usersService.requireById(user.id, { includeSensitive: true });
    if (!freshUser.passwordHash) {
      throw new UnauthorizedException('Authentication failed.');
    }

    if (dto.portal === AUTH_LOGIN_PORTALS.admin && !freshUser.isAdmin) {
      throw new ForbiddenException('This account must sign in through the user portal.');
    }

    if (dto.portal === AUTH_LOGIN_PORTALS.user && freshUser.isAdmin) {
      throw new ForbiddenException('This account must sign in through the admin portal.');
    }

    if (!freshUser.emailVerified && !freshUser.isAdmin) {
      const verification = await this.buildEmailVerificationChallenge(freshUser);
      await this.deliverAuthEmailOrThrow(
        'Login email verification delivery',
        'We found your account, but could not send the verification email right now. Please try again in a few minutes.',
        () => this.emailService.sendVerificationEmail(freshUser.email, freshUser.fullName, verification.code, verification.link),
      );

      return {
        authenticated: false,
        user: mapUserToAuthResponse(freshUser),
        pendingVerification: true,
        message: 'Please verify your email first. We sent a new verification code to your inbox.',
        debugToken: this.env.authDebugTokens ? verification.code : undefined,
        debugLink: this.env.authDebugTokens ? verification.link : undefined,
      };
    }

    if (freshUser.mfaEnabled && dto.portal !== AUTH_LOGIN_PORTALS.admin) {
      return {
        authenticated: false,
        user: mapUserToAuthResponse(freshUser),
        mfaChallengeRequired: true,
        message: 'Enter your MFA code to continue signing in.',
      };
    }

    const loginVerification = await this.buildLoginVerificationChallenge(freshUser, dto.rememberMe);
    await this.deliverAuthEmailOrThrow(
      'Login verification email delivery',
      'We could not send your sign-in code right now. Please try again in a few minutes.',
      () =>
        this.emailService.sendLoginVerificationEmail(
          freshUser.email,
          freshUser.fullName,
          loginVerification.code,
          loginVerification.link,
        ),
    );

    return {
      authenticated: false,
      user: mapUserToAuthResponse(freshUser),
      loginChallengeRequired: true,
      message: 'Enter the 6-digit code sent to your email to continue signing in.',
      debugToken: this.env.authDebugTokens ? loginVerification.code : undefined,
      debugLink: this.env.authDebugTokens ? loginVerification.link : undefined,
    };
  }

  async verifyLoginMfaChallenge(
    userId: string,
    input: { totpCode?: string; backupCode?: string; rememberMe?: boolean },
    ipAddress?: string,
  ): Promise<AuthResponsePayload> {
    const freshUser = await this.usersService.requireById(userId, { includeSensitive: true });

    if (!freshUser.mfaEnabled) {
      throw new BadRequestException('MFA is not enabled for this account.');
    }

    const secret = freshUser.mfaSecret ? this.mfaService.decryptSecret(freshUser.mfaSecret) : null;

    if (!input.totpCode && !input.backupCode) {
      throw new UnauthorizedException('MFA confirmation is required.');
    }

    let mfaPassed = false;
    let updatedBackupHashes = freshUser.mfaBackupCodesHash ?? [];

    if (input.totpCode && secret) {
      mfaPassed = this.mfaService.verifyTotp(secret, input.totpCode);
    }

    if (!mfaPassed && input.backupCode) {
      const result = this.mfaService.consumeBackupCode(freshUser, input.backupCode);
      mfaPassed = result.valid;
      updatedBackupHashes = result.remainingHashes;
    }

    if (!mfaPassed) {
      throw new UnauthorizedException('Invalid MFA code.');
    }

    if (updatedBackupHashes !== freshUser.mfaBackupCodesHash) {
      await this.usersService.updateMfaSecret(freshUser.id, freshUser.mfaSecret, updatedBackupHashes, true);
    }

    const loginVerification = await this.buildLoginVerificationChallenge(freshUser, input.rememberMe);
    await this.deliverAuthEmailOrThrow(
      'Post-MFA login verification email delivery',
      'MFA was accepted, but we could not send your sign-in code right now. Please try again in a few minutes.',
      () =>
        this.emailService.sendLoginVerificationEmail(
          freshUser.email,
          freshUser.fullName,
          loginVerification.code,
          loginVerification.link,
        ),
    );

    return {
      authenticated: false,
      user: mapUserToAuthResponse(freshUser),
      loginChallengeRequired: true,
      message: 'MFA accepted. Enter the 6-digit code sent to your email to continue signing in.',
      debugToken: this.env.authDebugTokens ? loginVerification.code : undefined,
      debugLink: this.env.authDebugTokens ? loginVerification.link : undefined,
    };
  }

  async verifyLoginChallenge(
    input: { code: string },
    ipAddress?: string,
  ): Promise<AuthResponsePayload> {
    const tokenHash = this.passwordService.hashToken(input.code);
    const securityToken = await this.usersService.findSecurityTokenByHash(SecurityTokenPurpose.LOGIN_VERIFICATION, tokenHash);

    // Three different situations that used to share one sentence. "Invalid or expired" left
    // somebody re-reading a code that was typed correctly, with no way to tell that the only
    // problem was how long they had taken over it.
    if (!securityToken || securityToken.consumedAt) {
      throw new BadRequestException("That code doesn't match. Please check your email and try again.");
    }

    if (securityToken.expiresAt.getTime() < Date.now()) {
      // The message promises a new code, so one is actually sent. Saying it without doing
      // it leaves the reader waiting for an email that is not coming.
      const expiredFor = await this.usersService.requireById(securityToken.userId, { includeSensitive: true });
      await this.usersService.consumeSecurityToken(securityToken.id);
      const replacement = await this.buildLoginVerificationChallenge(
        expiredFor,
        securityToken.metadata?.rememberMe === true,
      );
      await this.emailService
        .sendLoginVerificationEmail(expiredFor.email, expiredFor.fullName, replacement.code, replacement.link)
        .catch(() => undefined);

      throw new BadRequestException("That code has expired. We've sent you a new one.");
    }

    const freshUser = await this.usersService.requireById(securityToken.userId, { includeSensitive: true });

    await this.usersService.consumeSecurityToken(securityToken.id);
    return this.completeLogin(freshUser, ipAddress, securityToken.metadata?.rememberMe === true);
  }

  async resendLoginVerificationChallenge(userId: string): Promise<AuthResponsePayload> {
    const user = await this.usersService.requireById(userId, { includeSensitive: true });
    if (!user.emailVerified && !user.isAdmin) {
      throw new BadRequestException('A login verification code cannot be sent for this account.');
    }

    const latestToken = await this.usersService.findLatestSecurityToken(user.id, SecurityTokenPurpose.LOGIN_VERIFICATION);
    if (latestToken && Date.now() - latestToken.createdAt.getTime() < this.verificationResendCooldownMs) {
      throw new BadRequestException('Please wait 60 seconds before requesting another code.');
    }

    // Read off the code being replaced: asking for a new one is not a change of mind about
    // keeping the device signed in.
    const verification = await this.buildLoginVerificationChallenge(user, latestToken?.metadata?.rememberMe === true);
    await this.deliverAuthEmailOrThrow(
      'Resent login verification email delivery',
      'We could not resend your sign-in code right now. Please try again in a few minutes.',
      () => this.emailService.sendLoginVerificationEmail(user.email, user.fullName, verification.code, verification.link),
    );

    return {
      authenticated: false,
      user: mapUserToAuthResponse(user),
      loginChallengeRequired: true,
      message: 'A new 6-digit sign-in code was sent to your email.',
      debugToken: this.env.authDebugTokens ? verification.code : undefined,
      debugLink: this.env.authDebugTokens ? verification.link : undefined,
    };
  }

  private async completeLogin(
    user: UserEntity,
    ipAddress?: string,
    rememberMe?: boolean,
  ): Promise<AuthResponsePayload> {
    const pair = await this.authSessionService.issueSession(user, { rememberMe });
    await this.usersService.updateLoginMetadata(user.id, {
      lastLoginAt: new Date(),
      loginIp: ipAddress ?? null,
    });

    return {
      authenticated: true,
      user: mapUserToAuthResponse(user),
      tokens: this.buildTokenEnvelope(pair),
      message: 'Login successful.',
    };
  }

  async logout(user: { id: string; sessionId: string; tokenId: string } | null) {
    if (user) {
      await this.authSessionService.revokeSession(user.id, user.sessionId, user.tokenId, new Date(Date.now() + 15 * 60 * 1000));
    }

    return {
      authenticated: false,
      user: null,
      message: 'Logged out.',
    };
  }

  async refresh(refreshToken: string): Promise<AuthResponsePayload> {
    const payload = await this.authSessionService.verifyRefreshToken(refreshToken);
    const user = await this.usersService.requireById(payload.sub, { includeSensitive: true });
    const pair = await this.authSessionService.rotateSession(user, payload.sid, payload.jti);

    return {
      authenticated: true,
      user: mapUserToAuthResponse(user),
      tokens: this.buildTokenEnvelope(pair),
      message: 'Token refreshed.',
    };
  }

  async verifyEmail(input: { code?: string; token?: string }): Promise<AuthResponsePayload> {
    const verificationValue = input.code ?? input.token;
    if (!verificationValue) {
      throw new BadRequestException('Verification code is required.');
    }

    const tokenHash = this.passwordService.hashToken(verificationValue);
    const securityToken = await this.usersService.findSecurityTokenByHash(SecurityTokenPurpose.EMAIL_VERIFICATION, tokenHash);

    if (!securityToken || securityToken.expiresAt.getTime() < Date.now() || securityToken.consumedAt) {
      throw new BadRequestException('Verification code is invalid or expired.');
    }

    const user = await this.usersService.requireById(securityToken.userId, { includeSensitive: true });
    await Promise.all([
      this.usersService.consumeSecurityToken(securityToken.id),
      this.usersService.updateEmailVerification(user.id),
    ]);

    const verifiedUser = await this.usersService.requireById(user.id, { includeSensitive: true });
    const pair = await this.authSessionService.issueSession(verifiedUser);

    return {
      authenticated: true,
      user: mapUserToAuthResponse(verifiedUser),
      tokens: this.buildTokenEnvelope(pair),
      message: 'Email verified successfully. Taking you to your setup.',
    };
  }

  /**
   * Sends a fresh email-verification code.
   *
   * Registration emailed a code and the verification screen offered no way to get another,
   * so anyone whose code expired, or whose email simply did not arrive, was stuck on that
   * screen. The only recovery was to go back and attempt to sign in, which quietly resends —
   * a path no part of the interface mentioned.
   *
   * Shaped like `forgotPassword`: the same message comes back whether or not an account
   * exists and whether or not it is already verified, so this cannot be used to discover
   * which addresses are registered. The 60-second cooldown is the one shared with the
   * sign-in code resend, which is what stops it being used to send mail at someone.
   */
  async resendEmailVerification(email: string): Promise<AuthResponsePayload> {
    const generic: AuthResponsePayload = {
      authenticated: false,
      user: null,
      pendingVerification: true,
      message: 'If that account still needs verifying, a new code has been sent.',
    };

    const user = await this.usersService.findByEmail(normalizeEmail(email), { includeSensitive: true });
    if (!user || user.emailVerified) {
      return generic;
    }

    const latestToken = await this.usersService.findLatestSecurityToken(user.id, SecurityTokenPurpose.EMAIL_VERIFICATION);
    if (latestToken && Date.now() - latestToken.createdAt.getTime() < this.verificationResendCooldownMs) {
      // The one case worth being specific about: the caller is the account holder, waiting,
      // and "please wait" is more use to them than the generic line.
      throw new BadRequestException('Please wait 60 seconds before requesting another code.');
    }

    const verification = await this.buildEmailVerificationChallenge(user);
    await this.deliverAuthEmailOrThrow(
      'Resent email verification delivery',
      'We could not resend your verification code right now. Please try again in a few minutes.',
      () => this.emailService.sendVerificationEmail(user.email, user.fullName, verification.code, verification.link),
    );

    return {
      ...generic,
      debugToken: this.env.authDebugTokens ? verification.code : undefined,
      debugLink: this.env.authDebugTokens ? verification.link : undefined,
    };
  }

  async forgotPassword(email: string): Promise<AuthResponsePayload> {
    const user = await this.usersService.findByEmail(normalizeEmail(email), { includeSensitive: true });
    if (!user) {
      return {
        authenticated: false,
        user: null,
        message: 'If an account exists for that email, reset instructions have been sent.',
      };
    }

    const resetToken = await this.buildSecurityToken(user, SecurityTokenPurpose.PASSWORD_RESET, '/auth/reset-password');
    await this.deliverAuthEmailOrThrow(
      'Password reset email delivery',
      'We could not send password reset instructions right now. Please try again in a few minutes.',
      () => this.emailService.sendPasswordResetEmail(user.email, user.fullName, resetToken.link),
    );
    return {
      authenticated: false,
      user: null,
      message: 'If an account exists for that email, reset instructions have been sent.',
      debugToken: this.env.authDebugTokens ? resetToken.token : undefined,
      debugLink: this.env.authDebugTokens ? resetToken.link : undefined,
    };
  }

  async resetPassword(token: string, newPassword: string): Promise<AuthResponsePayload> {
    const tokenHash = this.passwordService.hashToken(token);
    const securityToken = await this.usersService.findSecurityTokenByHash(SecurityTokenPurpose.PASSWORD_RESET, tokenHash);

    if (!securityToken || securityToken.expiresAt.getTime() < Date.now() || securityToken.consumedAt) {
      throw new BadRequestException('Reset token is invalid or expired.');
    }

    const user = await this.usersService.requireById(securityToken.userId, { includeSensitive: true });
    const passwordHash = await this.passwordService.hash(newPassword);

    await Promise.all([
      this.usersService.consumeSecurityToken(securityToken.id),
      this.usersService.updatePassword(user.id, passwordHash),
      this.usersService.updateCredentialsTimestamp(user.id),
      this.authSessionService.revokeAllUserSessions(user.id),
    ]);

    await this.deliverAuthEmailBestEffort('Password changed confirmation email delivery', () =>
      this.emailService.sendPasswordChangedEmail(user.email, user.fullName),
    );

    const updatedUser = await this.usersService.requireById(user.id);
    return {
      authenticated: false,
      user: mapUserToAuthResponse(updatedUser),
      message: 'Password reset successful. Please sign in again.',
    };
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<AuthResponsePayload> {
    const user = await this.usersService.requireById(userId, { includeSensitive: true });
    const currentPasswordValid = await this.passwordService.compare(currentPassword, user.passwordHash);

    if (!currentPasswordValid) {
      throw new UnauthorizedException('Current password is incorrect.');
    }

    if (await this.passwordService.compare(newPassword, user.passwordHash)) {
      throw new BadRequestException('New password must be different from your current password.');
    }

    await this.usersService.updatePassword(user.id, await this.passwordService.hash(newPassword));

    /**
     * Every session that existed before the change stops working.
     *
     * `resetPassword` has always done this; changing the password from settings did not, so
     * somebody who changed their password *because* they thought someone else was in the
     * account left that someone else signed in. The two paths end the same way now.
     *
     * The browser doing the changing is then given a fresh session, so the person who just
     * typed their current password is not thrown back to the sign-in screen for it.
     */
    await Promise.all([
      this.usersService.updateCredentialsTimestamp(user.id),
      this.authSessionService.revokeAllUserSessions(user.id),
    ]);

    await this.deliverAuthEmailBestEffort('Password changed confirmation email delivery', () =>
      this.emailService.sendPasswordChangedEmail(user.email, user.fullName),
    );

    const updatedUser = await this.usersService.requireById(user.id, { includeSensitive: true });
    const tokens = await this.authSessionService.issueSession(updatedUser);

    return {
      authenticated: true,
      user: mapUserToAuthResponse(updatedUser),
      tokens: this.buildTokenEnvelope(tokens),
      message: 'Password updated successfully. Any other devices signed in to this account have been signed out.',
    };
  }

  /**
   * Starts a change of login email.
   *
   * Nothing is written to the account here. The requested address lives on a short-lived
   * security token until a code sent *to that address* comes back, so an address nobody
   * controls can never become the account's own — which matters because the login email is
   * the account's recovery path.
   */
  async requestEmailChange(userId: string, newEmail: string, password: string): Promise<AuthResponsePayload> {
    const user = await this.usersService.requireById(userId, { includeSensitive: true });

    // Re-authentication. An unlocked session is otherwise enough to point the account at
    // somebody else's inbox and take it over through "forgot password".
    if (!(await this.passwordService.compare(password, user.passwordHash))) {
      throw new UnauthorizedException('Your password is incorrect.');
    }

    const normalized = newEmail.trim().toLowerCase();
    if (normalized === user.email.trim().toLowerCase()) {
      throw new BadRequestException('That is already the email on this account.');
    }

    const existing = await this.usersService.findByEmail(normalized);
    if (existing && existing.id !== user.id) {
      // Deliberately the same wording whether or not the address is taken: a different
      // answer here tells a stranger which addresses have Welluna accounts.
      throw new BadRequestException('We could not start a change to that address. Try a different one.');
    }

    const code = randomInt(100000, 1000000).toString();
    const expiresAt = new Date(Date.now() + EMAIL_CODE_TTL_MINUTES * 60 * 1000);

    await this.usersService.createSecurityToken(
      user.id,
      SecurityTokenPurpose.EMAIL_CHANGE,
      this.passwordService.hashToken(code),
      expiresAt,
      { newEmail: normalized, previousEmail: user.email, requestedAt: new Date().toISOString() },
    );

    // Sent to the new address, not the current one: the point is to prove the person asking
    // can read mail there.
    await this.emailService.sendEmailChangeVerificationEmail(normalized, user.fullName, code, user.email);

    return {
      authenticated: true,
      user: mapUserToAuthResponse(await this.usersService.requireById(user.id)),
      message: `We sent a 6-digit code to ${normalized}. Enter it to finish the change.`,
    };
  }

  /**
   * Finishes a change of login email.
   *
   * The address comes from the stored token, never from the request: taking it from the body
   * would let a code issued for one address be redeemed against another.
   */
  async confirmEmailChange(userId: string, code: string): Promise<AuthResponsePayload> {
    const user = await this.usersService.requireById(userId);
    const token = await this.usersService.findSecurityToken(
      user.id,
      SecurityTokenPurpose.EMAIL_CHANGE,
      this.passwordService.hashToken(code),
    );

    if (!token || token.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException('That code is invalid or has expired. Request a new one.');
    }

    const newEmail = typeof token.metadata?.newEmail === 'string' ? token.metadata.newEmail : null;
    if (!newEmail) {
      throw new BadRequestException('That code is invalid or has expired. Request a new one.');
    }

    // Re-checked at the moment of the change: somebody else may have registered the address
    // in the minutes between the request and the code coming back.
    const existing = await this.usersService.findByEmail(newEmail);
    if (existing && existing.id !== user.id) {
      throw new BadRequestException('That address is no longer available. Try a different one.');
    }

    const previousEmail = user.email;
    await this.usersService.updateEmailAddress(user.id, newEmail);
    await this.usersService.consumeSecurityToken(token.id);

    // To the address losing access, and best-effort: the change has already happened, and
    // failing the request now would tell the owner it did not.
    await this.deliverAuthEmailBestEffort('Email change notice to the previous address', () =>
      this.emailService.sendEmailChangedNoticeEmail(previousEmail, user.fullName, newEmail),
    );

    return {
      authenticated: true,
      user: mapUserToAuthResponse(await this.usersService.requireById(user.id)),
      message: 'Your email address has been updated.',
    };
  }

  async me(userId: string): Promise<AuthResponsePayload> {
    const user = await this.usersService.requireById(userId);
    return {
      authenticated: true,
      user: mapUserToAuthResponse(user),
      message: 'Authenticated session.',
    };
  }

  async setupMfa(userId: string): Promise<AuthResponsePayload> {
    const user = await this.usersService.requireById(userId, { includeSensitive: true });

    if (user.mfaEnabled) {
      throw new BadRequestException('MFA is already enabled.');
    }

    const { secret, otpauthUrl } = this.mfaService.generateSecret(user.email);
    const encryptedSecret = this.mfaService.encryptSecret(secret);
    const backupCodes = this.mfaService.generateBackupCodes();
    const backupCodesHash = this.mfaService.hashBackupCodes(backupCodes);

    await this.usersService.updateMfaSecret(user.id, encryptedSecret, backupCodesHash, false);

    return {
      authenticated: true,
      user: mapUserToAuthResponse(await this.usersService.requireById(user.id)),
      message: 'MFA setup created. Verify the code to enable it.',
      mfaSecret: this.env.authDebugTokens ? secret : undefined,
      otpauthUrl,
      backupCodes: this.env.authDebugTokens ? backupCodes : undefined,
    };
  }

  async verifyMfa(userId: string, code: string): Promise<AuthResponsePayload> {
    const user = await this.usersService.requireById(userId, { includeSensitive: true });

    if (!user.mfaSecret) {
      throw new BadRequestException('MFA setup has not been initiated.');
    }

    const secret = this.mfaService.decryptSecret(user.mfaSecret);
    if (!this.mfaService.verifyTotp(secret, code)) {
      throw new UnauthorizedException('Invalid MFA code.');
    }

    await this.usersService.updateMfaSecret(user.id, user.mfaSecret, user.mfaBackupCodesHash ?? null, true);
    const updated = await this.usersService.requireById(user.id);

    return {
      authenticated: true,
      user: mapUserToAuthResponse(updated),
      message: 'MFA enabled successfully.',
    };
  }

  async disableMfa(user: { id: string }, dto: { password: string; totpCode?: string; backupCode?: string }): Promise<AuthResponsePayload> {
    const freshUser = await this.usersService.requireById(user.id, { includeSensitive: true });
    if (!freshUser.passwordHash) {
      throw new UnauthorizedException('Authentication failed.');
    }

    const passwordValid = await this.passwordService.compare(dto.password, freshUser.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid password.');
    }

    const secret = freshUser.mfaSecret ? this.mfaService.decryptSecret(freshUser.mfaSecret) : null;
    const totpValid = Boolean(dto.totpCode && secret && this.mfaService.verifyTotp(secret, dto.totpCode));

    let backupValid = false;

    if (dto.backupCode) {
      const result = this.mfaService.consumeBackupCode(freshUser, dto.backupCode);
      backupValid = result.valid;
    }

    if (!totpValid && !backupValid) {
      throw new UnauthorizedException('MFA confirmation is required.');
    }

    await Promise.all([
      this.usersService.updateMfaSecret(freshUser.id, null, null, false),
      this.usersService.updateCredentialsTimestamp(freshUser.id),
      this.authSessionService.revokeAllUserSessions(freshUser.id),
    ]);

    const updated = await this.usersService.requireById(freshUser.id);
    return {
      authenticated: true,
      user: mapUserToAuthResponse(updated),
      message: 'MFA disabled successfully.',
    };
  }
}
