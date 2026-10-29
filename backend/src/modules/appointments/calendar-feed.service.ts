import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'crypto';
import { Repository } from 'typeorm';
import { getEnvironment } from '../../config/environment';
import { UserEntity } from '../users/entities/user.entity';
import { AppointmentEntity } from './entities/appointment.entity';
import { BillEntity } from '../bills/entities/bill.entity';
import { AppointmentStatus } from './appointment-status.enum';

/** How far back the feed reaches. Past visits give a subscribed calendar useful history. */
const HISTORY_DAYS = 90;

/** Default duration for an appointment, which the product does not ask the user for. */
const DEFAULT_DURATION_MS = 60 * 60 * 1000;

/**
 * The subscribable appointment calendar.
 *
 * ## Why a token in the URL
 *
 * Calendar applications refresh on their own schedule, with no session and no way to
 * complete a sign-in or carry a bearer token. The URL is therefore the credential: 32
 * random bytes, unguessable, and revoked by replacing it. That is the same trade the
 * emergency LunaTag link makes, and it is why the feed carries as little as it usefully can.
 *
 * ## What it contains, and what it leaves out
 *
 * Each event carries the appointment's title, its time, where it is, and which care profile
 * it belongs to — without those a calendar entry is not worth subscribing to. Free-text
 * notes are deliberately excluded: they are where clinical detail actually accumulates, and
 * they are not needed to know where to be and when.
 *
 * ## Access is re-read on every fetch
 *
 * The feed lists appointments for the profiles the user can access *at the moment the
 * calendar refreshes*, not the ones they could see when they subscribed. Losing access to a
 * profile removes its events on the next refresh without anyone revoking anything.
 */
