import { build } from "esbuild";
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
mkdirSync(".cache", { recursive: true });
await build({
  entryPoints: ["tests/integration/dynamo.local.ts"],
  bundle: true,
  format: "esm",
  platform: "node",
  packages: "bundle",
  external: ["@aws-sdk/*"],
  outfile: ".cache/dynamo-test.mjs",
});
const result = spawnSync(process.execPath, [".cache/dynamo-test.mjs"], {
  stdio: "inherit",
});
process.exitCode = result.status ?? 1;
