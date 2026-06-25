// Start the Azure Functions host using the backend/.venv interpreter, without requiring
// the user to activate the venv. func reads VIRTUAL_ENV to pick the Python worker.
// Invoked by `npm run dev:api`.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import process from "node:process";

const root = resolve(import.meta.dirname, "..");
const backend = join(root, "backend");
const venv = join(backend, ".venv");
const isWin = process.platform === "win32";
const binDir = join(venv, isWin ? "Scripts" : "bin");
const venvPy = join(binDir, isWin ? "python.exe" : "python");

if (!existsSync(venvPy)) {
  console.error("\n[dev:api] backend/.venv not found — run `npm run setup` first.\n");
  process.exit(1);
}

const env = { ...process.env, VIRTUAL_ENV: venv };
// Windows uses the key "Path" (not "PATH"); update the existing key in place so we don't
// end up with two conflicting path variables. Prepend the venv bin dir.
const pathKey = Object.keys(env).find((k) => k.toLowerCase() === "path") ?? "PATH";
env[pathKey] = binDir + (isWin ? ";" : ":") + (env[pathKey] ?? "");
// Tell the Functions host exactly which Python to use (independent of PATH).
env.languageWorkers__python__defaultExecutablePath = venvPy;
// Fallbacks so `func start` works even before local.settings.json is created.
if (!env.FUNCTIONS_WORKER_RUNTIME) env.FUNCTIONS_WORKER_RUNTIME = "python";
if (!env.AzureWebJobsStorage) env.AzureWebJobsStorage = "UseDevelopmentStorage=true";
// Required by the FastAPI HTTP-streaming extension (SSE), else functions fail to index.
if (!env.PYTHON_ENABLE_INIT_INDEXING) env.PYTHON_ENABLE_INIT_INDEXING = "1";

// Resolve func by absolute path from node_modules/.bin so it can't depend on PATH.
const funcBin = join(root, "node_modules", ".bin", isWin ? "func.cmd" : "func");
const child = spawn(`"${funcBin}" start`, {
  cwd: backend,
  env,
  stdio: "inherit",
  shell: true,
});

child.on("exit", (code) => process.exit(code ?? 0));
