import {
  activitySchema,
  aggregateSchema,
  USDC_CONTRACT,
  type Activity,
  type Mode,
} from "@credora/shared";
import { z } from "zod";
import {
  digest,
  empty,
  hour,
  id,
  iso,
  json,
  limit,
  limited,
  live,
  notFound,
  row,
  token,
  uuid,
  validate,
} from "./http.js";
import { key, type Row, type Store } from "./store.js";
import type { Session } from "./session.js";

const reportSchema = z.object({
  reportId: uuid,
  aggregate: aggregateSchema,
  digest: z.string().regex(/^[a-f0-9]{64}$/),
  createdAt: z.string(),
  expiresAt: z.string(),
});
const shareSchema = z.object({
  shareId: uuid,
  tokenHash: z.string(),
  expires: z.number(),
  revokedAt: z.string().optional(),
});
const lookupSchema = z.object({
  pk: z.string(),
  sk: z.string(),
  reportId: uuid,
  shareId: uuid,
  mode: z.enum(["real", "demo"]),
});
const snapshotSchema = activitySchema.extend({
  mode: z.enum(["real", "demo"]),
  snapshotId: uuid,
});
const prefix = (reportId: string) => `SHARE#${reportId}#`;

/** The aggregate contains strings and safe integers only. Keys are ordered recursively by UTF-16 code unit. */
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value).sort(([a], [b]) =>
      a < b ? -1 : a > b ? 1 : 0,
    );
    return (
      "{" +
      entries
        .map(([k, v]) => JSON.stringify(k) + ":" + canonical(v))
        .join(",") +
      "}"
    );
  }
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean" ||
    Number.isSafeInteger(value)
  )
    return JSON.stringify(value);
  throw new Error("Unsupported aggregate value");
}
function publicShare(item: Row) {
  const share = shareSchema.parse(item.data);
  return {
    shareId: share.shareId,
    expiresAt: iso(share.expires),
    ...(share.revokedAt ? { revokedAt: share.revokedAt } : {}),
  };
}
function readReport(item: Row, mode: Mode) {
  const report = reportSchema.parse(item.data);
  if (report.aggregate.mode !== mode) throw notFound();
  return report;
}
export interface ActivityRequest {
  mode: Mode;
  address?: string;
  asOf: Date;
}
export type ActivityLoader = (input: ActivityRequest) => Promise<Activity>;

export class Reports {
  constructor(
    private readonly store: Store,
    private readonly loadActivity: ActivityLoader,
  ) {}

  async sync(session: Session, time: number, input: unknown) {
    validate(empty, input);
    await limit(this.store, "sync-minute:" + session.ownerKey, 1, 60, time);
    await limit(this.store, "sync-hour:" + session.ownerKey, 5, hour, time);
    const activity = activitySchema.parse(
      await this.loadActivity({
        mode: session.mode,
        ...(session.mode === "real" ? { address: session.address } : {}),
        asOf: new Date(time * 1000),
      }),
    );
    const provider = session.mode === "real" ? "etherscan-v2" : "synthetic";
    if (activity.coverage.provider !== provider)
      throw new Error("Activity source does not match session mode");
    const snapshotId = id();
    const snapshot = { ...activity, snapshotId, mode: session.mode };
    if (Buffer.byteLength(JSON.stringify(snapshot)) > 195_000)
      throw new Error("Snapshot exceeds storage allowance");
    await this.store.write([
      {
        put: row(
          key("OWNER#" + session.ownerKey, "SNAP#" + snapshotId),
          snapshot,
          time + 2 * hour,
        ),
        expected: "missing",
      },
    ]);
    return json(snapshot);
  }
  async snapshot(session: Session, snapshotId: string, time: number) {
    const stored = await live(
      this.store,
      key("OWNER#" + session.ownerKey, "SNAP#" + snapshotId),
      time,
    );
    if (!stored) throw notFound();
    const snapshot = snapshotSchema.parse(stored.data);
    if (snapshot.mode !== session.mode || snapshot.snapshotId !== snapshotId)
      throw notFound();
    return snapshot;
  }
  async create(session: Session, input: unknown, time: number) {
    const { snapshotId } = validate(
      z.strictObject({ snapshotId: uuid }),
      input,
    );
    const snapshot = await this.snapshot(session, snapshotId, time);
    await limit(this.store, "reports:" + session.ownerKey, 5, 2 * hour, time);
    const createdAt = iso(time);
    const { coverage, metrics, monthly } = snapshot;
    const aggregate = aggregateSchema.parse({
      mode: session.mode,
      schemaVersion: 1,
      methodologyVersion: "1",
      chainId: 1,
      token: { contract: USDC_CONTRACT, decimals: 6 },
      coverage,
      metrics,
      monthly,
      window: { from: coverage.from, to: coverage.to },
      fetchedAt: coverage.fetchedAt,
      createdAt,
    });
    const reportId = id();
    const expires = time + (session.mode === "demo" ? 24 : 7 * 24) * hour;
    const report = reportSchema.parse({
      reportId,
      digest: digest(canonical(aggregate)),
      createdAt,
      expiresAt: iso(expires),
      aggregate,
    });
    await this.store.write([
      {
        put: row(
          key("OWNER#" + session.ownerKey, "REPORT#" + reportId),
          report,
          expires,
        ),
        expected: "missing",
      },
    ]);
    return json(report, 201);
  }
  async list(session: Session, time: number, cursor: string | null) {
    const after = cursor ? "REPORT#" + validate(uuid, cursor) : undefined;
    const { rows, cursor: next } = await this.store.list(
      "OWNER#" + session.ownerKey,
      "REPORT#",
      20,
      after,
    );
    const reports = rows
      .filter((item) => item.ttl > time)
      .map((item) => {
        const { reportId, digest, createdAt, expiresAt, aggregate } =
          readReport(item, session.mode);
        return { reportId, digest, createdAt, expiresAt, mode: aggregate.mode };
      });
    return json({
      reports,
      ...(next ? { cursor: next.slice("REPORT#".length) } : {}),
    });
  }
  async own(session: Session, reportId: string, time: number) {
    const item = await live(
      this.store,
      key("OWNER#" + session.ownerKey, "REPORT#" + reportId),
      time,
    );
    if (!item) throw notFound();
    return { item, report: readReport(item, session.mode) };
  }

