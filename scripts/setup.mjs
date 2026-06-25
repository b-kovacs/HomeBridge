// Create an isolated Python virtualenv at backend/.venv and install backend deps into it.
// Cross-platform; invoked by `npm run setup`.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import process from "node:process";

const root = resolve(import.meta.dirname, "..");
const backend = join(root, "backend");
const venv = join(backend, ".venv");
const isWin = process.platform === "win32";
const venvPy = join(venv, isWin ? "Scripts/python.exe" : "bin/python");
const sysPy = isWin ? "python" : "python3";

function run(cmd, args) {
  console.log(">", cmd, args.join(" "));
  const r = spawnSync(cmd, args, { stdio: "inherit" });
  if (r.error) {
    console.error(`\nFailed to run ${cmd}: ${r.error.message}`);
    process.exit(1);
  }
  if (r.status !== 0) process.exit(r.status ?? 1);
}

if (!existsSync(venvPy)) {
  console.log("Creating virtualenv at backend/.venv ...");
  run(sysPy, ["-m", "venv", venv]);
}

run(venvPy, ["-m", "pip", "install", "--upgrade", "pip"]);
run(venvPy, ["-m", "pip", "install", "-r", join(backend, "requirements.txt")]);

// Ensure a local.settings.json exists so `func start` knows the worker runtime.
const settings = join(backend, "local.settings.json");
const settingsExample = join(backend, "local.settings.json.example");
if (!existsSync(settings) && existsSync(settingsExample)) {
  copyFileSync(settingsExample, settings);
  console.log("Created backend/local.settings.json from the example.");
}

// Ensure frontend/config.js exists (empty = same-origin /api locally; deploy overwrites it).
const cfg = join(root, "frontend", "config.js");
const cfgExample = join(root, "frontend", "config.example.js");
if (!existsSync(cfg) && existsSync(cfgExample)) {
  copyFileSync(cfgExample, cfg);
  console.log("Created frontend/config.js from the example.");
}

console.log("\n✓ Backend dependencies installed into backend/.venv");
console.log("  `npm run dev` will use this interpreter automatically.");
