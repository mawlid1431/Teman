// Is the TEMAN API up? Usage:
//   bun run check                                   -> http://localhost:4000
//   bun run check https://teman-api.vercel.app      -> deployed API
//   bun run check https://teman-api.vercel.app --watch   -> re-check every 30 s, log changes
// Exit code: 0 running, 1 degraded, 2 down/crashed (only in one-shot mode).

type Report = { status: "ok" | "degraded"; uptimeSeconds: number; checks: Record<string, string> };

const args = process.argv.slice(2);
const watch = args.includes("--watch");
const base = (args.find((arg) => !arg.startsWith("--")) ?? process.env.API_URL ?? "http://localhost:4000")
  .replace(/\/+$/, "")
  .replace(/\/v1$/, "");

const RESET = "\x1b[0m";
const color = { green: "\x1b[32m", yellow: "\x1b[33m", red: "\x1b[31m" };

async function checkOnce(): Promise<0 | 1 | 2> {
  const time = new Date().toLocaleTimeString();
  try {
    const res = await fetch(`${base}/v1/health`, { signal: AbortSignal.timeout(10_000) });
    const body = (await res.json().catch(() => null)) as Report | null;
    if (!body?.checks) {
      console.log(`${color.red}✖ ${time}  DOWN — ${base} answered HTTP ${res.status} without a health report${RESET}`);
      return 2;
    }
    const checks = Object.entries(body.checks)
      .map(([name, state]) => `${name}=${state}`)
      .join("  ");
    if (body.status === "ok") {
      console.log(`${color.green}✔ ${time}  RUNNING — ${base}  (uptime ${body.uptimeSeconds}s)${RESET}\n   ${checks}`);
      return 0;
    }
    console.log(`${color.yellow}▲ ${time}  DEGRADED — ${base}  (HTTP ${res.status})${RESET}\n   ${checks}`);
    return 1;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.log(`${color.red}✖ ${time}  DOWN / CRASHED — cannot reach ${base} (${reason})${RESET}`);
    return 2;
  }
}

if (!watch) {
  process.exit(await checkOnce());
}

console.log(`Watching ${base} every 30 s (Ctrl+C to stop)…`);
let last = -1;
for (;;) {
  const code = await checkOnce();
  if (last !== -1 && code !== last) console.log(code === 0 ? "   ↑ recovered" : "   ↓ status changed");
  last = code;
  await new Promise((resolve) => setTimeout(resolve, 30_000));
}
