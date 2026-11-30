import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const nextBin = path.join(rootDir, "node_modules", "next", "dist", "bin", "next");

const [, , mode = "dev", portArg = "3030", distDirArg] = process.argv;

const resolvedDistDir =
  distDirArg ||
  process.env.NEXT_DIST_DIR ||
  (portArg === "3080" ? ".next-3080" : ".next");

const args = [nextBin, mode];
// Turbopack next/font/google (Cormorant Garamond) xatosini chiqaryapti.
// Webpack barqaror ishlaydi; Turbopack kerak bo'lsa NEXT_TURBOPACK=1 bering.
if (mode === "dev" && process.env.NEXT_TURBOPACK === "1") {
  args.push("--turbopack");
}
if (mode === "dev" || mode === "start") {
  args.push("-p", portArg);
}

const child = spawn(process.execPath, args, {
  cwd: rootDir,
  stdio: "inherit",
  env: {
    ...process.env,
    NEXT_DIST_DIR: resolvedDistDir,
  },
});

const forwardSignal = (signal) => {
  if (!child.killed) {
    child.kill(signal);
  }
};

process.on("SIGINT", () => forwardSignal("SIGINT"));
process.on("SIGTERM", () => forwardSignal("SIGTERM"));

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
