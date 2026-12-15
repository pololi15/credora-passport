import assert from "node:assert/strict";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { z } from "zod";

const target = new URL(process.env.PUBLIC_ORIGIN ?? "http://127.0.0.1:4173");
if (
  target.href !== target.origin + "/" ||
  target.username ||
  target.password ||
  !(
    target.protocol === "https:" ||
    (target.protocol === "http:" && target.hostname === "127.0.0.1")
  )
)
  throw new Error("PUBLIC_ORIGIN debe ser un origen HTTPS o loopback local.");
const origin = target.origin;
// Ephemeral EOA is held only in this process. No RPC, funding, or transaction submission.
const account = privateKeyToAccount(generatePrivateKey());
async function post(path, data, cookie) {
  return fetch(origin + "/api/" + path, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(25_000),
    headers: {
      origin,
      "content-type": "application/json",
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(data),
  });
}
const challenge = await post("auth/challenge", { address: account.address });
assert.equal(challenge.status, 200, "challenge");
const { message, challengeId } = z
  .object({ message: z.string(), challengeId: z.uuid() })
  .parse(await challenge.json());
const signature = await account.signMessage({ message });
const session = await post("auth/verify", { signature, challengeId });
assert.equal(session.status, 200, "signature");
const cookie = session.headers.get("set-cookie")?.split(";")[0];
assert.ok(cookie, "cookie");
try {
  const synced = await post("activity/sync", {}, cookie);
  if (synced.status !== 200)
    throw new Error("Consulta real pendiente. HTTP " + synced.status);
  const activity = z
    .object({
      mode: z.literal("real"),
      coverage: z.object({
        provider: z.literal("etherscan-v2"),
        status: z.enum(["complete", "partial"]),
        observedCount: z.number().int(),
      }),
    })
    .parse(await synced.json());
  console.log(
    JSON.stringify({
      verifiedAt: new Date().toISOString(),
      source: activity.coverage.provider,
      status: activity.coverage.status,
      observedEvents: activity.coverage.observedCount,
      signature: "verified",
    }),
  );
} finally {
  const ended = await post("logout", {}, cookie);
  assert.equal(ended.status, 200, "logout");
}
