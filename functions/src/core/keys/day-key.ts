export const APP_TIME_ZONE = 'Europe/Istanbul';

const DAY_FORMAT = new Intl.DateTimeFormat('en-CA', {
  timeZone: APP_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** The Istanbul calendar day as YYYY-MM-DD (PDD-04 14.1). */
export function dayKeyAt(moment: Date): string {
  return DAY_FORMAT.format(moment);
}

/** The calendar day before `dayKey`. */
export function previousDayKey(dayKey: string): string {
  const midnight = new Date(`${dayKey}T00:00:00.000Z`);
  return new Date(midnight.getTime() - 86_400_000).toISOString().slice(0, 10);
}
