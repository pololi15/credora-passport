/** Versioned, conditional operations on the project's single table. */
export interface Key {
  PK: string;
  SK: string;
}
export interface Row extends Key {
  ttl: number;
  version: string;
  data: unknown;
}
export type Expected = "missing" | { version: string } | undefined;
export type Change =
  | { put: Row; expected?: Expected }
  | { remove: Key; expected?: Expected }
  | { check: Key; expected: { version: string } };

export class Conflict extends Error {}
export class Limited extends Error {}

export interface Store {
  get(key: Key): Promise<Row | undefined>;
  list(
    pk: string,
    prefix: string,
    limit: number,
    after?: string,
  ): Promise<{ rows: Row[]; cursor?: string }>;
  write(changes: Change[]): Promise<void>;
  limit(scope: string, limit: number, ttl: number): Promise<void>;
}
export function key(pk: string, sk = "META"): Key {
  return { PK: pk, SK: sk };
}
