import { initialDocuments } from './profile-creation.js';
import type { ProfileInput } from './profile-input.js';

/**
 * The only two documents of a new administrator. Without a public profile and
 * statistics it can never appear as an opponent or in a league.
 */
export function initialAdminDocuments<TTimestamp>(
  uid: string,
  input: ProfileInput,
  at: TTimestamp,
) {
  const { user, reservation } = initialDocuments(uid, input, at);
  return { user: { ...user, role: 'APP_ADMIN' }, reservation };
}
