import {
  membershipIdOf,
  membershipPath,
  toLeagueMembership,
} from '../../../core/contract/league-records.js';
import type { ResolveTarget } from '../../../core/contract/notification-record.js';

/** Open only while the own closed week still says what the notice said. */
export const resolveLeagueTarget: ResolveTarget = async (reader, { uid, type, targetId }) => {
  const membershipId = membershipIdOf(targetId, uid);
  const fields = await reader.document(membershipPath(membershipId));
  const result = fields === null ? null : toLeagueMembership(membershipId, fields).finalResult;
  const expected = type === 'LEAGUE_PROMOTED' ? 'PROMOTED' : 'DEMOTED';
  return result?.transition === expected ? 'OPEN' : 'UNAVAILABLE';
};
