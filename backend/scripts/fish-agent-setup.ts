// Creates (or updates) TEMAN's live call agent on Fish Audio, then publishes it.
//   bun run fish:agent
// Needs FISH_AUDIO_API_KEY in .env. Writes FISH_AGENT_ID to .env the first time. Safe to re-run:
// tools are matched by name and updated, the agent's draft is replaced and published again.
import { readFileSync, writeFileSync } from "node:fs";
import { CALL_AGENT_NAME, FISH_API, callAgentConfig, callToolPayloads } from "../src/modules/agent/fish-agent";

const ENV_FILE = ".env";
const apiKey = process.env.FISH_AUDIO_API_KEY ?? "";
if (!apiKey) {
  console.error("FISH_AUDIO_API_KEY is missing in backend/.env (fish.audio → API keys).");
  process.exit(1);
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`${FISH_API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${path} → ${response.status}: ${text.slice(0, 500)}`);
  return (text ? JSON.parse(text) : {}) as T;
}

type ToolEntity = { tool_id: string; name: string };
type ListResult<T> = { items?: T[]; data?: T[] } | T[];
const itemsOf = <T>(result: ListResult<T>): T[] => (Array.isArray(result) ? result : (result.items ?? result.data ?? []));

// 1. Client tools: update the ones that exist (by name), create the rest.
const existing = itemsOf(await call<ListResult<ToolEntity>>("GET", "/v1/agent/tools").catch(() => []));
const toolIds: string[] = [];
for (const payload of callToolPayloads()) {
  const found = existing.find((tool) => tool.name === payload.name);
  if (found) {
    await call("PATCH", `/v1/agent/tools/${found.tool_id}`, payload);
    toolIds.push(found.tool_id);
    console.log(`tool updated: ${payload.name}`);
  } else {
    const created = await call<ToolEntity>("POST", "/v1/agent/tools", payload);
    toolIds.push(created.tool_id);
    console.log(`tool created: ${payload.name}`);
  }
}

// 2. The agent: update the draft if FISH_AGENT_ID is set, otherwise create it.
const config = callAgentConfig(toolIds, process.env.FISH_AUDIO_VOICE ?? "aina");
let agentId = process.env.FISH_AGENT_ID ?? "";
if (agentId) {
  await call("PATCH", `/v1/agent/agents/${agentId}/config`, config);
  console.log(`agent updated: ${agentId}`);
} else {
  const created = await call<{ agent_id: string }>("POST", "/v1/agent/agents", {
    name: CALL_AGENT_NAME,
    description: "TEMAN: a warm BM/English companion that saves tasks and reminders to the user's calendar.",
    config,
  });
  agentId = created.agent_id;
  console.log(`agent created: ${agentId}`);
  const env = readFileSync(ENV_FILE, "utf8");
  const line = `FISH_AGENT_ID=${agentId}`;
  writeFileSync(ENV_FILE, /^FISH_AGENT_ID=.*$/m.test(env) ? env.replace(/^FISH_AGENT_ID=.*$/m, line) : `${env.trimEnd()}\n${line}\n`);
  console.log("FISH_AGENT_ID written to .env");
}

// 3. Publish, so sessions can start.
const published = await call<{ version_number?: number; is_live?: boolean }>("POST", `/v1/agent/agents/${agentId}/publish`, {
  version_title: `TEMAN ${new Date().toISOString().slice(0, 16)}`,
});
console.log(`published: version ${published.version_number ?? "?"}, live: ${published.is_live ?? "?"}`);
console.log("Restart the backend so it picks up FISH_AGENT_ID.");