  private async slots(pk: string, reportId: string) {
    return (await this.store.list(pk, prefix(reportId), 3)).rows;
  }
  async shares(session: Session, reportId: string, time: number) {
    const { item } = await this.own(session, reportId, time);
    return json({
      shares: (await this.slots(item.PK, reportId)).map(publicShare),
    });
  }
  async share(
    session: Session,
    reportId: string,
    input: unknown,
    time: number,
  ) {
    const { ttlHours } = validate(
      z.strictObject({
        consent: z.literal(true),
        ttlHours: z.number().int().min(1).max(24),
      }),
      input,
    );
    const { item } = await this.own(session, reportId, time);
    const slots = await this.slots(item.PK, reportId);
    const active = new Set(
      slots
        .filter((slot) => {
          const share = shareSchema.parse(slot.data);
          return !share.revokedAt && share.expires > time;
        })
        .map((slot) => slot.SK),
    );
    const sk = [0, 1, 2]
      .map((index) => prefix(reportId) + index)
      .find((candidate) => !active.has(candidate));
    if (!sk) throw limited();
    const previous = slots.find((slot) => slot.SK === sk);
    const shareId = id();
    const value = token();
    const tokenHash = digest(value);
    const expires = Math.min(time + ttlHours * hour, item.ttl);
    await this.store.write([
      { check: key(item.PK, item.SK), expected: { version: item.version } },
      {
        put: row(key(item.PK, sk), { shareId, tokenHash, expires }, item.ttl),
        expected: previous ? { version: previous.version } : "missing",
      },
      {
        put: row(
          key("TOKEN#" + tokenHash),
          { pk: item.PK, sk, reportId, shareId, mode: session.mode },
          expires,
        ),
        expected: "missing",
      },
    ]);
    return json({ shareId, token: value, expiresAt: iso(expires) }, 201);
  }
  async revoke(
    session: Session,
    reportId: string,
    shareId: string,
    time: number,
  ) {
    const { item } = await this.own(session, reportId, time);
    const slots = await this.slots(item.PK, reportId);
    const slot = slots.find(
      (candidate) => shareSchema.parse(candidate.data).shareId === shareId,
    );
    if (!slot) throw notFound();
    const share = shareSchema.parse(slot.data);
    if (!share.revokedAt) {
      await this.store.write([
        {
          put: row(
            key(slot.PK, slot.SK),
            { ...share, revokedAt: iso(time) },
            slot.ttl,
          ),
          expected: { version: slot.version },
        },
        { remove: key("TOKEN#" + share.tokenHash) },
      ]);
    }
    return json({ ok: true });
  }
  async remove(session: Session, reportId: string, time: number) {
    const { item } = await this.own(session, reportId, time);
    const slots = await this.slots(item.PK, reportId);
    await this.store.write([
      { remove: key(item.PK, item.SK), expected: { version: item.version } },
      ...slots.flatMap((slot) => [
        { remove: key(slot.PK, slot.SK), expected: { version: slot.version } },
        { remove: key("TOKEN#" + shareSchema.parse(slot.data).tokenHash) },
      ]),
    ]);
    return json({ ok: true });
  }
  async resolve(input: unknown, time: number) {
    const { token: value } = validate(
      z.strictObject({ token: z.string().max(1024) }),
      input,
    );
    if (!/^[A-Za-z0-9_-]{43}$/.test(value)) throw notFound();
    const tokenHash = digest(value);
    const pointer = await live(this.store, key("TOKEN#" + tokenHash), time);
    if (!pointer) throw notFound();
    const { pk, sk, reportId, shareId, mode } = lookupSchema.parse(
      pointer.data,
    );
    const [slot, item] = await Promise.all([
      live(this.store, key(pk, sk), time),
      live(this.store, key(pk, "REPORT#" + reportId), time),
    ]);
    if (!slot || !item) throw notFound();
    const share = shareSchema.parse(slot.data);
    if (
      share.tokenHash !== tokenHash ||
      shareId !== share.shareId ||
      share.revokedAt ||
      share.expires <= time
    )
      throw notFound();
    const { aggregate, digest: savedDigest } = readReport(item, mode);
    if (digest(canonical(aggregate)) !== savedDigest) throw notFound();
    return json({
      aggregate,
      digest: savedDigest,
      integrityStatus: "valid",
      expiresAt: iso(Math.min(share.expires, item.ttl)),
    });
  }
}
