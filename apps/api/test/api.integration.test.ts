import { describe, expect, it, vi } from "vitest";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { parseSiweMessage } from "viem/siwe";
import { z } from "zod";
import { type Activity } from "@credora/shared";
import { createApi } from "../src/api.js";
import { MemoryStore } from "../src/memory.js";
import { canonical, type ActivityLoader } from "../src/reports.js";
import { digest } from "../src/http.js";
import { key } from "../src/store.js";

const origin = "https://passport.example";
const start = Date.UTC(2026, 10, 15, 16, 0, 0);
const stamp = new Date(start).toISOString();
const activity: Activity = {
  coverage: {
    provider: "synthetic",
    status: "complete",
    from: new Date(start - 90 * 86400_000).toISOString(),
    to: stamp,
    fetchedAt: stamp,
    observedCount: 0,
    reason: [],
    pageCount: 1,
  },
  metrics: {
    inAtomic: "0",
    outAtomic: "0",
    netAtomic: "0",
    inCount: 0,
    outCount: 0,
    selfCount: 0,
    eventCount: 0,
  },
  monthly: [],
  transfers: [],
};

function setup(loader: ActivityLoader = async () => activity) {
  let time = start;
  const store = new MemoryStore(() => time);
  const options = {
    store,
    origin,
    now: () => new Date(time),
    loadActivity: loader,
  };
  const api = createApi(options);
  function request(
    path: string,
    method = "GET",
    input?: unknown,
    cookie?: string,
    requestOrigin = origin,
  ) {
    const headers = new Headers({
      origin: requestOrigin,
      "content-type": "application/json",
    });
    if (cookie) headers.set("cookie", cookie);
    return new Request(origin + "/api" + path, {
      method,
      headers,
      body:
        method === "GET" || (method === "DELETE" && !input)
          ? undefined
          : JSON.stringify(input ?? {}),
    });
  }
  const call = (...args: Parameters<typeof request>) =>
    api(request(...args), "local-test");
  async function session() {
    const result = await call("/demo/session", "POST");
    expect(result.status).toBe(200);
    return cookieOf(result);
  }
  async function report(cookie: string) {
    const snapshot = await call("/activity/sync", "POST", {}, cookie);
    expect(snapshot.status).toBe(200);
    const { snapshotId } = z
      .object({ snapshotId: z.uuid() })
      .parse(await snapshot.json());
    const result = await call("/reports", "POST", { snapshotId }, cookie);
    expect(result.status).toBe(201);
    const report = z
      .object({
        reportId: z.uuid(),
        digest: z.string(),
        aggregate: z.object({ mode: z.enum(["demo", "real"]) }).passthrough(),
      })
      .passthrough()
      .parse(await result.json());
    return { snapshotId, report };
  }
  async function share(cookie: string, reportId: string, ttlHours = 1) {
    const result = await call(
      "/reports/" + reportId + "/shares",
      "POST",
      { consent: true, ttlHours },
      cookie,
    );
    expect(result.status).toBe(201);
    return z
      .object({ token: z.string(), shareId: z.uuid(), expiresAt: z.string() })
      .parse(await result.json());
  }
  const wall = (ms: number) => {
    time += ms;
  };
  return { api, options, store, call, report, share, session, wall, request };
}
function cookieOf(res: Response) {
  const cookie = res.headers.get("set-cookie")?.split(";")[0];
  if (!cookie) throw new Error("Expected cookie");
  return cookie;
}
async function challenge(run: ReturnType<typeof setup>, address: string) {
  const result = await run.call("/auth/challenge", "POST", { address });
  expect(result.status).toBe(200);
  return z
    .object({
      challengeId: z.uuid(),
      message: z.string(),
      expiresAt: z.string(),
    })
    .parse(await result.json());
}
async function realSession(run: ReturnType<typeof setup>, cookie?: string) {
  const account = privateKeyToAccount(generatePrivateKey());
  const proof = await challenge(run, account.address);
  const signature = await account.signMessage({ message: proof.message });
  const result = await run.call(
    "/auth/verify",
    "POST",
    { challengeId: proof.challengeId, signature },
    cookie,
  );
  expect(result.status).toBe(200);
  return { account, cookie: cookieOf(result) };
}

