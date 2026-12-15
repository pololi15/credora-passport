import { setTimeout as delay } from "node:timers/promises";
import { smokeFlow } from "./smoke-flow.mjs";

const url = new URL(process.env.PUBLIC_ORIGIN ?? "");
if (
  url.href !== url.origin + "/" ||
  url.protocol !== "https:" ||
  !/^[a-z0-9]+\.execute-api\.[a-z0-9-]+\.amazonaws\.com$/.test(url.hostname)
) {
  throw new Error(
    "PUBLIC_ORIGIN debe ser el origen HTTPS del stack API Gateway.",
  );
}
async function call(path, { method = "GET", cookie, body }) {
  await delay(550);
  const headers = { Origin: url.origin };
  if (cookie) headers.Cookie = cookie;
  if (body) headers["Content-Type"] = "application/json";
  const response = await fetch(url.origin + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    redirect: "error",
    signal: AbortSignal.timeout(25_000),
  });
  return {
    status: response.status,
    body: await response.text(),
    cookie: response.headers.getSetCookie()[0],
    headers: response.headers,
  };
}
call.secure = true;
const checks = await smokeFlow(call);
console.info(
  JSON.stringify({
    utc: new Date().toISOString(),
    environment: "public-aws",
    origin: url.origin,
    test: "demo-report-share-revoke",
    requestsPassed: checks,
  }),
);
