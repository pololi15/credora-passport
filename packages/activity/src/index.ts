import { type Mode, USDC_CONTRACT } from "@credora/shared";
import { setTimeout as wait } from "node:timers/promises";
import { calculate, DAY } from "./metrics";
import { z } from "zod";
export { calculate } from "./metrics";
export class ActivityError extends Error {
  constructor(
    readonly status: 502 | 503,
    message: string,
  ) {
    super(message);
  }
}
const demoOwner = "0x" + "1".repeat(40),
  demoPeer = "0x" + "2".repeat(40);
function demo(asOf: Date) {
  const rows = [
    900, 310, -185, 490, -350, 240, 650, -185, 420, 175, -90, 310, 115, -100, 0,
  ].map((units, i) => ({
    from: units > 0 ? demoPeer : demoOwner,
    to: units >= 0 ? demoOwner : demoPeer,
    contractAddress: USDC_CONTRACT,
    value: String((BigInt(Math.abs(units)) || 50n) * 1_000_000n),
    timeStamp: String(Math.floor((asOf.getTime() - (i * 6 + 1) * DAY) / 1000)),
    hash: "0x" + (i + 1).toString(16).padStart(64, "0"),
    logIndex: "0",
    tokenDecimal: "6",
    confirmations: "100",
  }));
  return calculate(rows, demoOwner, asOf, {
    pageCount: 0,
    provider: "synthetic",
    reason: [],
  });
}
const envelope = z.object({
  status: z.string(),
  message: z.string(),
  result: z.unknown(),
});
class TemporaryProviderError extends Error {}
const timestamp = z.object({ timeStamp: z.string().regex(/^\d{1,12}$/) });
async function getPage(url: URL, signal: AbortSignal, request: typeof fetch) {
  const response = await request(url, { signal, redirect: "error" });
  if (response.status === 429 || response.status >= 500) {
    await response.body?.cancel();
    throw new TemporaryProviderError();
  }
  if (!response.ok || !response.body)
    throw new ActivityError(502, "Etherscan no está disponible.");
  const reader = response.body.getReader(),
    chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > 1_000_000) {
        await reader.cancel();
        throw new ActivityError(
          502,
          "Etherscan superó el límite de respuesta.",
        );
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const page = envelope.parse(
    JSON.parse(Buffer.concat(chunks).toString("utf8")),
  );
  if (
    page.status === "0" &&
    typeof page.result === "string" &&
    /^max rate limit reached\b/i.test(page.result)
  )
    throw new TemporaryProviderError();
  if (
    page.status === "0" &&
    page.message.toLowerCase() === "no transactions found" &&
    Array.isArray(page.result) &&
    !page.result.length
  )
    return [];
  if (
    page.status !== "1" ||
    !Array.isArray(page.result) ||
    page.result.length > 100
  )
    throw new ActivityError(502, "Etherscan rechazó la consulta.");
  return page.result as unknown[];
}
export function createActivityLoader(
  getKey: () => Promise<string | undefined>,
  request: typeof fetch = fetch,
) {
  return async ({
    mode,
    address,
    asOf,
  }: {
    mode: Mode;
    address?: string;
    asOf: Date;
  }) => {
    if (mode === "demo") return demo(asOf);
    if (!address || !/^0x[0-9a-f]{40}$/i.test(address))
      throw new ActivityError(502, "Dirección inválida.");
    let key: string | undefined;
    try {
      key = await getKey();
    } catch {
      throw new ActivityError(503, "Consulta real sin configurar.");
    }
    if (!key) throw new ActivityError(503, "Consulta real sin configurar.");
    const signal = AbortSignal.timeout(12000),
      rows: unknown[] = [],
      reason: string[] = [];
    let pageCount = 0;
    let previousTime = Infinity;
    let ordered = true;
    let retryAvailable = true;
    try {
      for (let page = 1; page <= 3; page++) {
        if (page > 1) await wait(510, undefined, { signal });
        const url = new URL("https://api.etherscan.io/v2/api");
        url.search = new URLSearchParams({
          module: "account",
          action: "tokentx",
          chainid: "1",
          address,
          contractaddress: USDC_CONTRACT,
          offset: "100",
          sort: "desc",
          apikey: key,
          page: String(page),
        }).toString();
        const data = await getPage(url, signal, request).catch(
          async (error) => {
            if (
              !(error instanceof TemporaryProviderError) ||
              !retryAvailable ||
              signal.aborted
            )
              throw error;
            retryAvailable = false;
            await wait(1000, undefined, { signal });
            return getPage(url, signal, request);
          },
        );
        pageCount++;
        rows.push(...data);
        for (const event of data) {
          const parsed = timestamp.safeParse(event);
          if (!parsed.success) {
            ordered = false;
            continue;
          }
          const time = Number(parsed.data.timeStamp) * 1000;
          if (time > previousTime && ordered) {
            ordered = false;
            reason.push("El proveedor devolvió eventos fuera de orden.");
          }
          previousTime = time;
        }
        if (
          data.length < 100 ||
          (ordered && previousTime < asOf.getTime() - 90 * DAY)
        )
          break;
        if (page === 3)
          reason.push("Se alcanzó el máximo de 300 eventos consultados.");
      }
    } catch {
      if (!pageCount)
        throw new ActivityError(
          502,
          "La consulta a Etherscan falló. Intenta más tarde.",
        );
      reason.push("No se pudieron recuperar todas las páginas.");
    }
    return calculate(rows, address, asOf, {
      pageCount,
      provider: "etherscan-v2",
      reason,
    });
  };
}