describe("wallet sessions", () => {
  it("produces a scoped EIP-4361 challenge and grants access after EOA signature", async () => {
    const run = setup();
    const account = privateKeyToAccount(generatePrivateKey());
    const { challengeId, message, expiresAt } = await challenge(
      run,
      account.address,
    );
    expect(parseSiweMessage(message)).toMatchObject({
      domain: "passport.example",
      scheme: "https",
      uri: origin,
      chainId: 1,
      address: account.address,
      nonce: expect.stringMatching(/^[0-9a-f]{32}$/),
      version: "1",
      requestId: challengeId,
      issuedAt: new Date(start),
      expirationTime: new Date(start + 300_000),
    });
    expect(expiresAt).toBe(new Date(start + 300_000).toISOString());
    const signature = await account.signMessage({ message });
    const result = await run.call("/auth/verify", "POST", {
      challengeId,
      signature,
    });
    expect(result.status).toBe(200);
    expect(result.headers.get("set-cookie")).toMatch(
      /^__Host-credora=.+; Path=\/; HttpOnly; SameSite=Strict; Max-Age=7200; Secure$/,
    );
    expect(
      await (
        await run.call("/session", "GET", undefined, cookieOf(result))
      ).json(),
    ).toMatchObject({ mode: "real", address: account.address });
    expect(
      (await run.call("/auth/verify", "POST", { challengeId, signature }))
        .status,
    ).toBe(401);
  });
  it.each(["domain", "chain", "address", "nonce"] as const)(
    "rejects a signature for a different %s",
    async (field) => {
      const run = setup();
      const account = privateKeyToAccount(generatePrivateKey());
      const { challengeId, message } = await challenge(run, account.address);
      const signer =
        field === "address"
          ? privateKeyToAccount(generatePrivateKey())
          : account;
      const modified =
        field === "domain"
          ? message.replace("passport.example", "other.example")
          : field === "chain"
            ? message.replace("Chain ID: 1", "Chain ID: 10")
            : field === "nonce"
              ? message.replace(/Nonce: [0-9a-f]+/, "Nonce: aaaaaaaa")
              : message;
      const signature = await signer.signMessage({ message: modified });
      expect(
        (await run.call("/auth/verify", "POST", { challengeId, signature }))
          .status,
      ).toBe(401);
    },
  );
  it("expires challenges without relying on DynamoDB TTL deletion", async () => {
    const run = setup();
    const account = privateKeyToAccount(generatePrivateKey());
    const { challengeId, message } = await challenge(run, account.address);
    const signature = await account.signMessage({ message });
    run.wall(300_000);
    expect(
      (await run.call("/auth/verify", "POST", { challengeId, signature }))
        .status,
    ).toBe(401);
  });
  it("permits one session under concurrent verification", async () => {
    const run = setup();
    const account = privateKeyToAccount(generatePrivateKey());
    const { challengeId, message } = await challenge(run, account.address);
    const signature = await account.signMessage({ message });
    const results = await Promise.all(
      Array.from({ length: 3 }, () =>
        run.call("/auth/verify", "POST", { challengeId, signature }),
      ),
    );
    expect(results.filter((response) => response.status === 200)).toHaveLength(
      1,
    );
    expect(
      results.filter((response) => [401, 409].includes(response.status)),
    ).toHaveLength(2);
  });
  it("invalidates old sessions when changing mode, then logs out on the server", async () => {
    const run = setup();
    const demo = await run.session();
    const { report } = await run.report(demo);
    const real = await realSession(run, demo);
    expect(
      (
        await run.call(
          "/reports/" + report.reportId,
          "GET",
          undefined,
          real.cookie,
        )
      ).status,
    ).toBe(404);
    expect((await run.call("/session", "GET", undefined, demo)).status).toBe(
      401,
    );
    expect((await run.call("/logout", "POST", {}, real.cookie)).status).toBe(
      200,
    );
    expect(
      (await run.call("/session", "GET", undefined, real.cookie)).status,
    ).toBe(401);
  });
  it("retains real reports across sign-ins and enforces seven-day expiry while rows remain", async () => {
    const realActivity = {
      ...activity,
      coverage: { ...activity.coverage, provider: "etherscan-v2" as const },
    };
    const run = setup(async () => realActivity);
    const { account, cookie } = await realSession(run);
    const { report } = await run.report(cookie);
    const path = "/reports/" + report.reportId;
    expect(
      await (await run.call(path, "GET", undefined, cookie)).json(),
    ).toMatchObject({
      expiresAt: new Date(start + 7 * 86400_000).toISOString(),
      aggregate: { mode: "real", coverage: { provider: "etherscan-v2" } },
    });
    await run.call("/logout", "POST", {}, cookie);
    async function signIn() {
      const { challengeId, message } = await challenge(run, account.address);
      const signature = await account.signMessage({ message });
      return cookieOf(
        await run.call("/auth/verify", "POST", { challengeId, signature }),
      );
    }
    run.wall(6 * 86400_000);
    const nextSession = await signIn();
    expect((await run.call(path, "GET", undefined, nextSession)).status).toBe(
      200,
    );
    run.wall(86400_000);
    const expired = await signIn();
    expect((await run.call(path, "GET", undefined, expired)).status).toBe(404);
  });
  it("rejects an activity result whose source disagrees with its owner mode", async () => {
    const run = setup();
    const { cookie } = await realSession(run);
    expect((await run.call("/activity/sync", "POST", {}, cookie)).status).toBe(
      503,
    );
  });
  it("issues one successor during rotation and accepts a later independent login with a stale cookie", async () => {
    const run = setup();
    const previous = await run.session();
    const rotate = () => run.call("/demo/session", "POST", {}, previous);
    const results = await Promise.all([rotate(), rotate(), rotate()]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409]);
    expect(
      (await run.call("/session", "GET", undefined, previous)).status,
    ).toBe(401);
    expect((await rotate()).status).toBe(409);
    run.wall(31_000);
    const account = await realSession(run, previous);
    expect(
      (await run.call("/session", "GET", undefined, account.cookie)).status,
    ).toBe(200);
  });
  it("prunes expired local rows and counters during subsequent writes", async () => {
    let clock = start;
    const store = new MemoryStore(() => clock);
    const disposable = key("temporary");
    const ttl = Math.floor(clock / 1000) + 5;
    await store.write([
      { put: { ...disposable, ttl, data: {}, version: "first" } },
    ]);
    await store.limit("example", 1, ttl);
    clock += 61_000;
    await store.limit("example", 1, ttl + 120);
    expect(await store.get(disposable)).toBeUndefined();
  });
  it("expires sessions while the item still exists", async () => {
    const run = setup();
    const cookie = await run.session();
    run.wall(7200_000);
    expect((await run.call("/session", "GET", undefined, cookie)).status).toBe(
      401,
    );
  });
});

