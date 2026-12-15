import { createServer, type IncomingMessage } from "node:http";
import { join } from "node:path";
import { createActivityLoader } from "@credora/activity";
import { createApi } from "../apps/api/src/api";
import { MemoryStore } from "../apps/api/src/memory";
import { createSite, reject, secure, validTarget } from "./http";

const port = Number(process.env.PORT ?? 4173);
const origin = `http://127.0.0.1:${port}`;
const api = createApi({
  origin,
  store: new MemoryStore(),
  loadActivity: createActivityLoader(async () => process.env.ETHERSCAN_API_KEY),
});
const site = createSite(origin, join(__dirname, "lambda"), api);

async function dispatch(input: IncomingMessage) {
  const path = input.url ?? "/";
  if (!validTarget(path)) return secure(reject(404), false);
  if (input.headers.host !== new URL(origin).host)
    return secure(reject(403), false);
  const method = input.method ?? "GET";
  if (!["GET", "HEAD", "POST", "DELETE"].includes(method))
    return secure(reject(405), false);
  const headers = new Headers();
  for (const [key, value] of Object.entries(input.headers)) {
    if (value !== undefined)
      headers.set(key, Array.isArray(value) ? value.join(", ") : value);
  }
  const chunks: Buffer[] = [];
  let length = 0;
  for await (const chunk of input.iterator({ destroyOnReturn: false })) {
    const bytes = Buffer.from(chunk);
    length += bytes.length;
    if (length > 16_384) {
      input.resume();
      return secure(reject(413), false);
    }
    chunks.push(bytes);
  }
  const body =
    length > 0 && (method === "POST" || method === "DELETE")
      ? Buffer.concat(chunks)
      : undefined;
  return site(
    new Request(origin + path, { headers, method, body }),
    input.socket.remoteAddress ?? "loopback",
  );
}

createServer(
  { requestTimeout: 20_000, headersTimeout: 10_000, maxHeaderSize: 16_384 },
  async (incoming, outgoing) => {
    try {
      const response = await dispatch(incoming);
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      outgoing.end(Buffer.from(await response.arrayBuffer()));
    } catch {
      outgoing.writeHead(503, { "Cache-Control": "no-store" });
      outgoing.end();
    }
  },
).listen(port, "127.0.0.1", () => {
  console.info(`Credora Passport: ${origin} (almacenamiento local en memoria)`);
});
