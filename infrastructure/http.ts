import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const securityHeaders = {
  "Content-Security-Policy":
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'none'",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
  "Cache-Control": "no-store",
};

export function secure(response: Response, https: boolean) {
  for (const [name, value] of Object.entries(securityHeaders)) {
    if (!response.headers.has(name)) response.headers.set(name, value);
  }
  if (https)
    response.headers.set("Strict-Transport-Security", "max-age=31536000");
  return response;
}

export function reject(status: number) {
  return Response.json(
    {
      error: {
        code: `HTTP_${status}`,
        message: "Solicitud no disponible.",
        requestId: crypto.randomUUID(),
      },
    },
    { status },
  );
}

interface Asset {
  path: string;
  type: string;
}

export function createSite(
  origin: string,
  directory: string,
  api: (request: Request, sourceIp?: string) => Promise<Response>,
) {
  const manifest: Asset[] = JSON.parse(
    readFileSync(resolve(directory, "manifest.json"), "utf8"),
  );
  const files = new Map(manifest.map((entry) => [entry.path, entry]));
  const html = files.get("/index.html");
  if (!html) throw new Error("Missing frontend entry point");
  async function dispatch(request: Request, ip: string) {
    const { pathname } = new URL(request.url);
    if (pathname === "/api" || pathname.startsWith("/api/"))
      return api(request, ip);
    if (!["HEAD", "GET"].includes(request.method)) return reject(405);
    const spaRoute =
      /^\/(?:dashboard|reports(?:\/[a-zA-Z0-9_-]{1,128})?|verify)?\/?$/.test(
        pathname,
      );
    const file = spaRoute ? html : files.get(pathname);
    if (!file) return reject(404);
    const body =
      request.method === "HEAD"
        ? null
        : readFileSync(resolve(directory, "web", "." + file.path));
    return new Response(body, {
      headers: {
        "Content-Type": file.type,
        "Cache-Control": file.path.startsWith("/assets/")
          ? "public, max-age=31536000, immutable"
          : "no-store",
      },
    });
  }
  return async (request: Request, ip: string) => {
    try {
      return secure(await dispatch(request, ip), origin.startsWith("https:"));
    } catch {
      return secure(reject(503), origin.startsWith("https:"));
    }
  };
}

// Validate the raw path before URL parsing can normalize dot segments.
export function validTarget(path: string) {
  const pathOnly = path.split("?")[0] ?? "";
  return (
    pathOnly.startsWith("/") &&
    !pathOnly.includes("//") &&
    !/[\\%#]/.test(pathOnly) &&
    !Array.from(pathOnly).some((char) => char.charCodeAt(0) < 32) &&
    !pathOnly.split("/").some((part) => part === "." || part === "..")
  );
}
