import assert from "node:assert/strict";

export async function smokeFlow(call) {
  let cookie;
  let checks = 0;
  async function request(label, path, options = {}) {
    const result = await call(path, {
      ...options,
      cookie: options.anonymous ? undefined : cookie,
    });
    assert(
      options.status
        ? result.status === options.status
        : result.status >= 200 && result.status < 300,
      label + " HTTP " + result.status,
    );
    if (result.cookie) cookie = result.cookie.split(";")[0];
    checks++;
    return result;
  }
  const landing = await request("landing", "/");
  assert(
    landing.headers.get("content-type")?.includes("text/html"),
    "HTML de entrada",
  );
  assert(
    landing.headers
      .get("content-security-policy")
      ?.includes("frame-ancestors 'none'"),
    "CSP del documento",
  );
  const assetPath = /src="(\/assets\/[\w.-]+\.js)"/.exec(landing.body)?.[1];
  assert(assetPath, "Referencia al bundle del frontend");
  const asset = await request("frontend asset", assetPath);
  assert(
    asset.headers.get("content-type")?.includes("javascript") &&
      asset.body.length > 0,
    "Asset JavaScript",
  );
  const health = await request("health", "/api/health");
  assert(JSON.parse(health.body).status === "ok");
  const session = await request("demo", "/api/demo/session", {
    method: "POST",
    body: {},
  });
  assert(
    JSON.parse(session.body).mode === "demo" &&
      session.cookie?.includes("HttpOnly"),
    "Sesión sintética",
  );
  if (call.secure)
    assert(
      session.cookie.includes("Secure") &&
        session.cookie.startsWith("__Host-credora="),
      "Cookie HTTPS",
    );
  const activity = JSON.parse(
    (await request("sync", "/api/activity/sync", { method: "POST", body: {} }))
      .body,
  );
  assert(
    activity.coverage?.provider === "synthetic" &&
      activity.metrics.eventCount > 0,
    "Actividad sintética calculada",
  );
  const reread = JSON.parse(
    (await request("read snapshot", "/api/activity/" + activity.snapshotId))
      .body,
  );
  assert(
    reread.metrics.netAtomic === activity.metrics.netAtomic,
    "Persistencia de actividad",
  );
  const report = JSON.parse(
    (
      await request("create report", "/api/reports", {
        method: "POST",
        body: { snapshotId: activity.snapshotId },
      })
    ).body,
  );
  const path = "/api/reports/" + report.reportId;
  const persisted = JSON.parse((await request("read report", path)).body);
  assert(
    persisted.digest === report.digest && /^[a-f0-9]{64}$/.test(report.digest),
    "Persistencia del digest",
  );
  const share = JSON.parse(
    (
      await request("share", path + "/shares", {
        method: "POST",
        body: { consent: true, ttlHours: 1 },
      })
    ).body,
  );
  const resolve = {
    method: "POST",
    body: { token: share.token },
    anonymous: true,
  };
  const shared = JSON.parse(
    (await request("public resolution", "/api/share/resolve", resolve)).body,
  );
  assert(
    shared.integrityStatus === "valid" && shared.digest === report.digest,
    "Integridad del reporte público",
  );
  await request("revoke", path + "/shares/" + share.shareId, {
    method: "DELETE",
  });
  await request("deny revoked", "/api/share/resolve", {
    ...resolve,
    status: 404,
  });
  await request("delete", path, { method: "DELETE" });
  await request("deny deleted", path, { status: 404 });
  await request("logout", "/api/logout", { method: "POST", body: {} });
  return checks;
}
