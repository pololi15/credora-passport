import { GetParameterCommand, SSMClient } from "@aws-sdk/client-ssm";
import { createActivityLoader } from "@credora/activity";
import { createApi } from "../apps/api/src/api";
import { DynamoStore } from "../apps/api/src/dynamo";
import { createSite, reject, secure, validTarget } from "./http";

interface GatewayRequest {
  rawPath: string;
  rawQueryString: string;
  headers: Record<string, string>;
  cookies?: string[];
  body?: string;
  isBase64Encoded?: boolean;
  requestContext: { http: { method: string; sourceIp: string } };
}

const origin = process.env.PUBLIC_ORIGIN;
const table = process.env.TABLE_NAME;
if (!origin || !/^https:\/\/[a-z0-9.-]+$/.test(origin) || !table)
  throw new Error("Missing deployment configuration");

const provider = new SSMClient({ maxAttempts: 2 });
let cachedKey: { key: string; expires: number } | undefined;
async function providerKey() {
  const name = process.env.ETHERSCAN_PARAMETER;
  if (!name) return undefined;
  if (cachedKey && cachedKey.expires > Date.now()) return cachedKey.key;
  const { Parameter } = await provider.send(
    new GetParameterCommand({ Name: name, WithDecryption: true }),
    { abortSignal: AbortSignal.timeout(2000) },
  );
  if (!Parameter?.Value || Parameter.Type !== "SecureString")
    throw new Error("Provider configuration unavailable");
  cachedKey = { key: Parameter.Value, expires: Date.now() + 300_000 };
  return cachedKey.key;
}
const site = createSite(
  origin,
  __dirname,
  createApi({
    origin,
    store: new DynamoStore(table),
    loadActivity: createActivityLoader(providerKey),
  }),
);

async function dispatch(event: GatewayRequest) {
  if (!validTarget(event.rawPath)) return secure(reject(404), true);
  const method = event.requestContext.http.method;
  if (!["GET", "HEAD", "POST", "DELETE"].includes(method))
    return secure(reject(405), true);
  if (
    event.body &&
    Buffer.byteLength(event.body, event.isBase64Encoded ? "base64" : "utf8") >
      16_384
  )
    return secure(reject(413), true);
  const headers = new Headers(event.headers);
  if (event.cookies?.length) headers.set("Cookie", event.cookies.join("; "));
  const url =
    origin +
    event.rawPath +
    (event.rawQueryString ? "?" + event.rawQueryString : "");
  const body =
    event.body && method !== "HEAD" && method !== "GET"
      ? Buffer.from(event.body, event.isBase64Encoded ? "base64" : "utf8")
      : undefined;
  return site(
    new Request(url, { method, headers, body }),
    event.requestContext.http.sourceIp,
  );
}

export async function handler(event: GatewayRequest) {
  const response = await dispatch(event);
  if (response.status >= 500) {
    console.warn(
      JSON.stringify({
        event: "request_failed",
        status: response.status,
        requestId: response.headers.get("x-request-id") ?? undefined,
      }),
    );
  }
  const headers = Object.fromEntries(response.headers);
  delete headers["set-cookie"];
  const cookies = response.headers.getSetCookie();
  return {
    statusCode: response.status,
    headers,
    cookies,
    isBase64Encoded: true,
    body: Buffer.from(await response.arrayBuffer()).toString("base64"),
  };
}
