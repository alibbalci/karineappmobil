export interface ProfileInput {
  readonly firstName: string;
  readonly lastName: string;
  readonly username: string;
}

const USERNAME = /^[a-z0-9_]{3,20}$/;

/** A full match without trimming or case folding. */
export function isUsername(value: unknown): value is string {
  return typeof value === 'string' && USERNAME.test(value);
}
