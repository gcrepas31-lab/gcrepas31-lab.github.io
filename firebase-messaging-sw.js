/* global importScripts, firebase */
importScripts("https://www.gstatic.com/firebasejs/11.0.2/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/11.0.2/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyDmfzSZVb1_B4e6YsFfBL1DfjqFBLB0isQ",
  authDomain: "fixturego.firebaseapp.com",
  projectId: "fixturego",
  storageBucket: "fixturego.firebasestorage.app",
  messagingSenderId: "521928350799",
  appId: "1:521928350799:web:81696ed88a708a4d8d5e3a",
});

firebase.messaging();

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const eventId = data.eventId || (data.FCM_MSG && data.FCM_MSG.data && data.FCM_MSG.data.eventId) || "";
  const serieId = data.serieId || (data.FCM_MSG && data.FCM_MSG.data && data.FCM_MSG.data.serieId) || "";
  const url = eventId
    ? "/e/?id=" + encodeURIComponent(eventId)
    : serieId
      ? "/l/?id=" + encodeURIComponent(serieId)
      : "/eventos/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      for (const client of windows) {
        if (client.url && "focus" in client) {
          client.navigate(url);
          return client.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
      return undefined;
    }),
  );
});
