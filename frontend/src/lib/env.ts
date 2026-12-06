// Public runtime config, read once. Secret keys never live in the frontend.
// Paid Fish Voice Agent (per-minute). Default off = free Call path only.
const useFishAgent = process.env.NEXT_PUBLIC_CALL_USE_FISH_AGENT === "true";
const publicFishAgentIds = useFishAgent
  ? [process.env.NEXT_PUBLIC_FISH_AGENT_ID ?? "", ...(process.env.NEXT_PUBLIC_FISH_AGENT_IDS ?? "").split(",")]
      .map((id) => id.trim())
      .filter(Boolean)
  : [];

export const env = {
  apiUrl: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/v1",
  // Only used when NEXT_PUBLIC_CALL_USE_FISH_AGENT=true (paid). Otherwise Call uses free fallback.
  useFishAgent,
  fishAgentId: publicFishAgentIds[0] ?? "",
  fishAgentIds: [...new Set(publicFishAgentIds)],
} as const;
