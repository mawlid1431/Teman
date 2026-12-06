// TEMAN service worker: shows reminder push notifications (PRD F10).
// Snooze and Open both bring the user back to the app, which does the API call with their session.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "TEMAN", body: event.data ? event.data.text() : "" };
  }
  const actions = data.actions || {};
  event.waitUntil(
    self.registration.showNotification(data.title || "TEMAN", {
      body: data.body || "",
      icon: "/icon.png",
      badge: "/icon.png",
      tag: data.id || "teman",
      data: { id: data.id, url: data.url || "/" },
      actions: [
        { action: "snooze", title: actions.snooze || "Snooze" },
        { action: "open", title: actions.open || "Open" },
      ],
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const { id, url } = event.notification.data || {};
  const target = new URL(url || "/", self.location.origin);
  if (id) {
    target.searchParams.set("reminder", id);
    target.searchParams.set("do", event.action === "snooze" ? "snooze" : "open");
  }
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      for (const client of windows) {
        if (new URL(client.url).pathname === target.pathname && "focus" in client) {
          client.navigate(target.href);
          return client.focus();
        }
      }
      return self.clients.openWindow(target.href);
    }),
  );
});
