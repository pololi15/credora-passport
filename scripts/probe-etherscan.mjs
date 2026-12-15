import { build } from "esbuild";
import { mkdir } from "node:fs/promises";
await mkdir(".cache", { recursive: true });
await build({
  entryPoints: ["scripts/probe-etherscan.ts"],
  outfile: ".cache/probe-etherscan.mjs",
  bundle: true,
  platform: "node",
  target: "node24",
  format: "esm",
});
await import("../.cache/probe-etherscan.mjs");
