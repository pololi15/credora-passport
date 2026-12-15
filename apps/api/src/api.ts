import { z } from "zod";
import {
  body,
  empty,
  HttpError,
  id,
  invalid,
  json,
  limit,
  limited,
  notFound,
  seconds,
  validate,
} from "./http.js";
import { Reports, type ActivityLoader } from "./reports.js";
import { Sessions } from "./session.js";
import { Conflict, Limited, type Store } from "./store.js";

interface Options {
  store: Store;
  origin: string;
  loadActivity: ActivityLoader;
  now?: () => Date;
}
const resource =
  /^\/api\/(activity|reports)\/([0-9a-f-]{36})(?:\/(shares)(?:\/([0-9a-f-]{36}))?)?$/;
const upstreamError = z.object({
  status: z.union([z.literal(502), z.literal(503)]),
});

export function createApi({
  store,
  origin,
  loadActivity,
  now = () => new Date(),
}: Options) {
  const sessions = new Sessions(store, origin);
  const reports = new Reports(store, loadActivity);
  async function handle(req: Request, sourceIp: string) {
    const time = seconds(now());
    const url = new URL(req.url);
    const path = url.pathname;
    const method = req.method;
    const endpoint = method + " " + path;
    if (
      url.origin !== origin ||
      (method !== "GET" && req.headers.get("origin") !== origin)
    ) {
      throw new HttpError(
        403,
        "origin_denied",
        "El origen de la solicitud no está autorizado.",
      );
    }
    if (
      url.search &&
      (endpoint !== "GET /api/reports" ||
        [...url.searchParams.keys()].some((field) => field !== "cursor") ||
        url.searchParams.getAll("cursor").length > 1)
    )
      throw invalid();
    if (endpoint === "GET /api/health")
      return json({ status: "ok", version: "1", modes: ["demo", "real"] });
    if (
      !["POST", "GET", "DELETE"].includes(method) ||
      !path.startsWith("/api/")
    )
      throw notFound();
    const input = method === "GET" ? undefined : await body(req);
    if (
      endpoint === "POST /api/demo/session" ||
      endpoint === "POST /api/auth/challenge" ||
      endpoint === "POST /api/auth/verify" ||
      endpoint === "POST /api/share/resolve"
    ) {
      await limit(store, "public:" + sourceIp, 60, 60, time);
      if (path === "/api/demo/session") {
        validate(empty, input);
        return sessions.start(
          req,
          { mode: "demo", ownerKey: "DEMO#" + id() },
          time,
        );
      }
      if (path === "/api/auth/challenge")
        return sessions.challenge(input, time);
      if (path === "/api/auth/verify") return sessions.verify(req, input, time);
      return reports.resolve(input, time);
    }
    const match = resource.exec(path);
    const known = [
      "GET /api/session",
      "POST /api/logout",
      "POST /api/activity/sync",
      "GET /api/reports",
      "POST /api/reports",
    ];
    if (!match && !known.includes(endpoint)) throw notFound();
    const { entry, session } = await sessions.require(req, time);
    if (endpoint === "GET /api/session")
      return json(sessions.public(session, entry.ttl));
    if (endpoint === "POST /api/logout") {
      validate(empty, input);
      return sessions.end(entry, time);
    }
    if (endpoint === "POST /api/activity/sync")
      return reports.sync(session, time, input);
    if (endpoint === "POST /api/reports")
      return reports.create(session, input, time);
    if (endpoint === "GET /api/reports")
      return reports.list(session, time, url.searchParams.get("cursor"));
    if (!match) throw notFound();
    const [, entity, reportId, shares, shareId] = match;
    if (
      !reportId ||
      !z.uuid().safeParse(reportId).success ||
      (shareId && !z.uuid().safeParse(shareId).success)
    )
      throw notFound();
    if (entity === "activity") {
      if (method !== "GET" || shares) throw notFound();
      return json(await reports.snapshot(session, reportId, time));
    }
    if (method === "DELETE") validate(empty, input);
    if (!shares && method === "GET")
      return json((await reports.own(session, reportId, time)).report);
    if (!shares && method === "DELETE")
      return reports.remove(session, reportId, time);
    if (shares && !shareId && method === "GET")
      return reports.shares(session, reportId, time);
    if (shares && !shareId && method === "POST")
      return reports.share(session, reportId, input, time);
    if (shares && shareId && method === "DELETE")
      return reports.revoke(session, reportId, shareId, time);
    throw notFound();
  }
  return async (req: Request, sourceIp = "local") => {
    try {
      return await handle(req, sourceIp);
    } catch (reason) {
      let err: HttpError;
      if (reason instanceof HttpError) err = reason;
      else if (reason instanceof Conflict)
        err = new HttpError(
          409,
          "conflict",
          "Otra solicitud modificó este recurso.",
        );
      else if (reason instanceof Limited) err = limited();
      else if (upstreamError.safeParse(reason).data?.status === 502)
        err = new HttpError(
          502,
          "provider_error",
          "El proveedor de actividad no respondió correctamente.",
        );
      else
        err = new HttpError(
          503,
          "unavailable",
          "El servicio solicitado no está disponible en este momento.",
        );
      const requestId = id();
      return json(
        { error: { code: err.code, message: err.message, requestId } },
        err.status,
        undefined,
        requestId,
      );
    }
  };
}
