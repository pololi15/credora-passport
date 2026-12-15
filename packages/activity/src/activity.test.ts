import { describe, expect, it, vi } from "vitest";
import { activitySchema, USDC_CONTRACT } from "@credora/shared";
import { calculate, createActivityLoader } from "./index";
import { DAY } from "./metrics";
const asOf = new Date("2026-03-10T12:00:00Z");
const owner = "0x" + "1".repeat(40),
  peer = "0x" + "2".repeat(40);
const source = { pageCount: 1, provider: "etherscan-v2" as const, reason: [] };
function row(i: number, extra: Record<string, unknown> = {}) {
  return {
    timeStamp: String((asOf.getTime() - DAY) / 1000),
    hash: "0x" + i.toString(16).padStart(64, "0"),
    contractAddress: USDC_CONTRACT,
    from: peer,
    to: owner,
    value: "125000000",
    tokenDecimal: "6",
    logIndex: "1",
    confirmations: "16",
    ...extra,
  };
}
const run = (rows: unknown[]) => calculate(rows, owner, asOf, source);
describe("USDC activity", () => {
  it("sums atomic units, keeps separate logs, removes duplicates and excludes self from net", () => {
    const first = row(1);
    const data = run([
      first,
      { ...first, logIndex: "0x01" },
      row(1, { value: "25000000", logIndex: "2" }),
      row(2, { from: owner, to: peer, value: "40000000" }),
      row(3, { from: owner, value: "100000000" }),
    ]);
    expect(data.metrics).toEqual({
      inAtomic: "150000000",
      outAtomic: "40000000",
      netAtomic: "110000000",
      inCount: 2,
      outCount: 1,
      selfCount: 1,
      eventCount: 4,
    });
    expect(data.coverage.status).toBe("complete");
  });
  it("keeps lower boundary, excludes upper boundary, filters other wallets/contracts and flags low confirmations", () => {
    const result = run([
      row(1, { timeStamp: String(asOf.getTime() / 1000) }),
      row(2, { timeStamp: String((asOf.getTime() - 90 * DAY) / 1000) }),
      row(3, { to: peer }),
      row(4, { contractAddress: peer }),
      row(5, { confirmations: "11" }),
    ]);
    expect(result.metrics.eventCount).toBe(1);
    expect(result.coverage.status).toBe("partial");
  });
  it("preserves ambiguous matching rows, invalid and conflicting rows explicitly limit coverage", () => {
    const noIndex = row(1, { logIndex: undefined });
    const result = run([
      noIndex,
      noIndex,
      row(2),
      row(2, { value: "1" }),
      row(6, { value: "1.5" }),
    ]);
    expect(result.coverage.reason).toHaveLength(3);
    expect(result.metrics.eventCount).toBe(3);
  });
  it("retains exact large negative amounts, mints, burns and zero values", () => {
    const zero = "0x" + "0".repeat(40),
      big = 2n ** 204n + 1n;
    const result = run([
      row(1, { from: owner, to: zero, value: String(big) }),
      row(2, { from: zero, value: "0" }),
    ]);
    expect(result.metrics.netAtomic).toBe(String(-big));
    expect(result.transfers.map((t) => t.kind)).toEqual(["burn", "mint"]);
    expect(activitySchema.safeParse(result).success).toBe(true);
  });
  it("shows empty months only when covered and marks boundary months", () => {
    const result = run([]);
    expect(result.monthly.map((m) => m.month)).toEqual([
      "2025-12",
      "2026-01",
      "2026-02",
      "2026-03",
    ]);
    expect(result.monthly.map((m) => m.partial)).toEqual([
      true,
      false,
      false,
      true,
    ]);
    expect(result.metrics.eventCount).toBe(0);
    expect(
      run([row(1, { confirmations: undefined })]).monthly.map((m) => m.month),
    ).toEqual(["2026-03"]);
  });
});
const live = { mode: "real" as const, address: owner, asOf };
const page = (data: unknown) =>
  Response.json({ status: "1", message: "OK", result: data });
