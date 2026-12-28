import { assertClientAccess } from '../../../core/auth/client-access.js';
import {
  replayedResource,
  requestedOperation,
  succeededOperation,
} from '../../../core/contract/operation-record.js';
import type { ParsedRequest } from '../../../core/contract/payload-parser.js';
import type { StoredFields } from '../../../core/contract/stored-record.js';
import {
  isInstant,
  isText,
  requireThat,
  requireValue,
  toIsoTime,
} from '../../../core/contract/stored-record.js';
import type { ProfileContext } from './get-my-profile-overview.js';

export type NameInput = {
  readonly firstName: string;
  readonly lastName: string;
};

/** The `data` object of PDD-11 4.4. */
export interface UpdatedProfileData extends NameInput {
  readonly updatedAt: string;
}

/**
 * Changes only the two names. A repeated request writes nothing and gets the
 * names of now, so it can never bring back an older edit.
 */
export function updateMyProfile(
  { store, identity, now }: ProfileContext,
  parse: () => ParsedRequest<NameInput>,
): Promise<UpdatedProfileData> {
  const { uid } = identity;
  return store.write(async (reader) => {
    const { user } = await reader.readyAccount(identity);
    const { client, operationId, input } = parse();
    assertClientAccess(await reader.document('app_config/mobile'), client);
    const operation = requestedOperation(uid, operationId, 'updateMyProfile', input);
    const replayedId = replayedResource(operation, await reader.document(operation.path));
    if (replayedId !== null) {
      requireThat(replayedId === uid);
      return { writes: [], result: currentNames(user) };
    }
    return {
      writes: [
        { kind: 'update', path: `users/${uid}`, fields: { ...input, updatedAt: now } },
        // The names are personal, so the record keeps only their hash.
        succeededOperation(operation, { type: 'PROFILE', id: uid, meta: {} }, now),
      ],
      result: { ...input, updatedAt: now.toISOString() },
    };
  });
}

const currentNames = (user: StoredFields): UpdatedProfileData => ({
  firstName: requireValue(user['firstName'], isText),
  lastName: requireValue(user['lastName'], isText),
  updatedAt: toIsoTime(requireValue(user['updatedAt'], isInstant)),
});