describe("report lifecycle", () => {
  it("persists and retrieves the same snapshot and hashed report in another handler", async () => {
    const run = setup();
    const owner = await run.session();
    const { snapshotId, report } = await run.report(owner);
    const otherInvocation = createApi(run.options);
    const returned = await otherInvocation(
      run.request("/reports/" + report.reportId, "GET", undefined, owner),
    );
    expect(await returned.json()).toEqual(report);
    expect(report.digest).toEqual(digest(canonical(report.aggregate)));
    expect(
      (await run.call("/activity/" + snapshotId, "GET", undefined, owner))
        .status,
    ).toBe(200);
    expect(
      await (await run.call("/reports", "GET", undefined, owner)).json(),
    ).toMatchObject({ reports: [{ reportId: report.reportId }] });
    const stranger = await run.session();
    expect(
      (await run.call("/activity/" + snapshotId, "GET", undefined, stranger))
        .status,
    ).toBe(404);
    expect(
      (await run.call("/reports", "POST", { snapshotId }, stranger)).status,
    ).toBe(404);
    expect(
      (
        await run.call(
          "/reports/" + report.reportId,
          "DELETE",
          undefined,
          stranger,
        )
      ).status,
    ).toBe(404);
  });
  it("requires consent, enforces 1–24h, and returns no token in management views", async () => {
    const run = setup();
    const owner = await run.session();
    const { report } = await run.report(owner);
    const path = "/reports/" + report.reportId + "/shares";
    for (const input of [
      { ttlHours: 1 },
      { consent: false, ttlHours: 1 },
      { consent: true, ttlHours: 25 },
      { consent: true, ttlHours: 0 },
    ]) {
      expect((await run.call(path, "POST", input, owner)).status).toBe(400);
    }
    const share = await run.share(owner, report.reportId, 24);
    expect(
      await (await run.call(path, "GET", undefined, owner)).json(),
    ).toEqual({
      shares: [{ shareId: share.shareId, expiresAt: share.expiresAt }],
    });
    const resolved = await run.call("/share/resolve", "POST", {
      token: share.token,
    });
    expect(await resolved.json()).toEqual({
      aggregate: report.aggregate,
      digest: report.digest,
      integrityStatus: "valid",
      expiresAt: share.expiresAt,
    });
    expect(JSON.stringify(report.aggregate)).not.toMatch(
      /ownerKey|snapshotId|transfers|shareId|address|txHash/,
    );
    expect(
      (await run.call(path + "/" + share.shareId, "DELETE", undefined, owner))
        .status,
    ).toBe(200);
    expect(
      (await run.call("/share/resolve", "POST", { token: share.token })).status,
    ).toBe(404);
  });
  it("rejects expired or deleted reports and denies read access on digest mismatch", async () => {
    const run = setup();
    const cookie = await run.session();
    const { report } = await run.report(cookie);
    const a = await run.share(cookie, report.reportId, 1);
    const b = await run.share(cookie, report.reportId, 24);
    run.wall(3600_000);
    expect(
      (await run.call("/share/resolve", "POST", { token: a.token })).status,
    ).toBe(404);
    const pointer = await run.store.get(key("TOKEN#" + digest(b.token)));
    const { pk } = z.object({ pk: z.string() }).parse(pointer?.data);
    const record = await run.store.get(key(pk, "REPORT#" + report.reportId));
    if (!record) throw new Error("Expected report");
    await run.store.write([
      { put: { ...record, data: { ...report, digest: "0".repeat(64) } } },
    ]);
    expect(
      (await run.call("/share/resolve", "POST", { token: b.token })).status,
    ).toBe(404);
    await run.store.write([{ put: record }]);
    expect(
      (await run.call("/share/resolve", "POST", { token: b.token })).status,
    ).toBe(200);
    expect(
      (
        await run.call(
          "/reports/" + report.reportId,
          "DELETE",
          undefined,
          cookie,
        )
      ).status,
    ).toBe(200);
    expect(
      (await run.call("/share/resolve", "POST", { token: b.token })).status,
    ).toBe(404);
    expect(
      (await run.call("/reports/" + report.reportId, "GET", undefined, cookie))
        .status,
    ).toBe(404);
  });
  it("limits a report to three active links, including concurrent requests, and reuses revoked slots", async () => {
    const run = setup();
    const owner = await run.session();
    const { report } = await run.report(owner);
    const a = await run.share(owner, report.reportId);
    await run.share(owner, report.reportId);
    const path = "/reports/" + report.reportId + "/shares";
    const results = await Promise.all(
      Array.from({ length: 3 }, () =>
        run.call(path, "POST", { consent: true, ttlHours: 1 }, owner),
      ),
    );
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(
      (await run.call(path, "POST", { consent: true, ttlHours: 1 }, owner))
        .status,
    ).toBe(429);
    await run.call(path + "/" + a.shareId, "DELETE", undefined, owner);
    const replacement = await run.share(owner, report.reportId);
    expect(
      (await run.call("/share/resolve", "POST", { token: a.token })).status,
    ).toBe(404);
    expect(
      (await run.call("/share/resolve", "POST", { token: replacement.token }))
        .status,
    ).toBe(200);
  });
  it("limits sync per owner and reports per window, leaving other sessions independent", async () => {
    const run = setup();
    const owner = await run.session();
    const { snapshotId } = await run.report(owner);
    expect((await run.call("/activity/sync", "POST", {}, owner)).status).toBe(
      429,
    );
    for (let i = 1; i < 5; i++)
      expect(
        (await run.call("/reports", "POST", { snapshotId }, owner)).status,
      ).toBe(201);
    expect(
      (await run.call("/reports", "POST", { snapshotId }, owner)).status,
    ).toBe(429);
    expect(
      (await run.call("/activity/sync", "POST", {}, await run.session()))
        .status,
    ).toBe(200);
  });
  it("uses a stable canonical representation and rejects approximate numeric input", () => {
    expect(
      canonical({ z: ["🍇", { y: true, a: null }], a: "10000000000000000001" }),
    ).toBe('{"a":"10000000000000000001","z":["🍇",{"a":null,"y":true}]}');
    expect(() => canonical({ amount: 0.01 })).toThrow();
  });
});
describe("public request boundaries", () => {
  it("requires the exact origin and rejects malformed, unknown or oversized requests", async () => {
    const run = setup();
    expect(
      (
        await run.call(
          "/demo/session",
          "POST",
          {},
          undefined,
          "https://other.example",
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await run.api(
          new Request(origin + "/api/demo/session", { method: "POST" }),
        )
      ).status,
    ).toBe(403);
    expect(
      (await run.call("/demo/session", "POST", { extra: true })).status,
    ).toBe(400);
    expect(
      (await run.call("/demo/session", "POST", { value: "x".repeat(17_000) }))
        .status,
    ).toBe(413);
    expect((await run.call("/session?token=invalid")).status).toBe(400);
    expect((await run.call("/unknown")).status).toBe(404);
    expect((await run.call("/activity/sync", "POST")).status).toBe(401);
    expect(() =>
      createApi({ ...run.options, origin: "http://public.example" }),
    ).toThrow();
  });
  it("rate-limits anonymous session creation per trusted source", async () => {
    const run = setup();
    for (let i = 0; i < 60; i++)
      expect((await run.call("/demo/session", "POST")).status).toBe(200);
    expect((await run.call("/demo/session", "POST")).status).toBe(429);
    expect(
      (await run.api(run.request("/demo/session", "POST"), "other-source"))
        .status,
    ).toBe(200);
  });
  it("only syncs a signed owner address and surfaces provider failure without a synthetic substitution", async () => {
    const upstream = vi.fn<ActivityLoader>().mockRejectedValue(
      Object.assign(new Error("Private provider diagnostic"), {
        status: 502,
      }),
    );
    const run = setup(upstream);
    const real = await realSession(run);
    const result = await run.call("/activity/sync", "POST", {}, real.cookie);
    expect(result.status).toBe(502);
    expect(await result.text()).not.toContain("Private provider diagnostic");
    expect(upstream).toHaveBeenCalledExactlyOnceWith({
      mode: "real",
      address: real.account.address,
      asOf: new Date(start),
    });
  });
});