describe("bounded read-only provider", () => {
  it("avoids external data access in demo", async () => {
    const getKey = vi.fn(async () => undefined),
      network = vi.fn();
    const result = await createActivityLoader(
      getKey,
      network,
    )({ mode: "demo", asOf });
    expect(result.coverage.provider).toBe("synthetic");
    expect(result.metrics.eventCount).toBeGreaterThan(0);
    expect(getKey).not.toHaveBeenCalled();
    expect(network).not.toHaveBeenCalled();
  });
  it("handles missing key and provider error without synthetic fallback", async () => {
    await expect(
      createActivityLoader(async () => undefined)(live),
    ).rejects.toMatchObject({ status: 503 });
    for (const reply of [
      Response.json({ status: "0", message: "NOTOK", result: "limit reached" }),
      new Response("bad JSON"),
      new Response("", { status: 429 }),
      new Response("a".repeat(1_000_001)),
    ]) {
      await expect(
        createActivityLoader(
          async () => "test",
          async () => reply,
        )(live),
      ).rejects.toMatchObject({ status: 502 });
    }
  });
  it("recognizes explicit empty result and binds fixed host, chain, wallet and token", async () => {
    const request: typeof fetch = async (url, init) => {
      const endpoint = new URL(String(url));
      expect(endpoint.origin + endpoint.pathname).toBe(
        "https://api.etherscan.io/v2/api",
      );
      expect(endpoint.searchParams.get("chainid")).toBe("1");
      expect(endpoint.searchParams.get("address")).toBe(owner);
      expect(endpoint.searchParams.get("contractaddress")).toBe(USDC_CONTRACT);
      expect(init?.signal).toBeInstanceOf(AbortSignal);
      return Response.json({
        status: "0",
        message: "No transactions found",
        result: [],
      });
    };
    expect(
      (await createActivityLoader(async () => "test", request)(live)).coverage,
    ).toMatchObject({
      status: "complete",
      observedCount: 0,
      pageCount: 1,
      provider: "etherscan-v2",
    });
  });
  it("ends paginated reads after three pages, reports truncation", async () => {
    let calls = 0;
    const result = await createActivityLoader(
      async () => "test",
      async () => page(Array.from({ length: 100 }, () => row(++calls))),
    )(live);
    expect(result.coverage).toMatchObject({
      pageCount: 3,
      status: "partial",
      observedCount: 300,
    });
  });
  it("preserves observed events after a later page fails", async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        page(Array.from({ length: 100 }, (_, i) => row(i))),
      )
      .mockRejectedValueOnce(new Error("network"));
    expect(
      (await createActivityLoader(async () => "test", request)(live)).coverage,
    ).toMatchObject({ pageCount: 1, status: "partial", observedCount: 100 });
  });
});
describe("provider resilience", () => {
  it("recovers from Etherscan's temporary JSON rate limit and leaves permanent failures alone", async () => {
    const rejected = (result: string) =>
      Response.json({ status: "0", message: "NOTOK", result });
    const temporary = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(rejected("Max rate limit reached"))
      .mockResolvedValueOnce(page([row(1)]));
    const result = await createActivityLoader(
      async () => "test",
      temporary,
    )(live);
    expect(result.coverage.observedCount).toBe(1);
    expect(temporary).toHaveBeenCalledTimes(2);

    const permanent = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(rejected("Invalid API Key"));
    await expect(
      createActivityLoader(async () => "test", permanent)(live),
    ).rejects.toMatchObject({ status: 502 });
    expect(permanent).toHaveBeenCalledTimes(1);
  });
  it("continues after out-of-order timestamps and limits its coverage claim", async () => {
    const old = String((asOf.getTime() - 95 * DAY) / 1000);
    const rows = Array.from({ length: 100 }, (_, i) =>
      row(i, {
        timeStamp: i % 2 === 0 ? old : String(asOf.getTime() / 1000 - 10),
      }),
    );
    rows[99] = row(99, { timeStamp: old });
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(page(rows))
      .mockResolvedValueOnce(page([row(101)]));
    const result = await createActivityLoader(
      async () => "test",
      request,
    )(live);
    expect(result.coverage).toMatchObject({
      pageCount: 2,
      status: "partial",
      observedCount: 50,
    });
  });
  it("retries one transient HTTP failure before accepting a valid page", async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("", { status: 503 }))
      .mockResolvedValueOnce(page([row(1)]));
    const result = await createActivityLoader(
      async () => "test",
      request,
    )(live);
    expect(result.coverage).toMatchObject({
      pageCount: 1,
      status: "complete",
      observedCount: 1,
    });
    expect(request).toHaveBeenCalledTimes(2);
  });
  it("aborts a pending provider read at the overall deadline", async () => {
    const request: typeof fetch = (_url, options) =>
      new Promise((_resolve, reject) =>
        options?.signal?.addEventListener(
          "abort",
          () => reject(new Error("aborted")),
          { once: true },
        ),
      );
    await expect(
      createActivityLoader(async () => "test", request)(live),
    ).rejects.toMatchObject({ status: 502 });
  }, 15500);
});
