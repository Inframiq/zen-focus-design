// Zen Focus — Service Worker
// Handles focus-lock notifications even when the app tab is closed.

const APP_ICONS = {
  instagram: "📷", youtube: "▶️", twitter: "𝕏", tiktok: "🎵",
  reddit: "👾", facebook: "📘", snapchat: "👻", linkedin: "💼",
};

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

// ── Receive messages from the page ───────────────────────────────────────────
self.addEventListener("message", (event) => {
  const { type, apps, remaining, endsAt } = event.data || {};

  if (type === "LOCK_SWITCH_NOTIFY") {
    // User left the app while a lock was active
    const appNames = apps
      .map((a) => a.charAt(0).toUpperCase() + a.slice(1))
      .join(" & ");

    self.registration.showNotification("These apps are locked 🔒", {
      body: `${appNames} ${apps.length === 1 ? "is" : "are"} locked for ${remaining} more.\nTap to reflect with the monk and unlock mindfully.`,
      icon: "/favicon.ico",
      badge: "/favicon.ico",
      tag: "focus-lock",
      requireInteraction: true,
      data: { url: "/lock", endsAt },
      actions: [
        { action: "reflect", title: "Reflect & Unlock" },
        { action: "keep",    title: "Keep it locked" },
      ],
    });
  }

  if (type === "LOCK_REMINDER") {
    // Periodic reminder scheduled by the page
    const appNames = apps
      .map((a) => a.charAt(0).toUpperCase() + a.slice(1))
      .join(" & ");

    self.registration.showNotification("Focus Lock still active 🧘", {
      body: `${appNames} ${apps.length === 1 ? "is" : "are"} still locked. ${remaining} remaining — stay the course.`,
      icon: "/favicon.ico",
      badge: "/favicon.ico",
      tag: "focus-lock-reminder",
      data: { url: "/lock", endsAt },
      actions: [
        { action: "reflect", title: "Unlock early" },
        { action: "keep",    title: "Dismiss" },
      ],
    });
  }

  if (type === "LOCK_CLEARED") {
    // Lock expired or was unlocked — clear notifications
    self.registration.getNotifications({ tag: "focus-lock" })
      .then((ns) => ns.forEach((n) => n.close()));
    self.registration.getNotifications({ tag: "focus-lock-reminder" })
      .then((ns) => ns.forEach((n) => n.close()));

    self.registration.showNotification("Lock lifted ✦", {
      body: "Your focus lock has ended. The apps are available again.",
      icon: "/favicon.ico",
      tag: "focus-lock-done",
      requireInteraction: false,
    });
  }
});

// ── Notification click ────────────────────────────────────────────────────────
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  if (event.action === "keep") return;

  const targetUrl = (event.notification.data?.url) || "/lock";

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clients) => {
        // If the app is already open, focus it and tell it to navigate
        for (const client of clients) {
          if (new URL(client.url).origin === self.location.origin) {
            client.focus();
            client.postMessage({ type: "NAVIGATE_TO_LOCK" });
            return;
          }
        }
        // Otherwise open a new window
        return self.clients.openWindow(targetUrl);
      })
  );
});
