import { IsNull, Repository } from 'typeorm';
import { CareCircleMemberEntity } from './entities/care-circle-member.entity';
import { CircleMemberStatus } from '../shared/enums/domain.enums';

/**
 * The invitation behind a token: which address it was sent to, and whether it is still live.
 *
 * Registration has to apply the same email lock that acceptance does -- otherwise anybody
 * holding a forwarded link can open an account with their own address and only find out at
 * the last step -- but the auth module cannot import the circle module, which imports it.
 * So the query lives here, taking the repository it reads, and both callers share it rather
 * than keeping two spellings of "is this invite still usable".
 */
export type LiveInvite = {
  email: string;
  profileName: string;
  usable: boolean;
  spent: boolean;
  expired: boolean;
};

export async function findInviteByToken(
  repository: Repository<CareCircleMemberEntity>,
  tokenValue: string,
): Promise<LiveInvite | null> {
  const token = tokenValue.trim();
  if (!token) return null;

  const member = await repository.findOne({
    where: { inviteToken: token, profile: { deletedAt: IsNull() } },
    relations: { profile: true },
  });

  if (!member) return null;

  const spent = Boolean(member.inviteAccepted || member.userId || member.status !== CircleMemberStatus.PENDING);
  const expired = !member.inviteExpiresAt || member.inviteExpiresAt.getTime() <= Date.now();

  return {
    email: member.email.trim().toLowerCase(),
    profileName: member.profile?.fullName ?? 'this care profile',
    usable: !spent && !expired,
    spent,
    expired,
  };
}
