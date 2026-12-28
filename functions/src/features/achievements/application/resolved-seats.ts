import type { StoredRecord } from '../../../core/contract/stored-record.js';
import {
  dateOf,
  isInstant,
  isText,
  requireThat,
  requireValue,
} from '../../../core/contract/stored-record.js';
import type { AchievementReader } from './achievement-store.js';

const PAGE_SIZE = 20;

export interface ResolvedSeat {
  readonly duelId: string;
  readonly resolvedAt: Date;
}

/**
 * Finished seats with this score whose duel already has a verdict, page by
 * page. The score of a duel that still runs must never become visible.
 */
export async function* resolvedSeats(
  reader: AchievementReader,
  uid: string,
  correctCount: number,
): AsyncGenerator<ResolvedSeat> {
  let previous: StoredRecord | null = null;
  do {
    const page: readonly StoredRecord[] = await reader.completedSeats(
      uid,
      correctCount,
      previous,
      PAGE_SIZE,
    );
    const duelIds = page.map(({ fields }) => requireValue(fields['duelId'], isText));
    const duels = await reader.byIds('duels', duelIds);
    for (const duelId of duelIds) {
      const duel = duels.get(duelId);
      requireThat(duel !== undefined);
      if (duel['status'] === 'RESOLVED') {
        yield { duelId, resolvedAt: dateOf(requireValue(duel['resolvedAt'], isInstant)) };
      }
    }
    previous = page.length === PAGE_SIZE ? (page.at(-1) ?? null) : null;
  } while (previous !== null);
}
