// Device mode (no sign-in): each browser gets its own random id, so every person's tasks,
// reminders and profile are kept apart on the server. The id never leaves this browser except
// in the X-Teman-Device header to the TEMAN API.
const DEVICE_KEY = "teman-device-id";

export function getDeviceId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    // Storage blocked (private mode in some browsers): no stable id, requests will be refused.
    return null;
  }
}

// Terms acceptance, per browser. Bump TERMS_VERSION when the terms change, so people agree again.
export const TERMS_VERSION = 1;
const TERMS_KEY = "teman-terms";

export function hasAcceptedTerms(): boolean {
  try {
    const value = JSON.parse(localStorage.getItem(TERMS_KEY) ?? "null") as { version?: number } | null;
    return value?.version === TERMS_VERSION;
  } catch {
    return false;
  }
}

export function acceptTerms(): void {
  try {
    localStorage.setItem(TERMS_KEY, JSON.stringify({ version: TERMS_VERSION, acceptedAt: new Date().toISOString() }));
  } catch {
    // Storage blocked: the terms show again next visit, which is the safe side.
  }
}