@Injectable()
export class CalendarFeedService {
  private readonly logger = new Logger(CalendarFeedService.name);
  private readonly env = getEnvironment();

  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    @InjectRepository(AppointmentEntity)
    private readonly appointmentRepository: Repository<AppointmentEntity>,
    @InjectRepository(BillEntity)
    private readonly billRepository: Repository<BillEntity>,
  ) {}

  /** The current feed URL, creating the token on first use. */
  async getSubscription(userId: string) {
    const user = await this.userRepository.findOne({
      where: { id: userId },
      select: { id: true, calendarFeedToken: true, calendarFeedTokenCreatedAt: true },
    });
    if (!user) throw new NotFoundException('Account not found.');

    const token = user.calendarFeedToken ?? (await this.issueToken(userId));
    return this.describe(token, user.calendarFeedTokenCreatedAt);
  }

  /**
   * Replaces the token, which is what revocation means here: every calendar already
   * subscribed to the old URL starts receiving 404 on its next refresh.
   */
  async rotateToken(userId: string) {
    const token = await this.issueToken(userId);
    this.logger.log(`Calendar feed token rotated for user ${userId}; previous subscriptions are now invalid.`);
    return this.describe(token, new Date());
  }

  private async issueToken(userId: string) {
    // 32 bytes of randomness, hex encoded. Not a hash of anything derivable from the
    // account, because a token that can be recomputed cannot be revoked.
    const token = randomBytes(32).toString('hex');
    await this.userRepository.update({ id: userId }, { calendarFeedToken: token, calendarFeedTokenCreatedAt: new Date() });
    return token;
  }

  private describe(token: string, createdAt: Date | null) {
    const url = `${this.env.frontendUrl.replace(/\/+$/, '')}/api/v1/calendar/${token}.ics`;
    return {
      url,
      // The same address with the scheme swapped, which is what Google and Outlook expect
      // when adding a subscription by URL.
      webcalUrl: url.replace(/^https?:\/\//, 'webcal://'),
      createdAt: createdAt?.toISOString() ?? new Date().toISOString(),
    };
  }

  /** Builds the iCalendar document for a token, or throws if the token is unknown. */
  async buildFeed(token: string): Promise<string> {
    const trimmed = token.trim().replace(/\.ics$/i, '');
    if (!trimmed) throw new NotFoundException('Calendar feed not found.');

    const user = await this.userRepository.findOne({
      where: { calendarFeedToken: trimmed },
      select: { id: true, fullName: true },
    });
    // Deliberately indistinguishable from a token that never existed: a different response
    // for a revoked one would confirm that the URL was once real.
    if (!user) throw new NotFoundException('Calendar feed not found.');

    const since = new Date(Date.now() - HISTORY_DAYS * 24 * 60 * 60 * 1000);

    // Access is resolved here, on every refresh, rather than captured at subscribe time.
    const appointments = await this.appointmentRepository
      .createQueryBuilder('appointment')
      .innerJoin('appointment.profile', 'profile')
      .addSelect(['profile.id', 'profile.fullName'])
      .leftJoin(
        'care_circle_members',
        'member',
        'member.profile_id = profile.id AND member.user_id = :userId AND member.status = :active',
        { userId: user.id, active: 'active' },
      )
      .where('profile.deletedAt IS NULL')
      .andWhere('(profile.ownerId = :userId OR member.id IS NOT NULL)', { userId: user.id })
      .andWhere('appointment.appointmentDate >= :since', { since })
      .orderBy('appointment.appointmentDate', 'ASC')
      .getMany();

    // Bills ride the same feed as all-day events, so a due date lands in the calendar
    // somebody already checks rather than in one they have to remember to open.
    const bills = await this.billRepository
      .createQueryBuilder('bill')
      .innerJoin('bill.profile', 'profile')
      .addSelect(['profile.id', 'profile.fullName'])
      .leftJoin(
        'care_circle_members',
        'member',
        'member.profile_id = profile.id AND member.user_id = :userId AND member.status = :active',
        { userId: user.id, active: 'active' },
      )
      .where('profile.deletedAt IS NULL')
      .andWhere('(profile.ownerId = :userId OR member.id IS NOT NULL)', { userId: user.id })
      .andWhere('bill.dueDate >= :since', { since: since.toISOString().slice(0, 10) })
      .orderBy('bill.dueDate', 'ASC')
      .getMany();

    return this.render(appointments, bills);
  }

  private render(appointments: AppointmentEntity[], bills: BillEntity[]) {
    const generatedAt = new Date();

    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Welluna//Appointments//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:Welluna Appointments and Bills',
      // A hint to the client about refresh cadence. Advisory only — Google and Outlook
      // decide for themselves, typically somewhere between a few hours and a day.
      'X-PUBLISHED-TTL:PT6H',
      'REFRESH-INTERVAL;VALUE=DURATION:PT6H',
      ...appointments.flatMap((appointment) => this.renderEvent(appointment, generatedAt)),
      ...bills.flatMap((bill) => this.renderBillEvent(bill, generatedAt)),
      'END:VCALENDAR',
    ];

    return `${lines.map(foldLine).join('\r\n')}\r\n`;
  }

  /**
   * A bill due date, as an all-day event.
   *
   * All-day rather than an instant: a bill is due on a date, not at a moment, and giving it
   * a time would put it at midnight in whatever zone the subscriber reads it in. DTEND is
   * the following day because the iCalendar end of an all-day event is exclusive.
   *
   * The amount stays out of the summary. A calendar entry is visible on a shared screen or a
   * lock screen, and "Mortgage $2,400" tells a room more than the person meant to share.
   */
  private renderBillEvent(bill: BillEntity, generatedAt: Date): string[] {
    const due = bill.dueDate?.slice(0, 10);
    if (!due || !/^\d{4}-\d{2}-\d{2}$/.test(due)) return [];

    const dayAfter = new Date(`${due}T00:00:00Z`);
    if (Number.isNaN(dayAfter.getTime())) return [];
    dayAfter.setUTCDate(dayAfter.getUTCDate() + 1);

    const profileName = bill.profile?.fullName?.trim();
    const compact = (value: string) => value.replace(/-/g, '');

    return [
      'BEGIN:VEVENT',
      // Namespaced separately from appointments so a bill and an appointment can never
      // collide on the same UID.
      `UID:bill-${escapeText(bill.id)}@welluna`,
      `DTSTAMP:${formatUtc(generatedAt)}`,
      `DTSTART;VALUE=DATE:${compact(due)}`,
      `DTEND;VALUE=DATE:${compact(dayAfter.toISOString().slice(0, 10))}`,
      `SUMMARY:${escapeText(profileName ? `${bill.name} due (${profileName})` : `${bill.name} due`)}`,
      `STATUS:${bill.status === 'paid' ? 'CANCELLED' : 'CONFIRMED'}`,
      'TRANSP:TRANSPARENT',
      `SEQUENCE:${Math.floor((bill.updatedAt?.getTime() ?? 0) / 1000)}`,
      'END:VEVENT',
    ];
  }

  private renderEvent(appointment: AppointmentEntity, generatedAt: Date): string[] {
    const startsAt = appointment.appointmentDate;
    if (!startsAt || Number.isNaN(startsAt.getTime())) return [];

    const endsAt = new Date(startsAt.getTime() + DEFAULT_DURATION_MS);
    const profileName = appointment.profile?.fullName?.trim();

    // Everything is emitted as an absolute UTC instant. A floating local time would need
    // the calendar to guess a zone, and would shift by an hour across a daylight-saving
    // boundary; an instant means the same moment everywhere.
    return [
      'BEGIN:VEVENT',
      // Stable across refreshes, so a calendar updates the existing entry when an
      // appointment moves instead of adding a second one.
      `UID:${escapeText(appointment.id)}@welluna`,
      `DTSTAMP:${formatUtc(generatedAt)}`,
      `DTSTART:${formatUtc(startsAt)}`,
      `DTEND:${formatUtc(endsAt)}`,
      `SUMMARY:${escapeText(profileName ? `${appointment.title} (${profileName})` : appointment.title)}`,
      appointment.location ? `LOCATION:${escapeText(appointment.location)}` : null,
      // The doctor, where recorded, is the one detail beyond time and place worth carrying.
      // Notes are not included — that is where clinical detail accumulates.
      appointment.doctorName ? `DESCRIPTION:${escapeText(`With ${appointment.doctorName}`)}` : null,
      `STATUS:${icsStatus(appointment.status)}`,
      // A cancelled appointment stays in the feed as CANCELLED rather than disappearing, so
      // subscribers see that it was called off instead of silently losing the entry.
      `SEQUENCE:${Math.floor((appointment.updatedAt?.getTime() ?? 0) / 1000)}`,
      'END:VEVENT',
    ].filter((line): line is string => line !== null);
  }
}

function icsStatus(status: AppointmentStatus) {
  if (status === AppointmentStatus.CANCELLED) return 'CANCELLED';
  if (status === AppointmentStatus.PENDING) return 'TENTATIVE';
  return 'CONFIRMED';
}

function formatUtc(value: Date) {
  return value.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

/** RFC 5545 escaping: backslash, newline, comma and semicolon all carry meaning. */
function escapeText(value: string) {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

/**
 * Folds a line to 75 octets, as the spec requires. Outlook in particular rejects a
 * calendar with over-long lines rather than wrapping them itself.
 */
function foldLine(line: string) {
  const chunks = line.match(/.{1,73}/gu) ?? [''];
  return chunks.map((chunk, index) => `${index === 0 ? '' : ' '}${chunk}`).join('\r\n');
}
