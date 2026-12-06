import type { CheckState, HealthReport } from "./health.service";

// Small server-rendered status page (BM / English). No scripts; refreshes itself every 15 s.
const LABELS: Record<keyof HealthReport["checks"], string> = {
  api: "API",
  database: "Pangkalan data / Database",
  ai: "AI (OpenRouter / Groq)",
  voice: "Suara / Voice (Fish Audio)",
  reminders: "Peringatan / Reminders",
};

const STATE_TEXT: Record<CheckState, string> = {
  up: "Berjalan / Running",
  down: "Rosak / Down",
  off: "Tidak disetkan / Not configured",
};

function uptime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m ${seconds % 60}s`;
}

export function renderStatusPage(report: HealthReport): string {
  const ok = report.status === "ok";
  const rows = (Object.keys(report.checks) as (keyof HealthReport["checks"])[])
    .map((key) => {
      const state = report.checks[key];
      return `<li class="${state}"><span>${LABELS[key]}</span><b>${STATE_TEXT[state]}</b></li>`;
    })
    .join("");

  return `<!doctype html>
<html lang="ms">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="refresh" content="15">
<title>TEMAN API — ${ok ? "Running" : "Degraded"}</title>
<style>
  :root { --up: #1f9d55; --down: #d64545; --off: #8a8f98; --ink: #1c2230; --bg: #f6f7f9; --card: #ffffff; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, sans-serif; background: var(--bg); color: var(--ink); display: grid; place-items: center; min-height: 100vh; padding: 24px; }
  main { background: var(--card); border-radius: 16px; padding: 28px; width: 100%; max-width: 520px; box-shadow: 0 2px 12px rgba(0,0,0,.06); }
  h1 { margin: 0 0 4px; font-size: 22px; display: flex; align-items: center; gap: 10px; }
  .dot { width: 14px; height: 14px; border-radius: 50%; background: var(--${ok ? "up" : "down"}); }
  p { margin: 0 0 20px; color: #5b6170; font-size: 14px; }
  ul { list-style: none; padding: 0; margin: 0; }
  li { display: flex; justify-content: space-between; gap: 12px; padding: 10px 0; border-top: 1px solid #eceef2; font-size: 15px; }
  li b { font-weight: 600; }
  li.up b { color: var(--up); } li.down b { color: var(--down); } li.off b { color: var(--off); }
  footer { margin-top: 18px; font-size: 12px; color: #8a8f98; }
  a { color: inherit; }
</style>
</head>
<body>
<main>
  <h1><span class="dot"></span>TEMAN API — ${ok ? "Berjalan / Running" : "Terganggu / Degraded"}</h1>
  <p>Dihidupkan / Started ${report.startedAt} · Masa aktif / Uptime ${uptime(report.uptimeSeconds)}${report.commit ? ` · ${report.commit}` : ""}</p>
  <ul>${rows}</ul>
  <footer>JSON: <a href="/v1/health">/v1/health</a> · Auto-refresh 15 s</footer>
</main>
</body>
</html>`;
}
