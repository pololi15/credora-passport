import { createHash, randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import type { Key, Row, Store } from "./store.js";

export const hour = 3600;
export const seconds = (date: Date) => Math.floor(date.getTime() / 1000);
export const iso = (epoch: number) => new Date(epoch * 1000).toISOString();
export const digest = (value: string) =>
  createHash("sha256").update(value, "utf8").digest("hex");
export const token = () => randomBytes(32).toString("base64url");
export const id = () => randomUUID();
export const empty = z.strictObject({});
export const uuid = z.uuid();
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}
export const notFound = () =>
  new HttpError(404, "not_found", "El recurso no está disponible.");
export const unauthorized = () =>
  new HttpError(401, "unauthorized", "Inicia una sesión válida.");
export const invalid = () =>
  new HttpError(400, "invalid_request", "Revisa los datos de la solicitud.");
export const limited = () =>
  new HttpError(
    429,
    "rate_limit",
    "Alcanzaste el límite temporal. Inténtalo más tarde.",
  );
export function validate<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw invalid();
  return result.data;
}
export function row(key: Key, data: unknown, ttl: number): Row {
  return { ...key, version: id(), ttl, data };
}
export async function live(store: Store, key: Key, time: number) {
  const item = await store.get(key);
  return item && item.ttl > time ? item : undefined;
}
export async function limit(
  store: Store,
  scope: string,
  max: number,
  duration: number,
  time: number,
) {
  const bucket = Math.floor(time / duration);
  await store.limit(
    `${bucket}#${digest(`${duration}:${bucket}:${scope}`)}`,
    max,
    (bucket + 1) * duration,
  );
}
export function json(
  data: unknown,
  status = 200,
  cookie?: string,
  requestId = id(),
) {
  const headers = new Headers({
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    "X-Request-Id": requestId,
  });
  if (cookie) headers.set("Set-Cookie", cookie);
  return new Response(JSON.stringify(data), { status, headers });
}

export async function body(req: Request): Promise<unknown> {
  const tooLarge = () =>
    new HttpError(413, "payload_too_large", "La solicitud supera 16 KiB.");
  const maxBytes = 16 * 1024;
  if (Number(req.headers.get("content-length")) > maxBytes) throw tooLarge();
  if (!req.body) {
    if (req.method === "DELETE") return {};
    throw invalid();
  }
  if (
    req.headers.get("content-type")?.split(";")[0]?.trim() !==
    "application/json"
  )
    throw invalid();
  const chunks: Uint8Array[] = [];
  const reader = req.body.getReader();
  let size = 0;
  for (;;) {
    const result = await reader.read();
    if (result.done) break;
    size += result.value.length;
    if (size > maxBytes) {
      await reader.cancel();
      throw tooLarge();
    }
    chunks.push(result.value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
  } catch {
    throw invalid();
  }
}
