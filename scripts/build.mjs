import { cp, mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { build } from "esbuild";

const publicDir = "apps/web/dist";
const out = "dist/lambda";
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".jpg": "image/jpeg",
};
const manifest = [];
async function copyPublic(relative = "") {
  for (const entry of await readdir(join(publicDir, relative), {
    withFileTypes: true,
  })) {
    const path = relative + "/" + entry.name;
    if (entry.isDirectory()) {
      await copyPublic(path);
      continue;
    }
    const type = types[extname(entry.name)];
    if (
      !entry.isFile() ||
      !type ||
      !/^\/[\w./-]+$/.test(path) ||
      (type.startsWith("text/html") && path !== "/index.html")
    ) {
      throw new Error("Unexpected file in public build");
    }
    await cp(join(publicDir, path), join(out, "web", path));
    manifest.push({ path, type });
  }
}
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await copyPublic();
if (!manifest.some((file) => file.path === "/index.html"))
  throw new Error("Run Vite build first");
await writeFile(join(out, "manifest.json"), JSON.stringify(manifest));
const options = {
  platform: "node",
  target: "node24",
  format: "cjs",
  bundle: true,
  minify: true,
  logLevel: "info",
  legalComments: "eof",
};
await build({
  ...options,
  entryPoints: ["infrastructure/lambda.ts"],
  outfile: join(out, "index.cjs"),
});
await build({
  ...options,
  entryPoints: ["infrastructure/local.ts"],
  outfile: "dist/local.cjs",
});
await writeFile("dist/local.mjs", "import './local.cjs'\n");
