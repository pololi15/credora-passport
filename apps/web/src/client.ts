import { z } from "zod";
import { activitySchema, aggregateSchema, modeSchema } from "@credora/shared";

export const sessionSchema = z.object({
  mode: modeSchema,
  address: z.string().optional(),
  expiresAt: z.iso.datetime(),
});
const challengeSchema = z.object({
  challengeId: z.uuid(),
  message: z.string(),
  expiresAt: z.iso.datetime(),
});
export const snapshotSchema = activitySchema.extend({
  snapshotId: z.uuid(),
  mode: modeSchema,
});
const reportInfo = z.object({
  reportId: z.uuid(),
  digest: z.string().regex(/^[a-f0-9]{64}$/),
  createdAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
});
export const reportSchema = reportInfo.extend({ aggregate: aggregateSchema });
export const reportList = z.object({
  reports: z.array(reportInfo),
  cursor: z.string().optional(),
});
export const shareCreated = z.object({
  shareId: z.uuid(),
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  expiresAt: z.iso.datetime(),
});
export const shareList = z.object({
  shares: z.array(
    z.object({
      shareId: z.uuid(),
      expiresAt: z.iso.datetime(),
      revokedAt: z.string().nullable().optional(),
    }),
  ),
});
export const resolved = z.object({
  aggregate: aggregateSchema,
  digest: z.string().regex(/^[a-f0-9]{64}$/),
  integrityStatus: z.literal("valid"),
  expiresAt: z.iso.datetime(),
});
export const acknowledged = z.object({ ok: z.literal(true) });
export type Session = z.infer<typeof sessionSchema>;
export type Snapshot = z.infer<typeof snapshotSchema>;
export type Report = z.infer<typeof reportSchema>;
export type ReportInfo = z.infer<typeof reportInfo>;
export type Share = z.infer<typeof shareList>["shares"][number];

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const messages: Record<number, string> = {
  400: "Revisa los datos e inténtalo de nuevo.",
  401: "La sesión ha caducado. Vuelve a iniciar desde el principio.",
  403: "La solicitud no pudo autorizarse. Vuelve a abrir la aplicación en su dirección original.",
  404: "El recurso no está disponible.",
  409: "La operación entró en conflicto con otra solicitud. Actualiza la página.",
  413: "El contenido supera el tamaño permitido.",
  429: "Has alcanzado el límite temporal de consultas. Inténtalo más tarde.",
  502: "Etherscan no pudo completar la consulta. Puedes volver a intentarlo.",
  503: "El servicio solicitado no está disponible en este momento.",
};

export async function api<S extends z.ZodType>(
  path: string,
  schema: S,
  options: {
    method?: "POST" | "DELETE";
    body?: object;
    signal?: AbortSignal;
  } = {},
): Promise<z.infer<S>> {
  let response: Response;
  try {
    response = await fetch("/api" + path, {
      method: options.method ?? "GET",
      credentials: "same-origin",
      cache: "no-store",
      signal: options.signal,
      ...(options.method === "POST"
        ? {
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(options.body ?? {}),
          }
        : {}),
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new Error(
      "No pudimos conectar con Credora. Comprueba tu conexión y vuelve a intentarlo.",
      { cause: error },
    );
  }
  if (!response.ok)
    throw new ApiError(
      response.status,
      messages[response.status] ?? "La solicitud no pudo completarse.",
    );
  const parsed = schema.safeParse(await response.json().catch(() => null));
  if (!parsed.success)
    throw new Error(
      "El servidor devolvió una respuesta inesperada. Actualiza la página o inténtalo más tarde.",
    );
  return parsed.data;
}

interface EthereumWallet {
  request(input: { method: string; params?: unknown[] }): Promise<unknown>;
}
declare global {
  interface Window {
    ethereum?: EthereumWallet;
  }
}

export async function authenticateWallet(
  setStep: (message: string) => void,
): Promise<Session> {
  const wallet = window.ethereum;
  if (!wallet)
    throw new Error(
      "No encontramos una wallet compatible. Abre Credora en el navegador de tu wallet o prueba la demo.",
    );
  const request = async (method: string, params?: unknown[]) => {
    try {
      return await wallet.request({ method, params });
    } catch {
      throw new Error(
        "La wallet no autorizó la solicitud. Puedes intentarlo de nuevo.",
      );
    }
  };
  setStep("Conecta tu cuenta en la wallet…");
  const accounts = z
    .array(z.string().regex(/^0x[0-9a-fA-F]{40}$/))
    .nonempty()
    .safeParse(await request("eth_requestAccounts"));
  if (!accounts.success)
    throw new Error("La wallet no devolvió una cuenta Ethereum válida.");
  if ((await request("eth_chainId")) !== "0x1")
    throw new Error(
      "Selecciona Ethereum mainnet en tu wallet y vuelve a conectar.",
    );
  const address = accounts.data[0];
  const { challengeId, message } = await api(
    "/auth/challenge",
    challengeSchema,
    { method: "POST", body: { address } },
  );
  setStep("Revisa el mensaje de acceso y confirma la firma en tu wallet…");
  const bytes = new TextEncoder().encode(message);
  const hex =
    "0x" +
    Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  const signature = await request("personal_sign", [hex, address]);
  if (typeof signature !== "string")
    throw new Error("La wallet no devolvió una firma válida.");
  return api("/auth/verify", sessionSchema, {
    method: "POST",
    body: { challengeId, signature },
  });
}

export function usdc(atomic: string) {
  const amount = BigInt(atomic);
  const magnitude = amount < 0n ? -amount : amount;
  const whole = new Intl.NumberFormat("es-ES", {
    useGrouping: true,
  }).format(magnitude / 1_000_000n);
  const fraction = (magnitude % 1_000_000n)
    .toString()
    .padStart(6, "0")
    .replace(/0+$/, "");
  return (amount < 0n ? "−" : "") + whole + (fraction ? "," + fraction : "");
}
export function date(value: string, time = false) {
  return new Intl.DateTimeFormat("es", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(time ? { hour: "2-digit", minute: "2-digit", hour12: false } : {}),
  }).format(new Date(value));
}
export function describeError(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Ocurrió un error inesperado.";
}
