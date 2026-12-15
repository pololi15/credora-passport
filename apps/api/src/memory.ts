import {
  Conflict,
  Limited,
  type Change,
  type Key,
  type Row,
  type Store,
} from "./store.js";

function index(key: Key): string {
  return JSON.stringify([key.PK, key.SK]);
}

/** Single-process adapter for local development and tests. Cloud entrypoint uses DynamoStore. */
export class MemoryStore implements Store {
  private rows = new Map<string, Row>();
  private counters = new Map<string, { count: number; ttl: number }>();
  private nextSweep = 0;
  constructor(private readonly now: () => number = Date.now) {}

  private pruneExpired() {
    const time = Math.floor(this.now() / 1000);
    if (time < this.nextSweep) return;
    this.nextSweep = time + 60;
    for (const [id, row] of this.rows) {
      if (row.ttl <= time) this.rows.delete(id);
    }
    for (const [id, counter] of this.counters) {
      if (counter.ttl <= time) this.counters.delete(id);
    }
  }
  async get(key: Key) {
    return structuredClone(this.rows.get(index(key)));
  }
  async list(pk: string, prefix: string, limit: number, after = "") {
    const all = [...this.rows.values()]
      .filter(
        (row) => row.PK === pk && row.SK.startsWith(prefix) && row.SK > after,
      )
      .sort((a, b) => (a.SK < b.SK ? -1 : 1));
    const rows = structuredClone(all.slice(0, limit));
    return { rows, cursor: all.length > limit ? rows.at(-1)?.SK : undefined };
  }
  async write(changes: Change[]) {
    this.pruneExpired();
    for (const change of changes) {
      const key =
        "put" in change
          ? change.put
          : "remove" in change
            ? change.remove
            : change.check;
      const current = this.rows.get(index(key));
      const expected = change.expected;
      if (
        expected === "missing"
          ? current
          : expected && current?.version !== expected.version
      ) {
        throw new Conflict();
      }
    }
    for (const change of changes) {
      if ("put" in change)
        this.rows.set(index(change.put), structuredClone(change.put));
      if ("remove" in change) this.rows.delete(index(change.remove));
    }
  }
  async limit(scope: string, limit: number, ttl: number) {
    this.pruneExpired();
    const count = this.counters.get(scope)?.count ?? 0;
    if (count >= limit) throw new Limited();
    this.counters.set(scope, { count: count + 1, ttl });
  }
}
