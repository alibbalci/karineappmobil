import { APP_TIME_ZONE, dayKeyAt } from './day-key.js';

const DAY_MS = 86_400_000;

export interface SeasonWeek {
  /** The Monday of the week as YYYY-MM-DD; also the season's document ID. */
  readonly seasonId: string;
  readonly startsAt: Date;
  readonly endsAt: Date;
}

/** The Istanbul week, Monday 00:00 inclusive to next Monday exclusive. */
export function seasonWeekAt(now: Date): SeasonWeek {
  const localDay = new Date(`${dayKeyAt(now)}T00:00:00.000Z`);
  const daysSinceMonday = (localDay.getUTCDay() + 6) % 7;
  const monday = new Date(localDay.getTime() - daysSinceMonday * DAY_MS);
  return {
    seasonId: monday.toISOString().slice(0, 10),
    startsAt: istanbulMidnight(monday),
    endsAt: istanbulMidnight(new Date(monday.getTime() + 7 * DAY_MS)),
  };
}

/** The real moment of 00:00 in Istanbul on the day that `utcDay` names. */
function istanbulMidnight(utcDay: Date): Date {
  const offset = new Intl.DateTimeFormat('en-US', {
    timeZone: APP_TIME_ZONE,
    timeZoneName: 'longOffset',
  })
    .formatToParts(utcDay)
    .find(({ type }) => type === 'timeZoneName')
    ?.value.slice('GMT'.length);
  return new Date(`${utcDay.toISOString().slice(0, 10)}T00:00:00.000${offset ?? 'Z'}`);
}
