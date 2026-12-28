/* global importScripts, firebase */
function pushTarget(notification) {
  const data = (notification && notification.data) || {};
  const fcm = data.FCM_MSG || data;
  const payload = (fcm && fcm.data) || data;
  const link = (fcm && fcm.fcmOptions && fcm.fcmOptions.link)
    || (data.fcmOptions && data.fcmOptions.link)
    || "";
  if (link) {
    try {
      const parsed = new URL(link, self.location.origin);
      return parsed.pathname + parsed.search;
    } catch (_) {}
  }
  const eventId = payload.eventId || data.eventId || "";
  const serieId = payload.serieId || data.serieId || "";
  if (eventId) return "/e/?id=" + encodeURIComponent(eventId);
  if (serieId) return "/l/?id=" + encodeURIComponent(serieId);
  return "/eventos/";
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = pushTarget(event.notification);
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (windows) => {
      for (const client of windows) {
        if (!client || !("focus" in client)) continue;
        if ("navigate" in client) {
          try {
            const navigated = await client.navigate(url);
            if (navigated && "focus" in navigated) return navigated.focus();
          } catch (_) {}
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
      return undefined;
    }),
  );
});

importScripts("https://www.gstatic.com/firebasejs/11.0.2/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/11.0.2/firebase-messaging-compat.js");
importScripts("/js/pushGroup.js?v=1");

firebase.initializeApp({
  apiKey: "AIzaSyDmfzSZVb1_B4e6YsFfBL1DfjqFBLB0isQ",
  authDomain: "fixturego.firebaseapp.com",
  projectId: "fixturego",
  storageBucket: "fixturego.firebasestorage.app",
  messagingSenderId: "521928350799",
  appId: "1:521928350799:web:81696ed88a708a4d8d5e3a",
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  // Con payload de notificación el navegador ya la muestra. Los avisos nuevos llegan solo con datos.
  if (payload && payload.notification) return undefined;
  if (typeof self.fixtureGoShowGroupedPush !== "function") return undefined;
  return self.fixtureGoShowGroupedPush(self.registration, payload);
});
