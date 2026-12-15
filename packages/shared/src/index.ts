import { z } from "zod";

export const USDC_CONTRACT = "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48";
export const modeSchema = z.enum(["demo", "real"]);
export type Mode = z.infer<typeof modeSchema>;
const date = z.iso.datetime();
const units = z.string().regex(/^\d{1,82}$/);
const count = z.number().int().nonnegative();
export const metricsSchema = z.object({
  inAtomic: units,
  outAtomic: units,
  netAtomic: z.string().regex(/^-?\d{1,82}$/),
  inCount: count,
  outCount: count,
  selfCount: count,
  eventCount: count,
});
export const coverageSchema = z.object({
  status: z.enum(["partial", "complete"]),
  reason: z.array(z.string()),
  from: date,
  to: date,
  fetchedAt: date,
  observedCount: count,
  provider: z.enum(["synthetic", "etherscan-v2"]),
  pageCount: count,
});
const monthly = z.array(
  z.object({
    month: z.string().regex(/^\d{4}-\d{2}$/),
    inAtomic: units,
    outAtomic: units,
    partial: z.boolean(),
  }),
);
export const activitySchema = z.object({
  coverage: coverageSchema,
  metrics: metricsSchema,
  monthly,
  transfers: z
    .array(
      z.object({
        at: date,
        direction: z.enum(["in", "out", "self"]),
        amountAtomic: units,
        kind: z.enum(["mint", "burn", "transfer"]),
      }),
    )
    .max(300),
});
export type Activity = z.infer<typeof activitySchema>;
export const aggregateSchema = z.object({
  schemaVersion: z.literal(1),
  methodologyVersion: z.string(),
  mode: modeSchema,
  chainId: z.literal(1),
  token: z.object({
    contract: z.literal(USDC_CONTRACT),
    decimals: z.literal(6),
  }),
  createdAt: date,
  coverage: coverageSchema,
  metrics: metricsSchema,
  monthly,
  window: z.object({ from: date, to: date }),
  fetchedAt: date,
});
export type Aggregate = z.infer<typeof aggregateSchema>;
