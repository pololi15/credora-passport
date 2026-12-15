import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

const executable =
  process.env.GITLEAKS_BIN ||
  (existsSync(".tools/gitleaks/gitleaks")
    ? ".tools/gitleaks/gitleaks"
    : "gitleaks");
function run(args, input) {
  const result = spawnSync(
    executable,
    [...args, "--redact=100", "--no-banner"],
    { input, stdio: [input ? "pipe" : "ignore", "inherit", "inherit"] },
  );
  if (result.error)
    throw new Error("Se necesita Gitleaks para revisar la publicación.");
  if (result.status !== 0) process.exit(result.status ?? 1);
}
run(["git", "."]);
const changes = spawnSync(
  "git",
  ["diff", "--cached", "--no-ext-diff", "--no-color", "--text"],
  { maxBuffer: 40_000_000 },
);
if (changes.status !== 0) throw new Error("No se pudo leer el índice Git.");
run(["stdin"], changes.stdout);
