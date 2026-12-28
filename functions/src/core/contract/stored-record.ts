import { AppError } from '../errors/app-error.js';

export type StoredFields = Readonly<Record<string, unknown>>;

export interface StoredRecord {
  readonly id: string;
  readonly fields: StoredFields;
}

/** Missing documents have no entry. */
export type RecordsById = ReadonlyMap<string, StoredFields>;

/** The shape of a stored timestamp, without importing the SDK. */
export interface Instant {
  readonly seconds: number;
  readonly nanoseconds: number;
}

/** Stored data that breaks its contract is never shown (PDD-11 4.2). */
export function inconsistent(): AppError {
  return new AppError('INTERNAL_ERROR');
}

/** The value when `check` accepts it, otherwise a safe error. */
export function requireValue<T>(value: unknown, check: (value: unknown) => value is T): T {
  if (!check(value)) {
    throw inconsistent();
  }
  return value;
}

export function requireThat(condition: boolean): asserts condition {
  if (!condition) {
    throw inconsistent();
  }
}

export const isText = (value: unknown): value is string =>
  typeof value === 'string' && value !== '';

export const isInteger = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value);

export const isCount = (value: unknown): value is number => isInteger(value) && value >= 0;

export const isList = (value: unknown): value is readonly unknown[] => Array.isArray(value);

export const isFields = (value: unknown): value is StoredFields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const isInstant = (value: unknown): value is Instant =>
  isFields(value) && isInteger(value['seconds']) && isCount(value['nanoseconds']);

/** Whether an optional mark such as `withdrawnAt` is set; null means no. */
export function hasInstant(value: unknown): boolean {
  requireThat(value === null || isInstant(value));
  return value !== null;
}

export function instantOf(date: Date): Instant {
  const seconds = Math.floor(date.getTime() / 1000);
  return { seconds, nanoseconds: (date.getTime() - seconds * 1000) * 1_000_000 };
}

/** The moment in milliseconds, the precision of every time we store. */
export function dateOf({ seconds, nanoseconds }: Instant): Date {
  return new Date(seconds * 1000 + Math.floor(nanoseconds / 1_000_000));
}

/** Negative when `left` is earlier. */
export function compareInstants(left: Instant, right: Instant): number {
  return left.seconds - right.seconds || left.nanoseconds - right.nanoseconds;
}

/** The order of Firestore document IDs. */
export function compareUtf8(left: string, right: string): number {
  return Buffer.compare(Buffer.from(left, 'utf8'), Buffer.from(right, 'utf8'));
}

/** Active courses or topics by display order, then ID. */
export function activeInDisplayOrder(records: readonly StoredRecord[]): readonly StoredRecord[] {
  return records
    .filter(({ fields }) => fields['isActive'] === true)
    .map((record) => ({ record, order: requireValue(record.fields['displayOrder'], isInteger) }))
    .sort((left, right) => left.order - right.order || compareUtf8(left.record.id, right.record.id))
    .map(({ record }) => record);
}

/** The moment in milliseconds, as every DTO reports it. */
export function toIsoTime(instant: Instant): string {
  return dateOf(instant).toISOString();
}
