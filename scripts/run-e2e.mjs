import { spawn, spawnSync } from "node:child_process";

const PORT = "3015";
const HEALTH_URL = `http://localhost:${PORT}/api/health`;

function killTree(pid) {
  if (!pid) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(pid), "/t", "/f"], {
      stdio: "ignore",
    });
  } else {
    try {
      process.kill(-pid, "SIGTERM");
    } catch {
      try {
        process.kill(pid, "SIGTERM");
      } catch {
        // already exited
      }
    }
  }
}

async function waitForHealth(timeoutMs = 60_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(HEALTH_URL);
      if (res.ok) return true;
    } catch {
      // keep polling
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "dev", "--port", PORT],
  {
    stdio: ["ignore", "pipe", "pipe"],
    detached: process.platform !== "win32",
    env: { ...process.env },
  }
);

let exitCode = 1;
try {
  const ready = await waitForHealth();
  if (!ready) {
    console.error("Next.js dev server did not become ready in time.");
    process.exit(1);
  }

  const pw = spawnSync(
    process.execPath,
    ["node_modules/@playwright/test/cli.js", "test"],
    {
      stdio: "inherit",
      env: { ...process.env },
    }
  );
  exitCode = pw.status ?? 1;
} finally {
  killTree(server.pid);
}

process.exit(exitCode);
