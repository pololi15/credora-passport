import { type Activity, USDC_CONTRACT } from "@credora/shared";
import { z } from "zod";

export const DAY = 86_400_000;
const address = z
  .string()
  .regex(/^0x[0-9a-f]{40}$/i)
  .transform((s) => s.toLowerCase());
const digits = z.string().regex(/^\d{1,12}$/);
const rowSchema = z.object({
  from: address,
  to: address,
  contractAddress: address,
  value: z
    .string()
    .regex(/^\d{1,78}$/)
    .pipe(z.string().refine((s) => BigInt(s) < 2n ** 256n)),
  timeStamp: digits,
  hash: z.string().regex(/^0x[0-9a-f]{64}$/i),
  logIndex: z
    .string()
    .regex(/^(?:\d{1,10}|0x[0-9a-f]{1,8})$/i)
    .optional(),
  confirmations: digits.optional(),
  tokenDecimal: z.literal("6"),
});
const zero = "0x" + "0".repeat(40);
type Coverage = Pick<Activity["coverage"], "pageCount" | "provider" | "reason">;
export function calculate(
  rows: readonly unknown[],
  wallet: string,
  asOf: Date,
  source: Coverage,
): Activity {
  const to = asOf.toISOString(),
    start = asOf.getTime() - 90 * DAY,
    from = new Date(start).toISOString(),
    owner = wallet.toLowerCase();
  const reason = new Set(source.reason),
    seen = new Map<string, string>();
  const transfers: Activity["transfers"] = [];
  const monthly = new Map<string, { incoming: bigint; outgoing: bigint }>();
  let incoming = 0n,
    outgoing = 0n,
    inCount = 0,
    outCount = 0,
    selfCount = 0;
  for (const raw of rows) {
    const parsed = rowSchema.safeParse(raw);
    if (!parsed.success) {
      reason.add("Se omitieron filas inválidas del proveedor.");
      continue;
    }
    const r = parsed.data,
      time = Number(r.timeStamp) * 1000;
    if (
      r.contractAddress !== USDC_CONTRACT.toLowerCase() ||
      time < start ||
      time >= asOf.getTime() ||
      (owner !== r.from && owner !== r.to)
    )
      continue;
    if (r.confirmations === undefined)
      reason.add("Confirmaciones desconocidas.");
    else if (Number(r.confirmations) < 12) {
      reason.add("Se excluyeron eventos con menos de 12 confirmaciones.");
      continue;
    }
    if (r.logIndex !== undefined) {
      const key = r.hash.toLowerCase() + ":" + BigInt(r.logIndex).toString();
      const fingerprint = [r.timeStamp, r.from, r.to, r.value].join(":");
      if (seen.has(key)) {
        if (seen.get(key) !== fingerprint)
          reason.add(
            "El proveedor devolvió eventos incompatibles con el mismo índice.",
          );
        continue;
      }
      seen.set(key, fingerprint);
    } else
      reason.add(
        "El proveedor omitió índices de evento. Pueden existir duplicados.",
      );
    const at = new Date(time).toISOString(),
      month = at.slice(0, 7),
      bucket = monthly.get(month) ?? { incoming: 0n, outgoing: 0n };
    const direction = r.from === r.to ? "self" : owner === r.to ? "in" : "out";
    const amount = BigInt(r.value);
    if (direction === "in") {
      incoming += amount;
      bucket.incoming += amount;
      inCount++;
    } else if (direction === "out") {
      outgoing += amount;
      bucket.outgoing += amount;
      outCount++;
    } else selfCount++;
    monthly.set(month, bucket);
    transfers.push({
      at,
      direction,
      amountAtomic: amount.toString(),
      kind: r.from === zero ? "mint" : r.to === zero ? "burn" : "transfer",
    });
  }
  const buckets: Activity["monthly"] = [];
  for (
    let cursor = Date.UTC(
      new Date(start).getUTCFullYear(),
      new Date(start).getUTCMonth(),
    );
    cursor < asOf.getTime();
  ) {
    const date = new Date(cursor),
      month = date.toISOString().slice(0, 7),
      bucket = monthly.get(month);
    const next = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1);
    if (bucket || !reason.size)
      buckets.push({
        month,
        inAtomic: String(bucket?.incoming ?? 0n),
        outAtomic: String(bucket?.outgoing ?? 0n),
        partial: reason.size > 0 || cursor < start || next > asOf.getTime(),
      });
    cursor = next;
  }
  return {
    coverage: {
      ...source,
      reason: [...reason],
      from,
      to,
      fetchedAt: to,
      status: reason.size ? "partial" : "complete",
      observedCount: transfers.length,
    },
    metrics: {
      inAtomic: String(incoming),
      outAtomic: String(outgoing),
      netAtomic: String(incoming - outgoing),
      inCount,
      outCount,
      selfCount,
      eventCount: transfers.length,
    },
    monthly: buckets,
    transfers: transfers.sort((a, b) => b.at.localeCompare(a.at)),
  };
}
