import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createSite, validTarget } from "./http";

describe("same-origin HTTP boundary", () => {
  const origin = "https://passport.invalid";
  const dispatch = async (request: Request) =>
    request.url.endsWith("/api/health")
      ? Response.json({ status: "ok" })
      : new Response(null, { status: 404 });
  let directory: string;
  let site: ReturnType<typeof createSite>;
  beforeAll(() => {
    mkdirSync(".cache", { recursive: true });
    directory = mkdtempSync(".cache/site-test-");
    mkdirSync(join(directory, "web", "assets"), { recursive: true });
    writeFileSync(
      join(directory, "manifest.json"),
      JSON.stringify([
        { path: "/index.html", type: "text/html" },
        { path: "/assets/app-test.js", type: "text/javascript" },
      ]),
    );
    writeFileSync(
      join(directory, "web", "index.html"),
      '<html lang="es"></html>',
    );
    writeFileSync(
      join(directory, "web", "assets", "app-test.js"),
      "export default true",
    );
    site = createSite(origin, directory, dispatch);
  });
  afterAll(() => rmSync(directory, { recursive: true, force: true }));
  it("serves a known SPA deep link with security and privacy headers", async () => {
    const response = await site(new Request(origin + "/verify"), "local");
    expect(response.status).toEqual(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Content-Security-Policy")).toContain(
      "frame-ancestors 'none'",
    );
    expect(response.headers.get("Referrer-Policy")).toBe("no-referrer");
    expect(response.headers.has("Strict-Transport-Security")).toBe(true);
    expect(await response.text()).toContain('lang="es"');
  });
  it("caches the named asset and returns no body for HEAD", async () => {
    const response = await site(
      new Request(origin + "/assets/app-test.js", { method: "HEAD" }),
      "local",
    );
    expect(response.headers.get("Cache-Control")).toContain("immutable");
    expect(await response.text()).toBe("");
  });
  it("only opens assets in the build manifest", async () => {
    for (const path of [
      "/api/missing",
      "/missing",
      "/manifest.json",
      "/assets/missing.js",
    ]) {
      const response = await site(new Request(origin + path), "local");
      expect(response.status).toBe(404);
    }
    const post = await site(
      new Request(origin + "/verify", { method: "POST" }),
      "local",
    );
    expect(post.status).toBe(405);
  });
  it("rejects ambiguous raw targets before parsing a URL", () => {
    for (const path of [
      "/assets/../index.html",
      "/%2e%2e/",
      "//external.invalid/",
      "/bad\\path",
      "index.html",
    ])
      expect(validTarget(path)).toBe(false);
    expect(validTarget("/api/reports?cursor=example")).toBe(true);
  });
});
