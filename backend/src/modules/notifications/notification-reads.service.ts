import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { ProfilesService } from '../profiles/profiles.service';
import { NotificationReadEntity } from './entities/notification-read.entity';

/**
 * What the bell has already shown this person.
 *
 * The notices themselves are derived in the client from the care record. This service owns
 * only the read side, which is what makes the badge survive a refresh and a new session —
 * the two things it previously did not.
 */
@Injectable()
export class NotificationReadsService {
  constructor(
    @InjectRepository(NotificationReadEntity)
    private readonly readsRepository: Repository<NotificationReadEntity>,
    private readonly profilesService: ProfilesService,
  ) {}

  /** The keys this person has read on this profile. */
  async listReadKeys(userId: string, profileId?: string) {
    if (profileId) {
      // The same permission the notices themselves require. Without it the read list would
      // confirm which notices exist on a profile the caller cannot see.
      await this.profilesService.requireProfilePermission(userId, profileId, 'appointments.view');
    }

    const rows = await this.readsRepository.find({
      where: { userId, profileId: profileId ?? IsNull() },
      select: { noticeKey: true },
    });

    return { keys: rows.map((row) => row.noticeKey) };
  }

  /**
   * Marks keys read.
   *
   * Takes a list rather than one key so "mark all as read" is a single request, and uses an
   * ignore-on-conflict insert so reading something twice is not an error — the menu fires
   * this on click, and a double click is ordinary.
   */
  async markRead(userId: string, keys: string[], profileId?: string) {
    if (profileId) {
      await this.profilesService.requireProfilePermission(userId, profileId, 'appointments.view');
    }

    const unique = Array.from(new Set(keys.map((key) => key.trim()).filter(Boolean))).slice(0, 200);
    if (unique.length === 0) return { keys: [] as string[] };

    await this.readsRepository
      .createQueryBuilder()
      .insert()
      .into(NotificationReadEntity)
      .values(unique.map((noticeKey) => ({ userId, profileId: profileId ?? null, noticeKey })))
      .orIgnore()
      .execute();

    return this.listReadKeys(userId, profileId);
  }

  /**
   * Forgets every read mark on a profile.
   *
   * The keys are opaque, so deleting a task does not delete the row that says its notice was
   * read — only deleting the profile does, through the foreign key. The rows are one short
   * string each and a care profile accumulates them at the rate someone reads notices, so
   * they are left alone rather than swept; this exists for the case where somebody wants the
   * bell to start again from nothing.
   */
  async clearForProfile(userId: string, profileId: string) {
    await this.readsRepository.delete({ userId, profileId });
  }
}
