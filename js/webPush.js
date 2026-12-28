/** Avisos web (FCM). En iPhone solo funciona abierta desde el icono de inicio. */
import { getMessaging, getToken, isSupported, onMessage } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-messaging.js";
import { doc, setDoc } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

export function isIos() {
  const ua = navigator.userAgent || "";
  return /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

export function isStandalone() {
  return window.navigator.standalone === true
    || window.matchMedia("(display-mode: standalone)").matches;
}

export function vapidKey() {
  const cfg = window.FIXTUREGO_FIREBASE || {};
  return String(cfg.vapidKey || "").trim();
}

export async function pushState() {
  if (!vapidKey()) return "missing-key";
  if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
    return "unsupported";
  }
  try {
    if (!(await isSupported())) return "unsupported";
  } catch (_) {
    return "unsupported";
  }
  if (isIos() && !isStandalone()) return "ios-home";
  if (Notification.permission === "denied") return "denied";
  if (Notification.permission === "granted") return "granted";
  return "prompt";
}

export function pushStateText(state) {
  if (state === "ios-home") {
    return "En iPhone, añade FixtureGo a la pantalla de inicio y ábrelo desde ese icono. Después toca Activar avisos.";
  }
  if (state === "denied") {
    return "";
  }
  if (state === "granted") {
    return "Este navegador ya puede recibir avisos de tus eventos y ligas.";
  }
  if (state === "unsupported") {
    return "Este navegador no puede recibir avisos. En iPhone hace falta iOS 16.4 o superior y abrir FixtureGo desde la pantalla de inicio.";
  }
  if (state === "missing-key") {
    return "Los avisos de la web todavía no están terminados de configurar.";
  }
    return "Toca Activar avisos para recibirlos en este navegador.";
}

async function saveToken(db, uid, token) {
  const docId = token.slice(-40) || String(token.length);
  await setDoc(
    doc(db, "user_profiles", uid, "devices", docId),
    {
      token,
      platform: isIos() ? "ios-web" : "web",
      updatedAtEpochMs: Date.now(),
    },
    { merge: true },
  );
}

async function showGrouped(registration, payload) {
  if (typeof window.fixtureGoShowGroupedPush !== "function") {
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "/js/pushGroup.js?v=1";
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }
  if (typeof window.fixtureGoShowGroupedPush === "function") {
    await window.fixtureGoShowGroupedPush(registration, payload);
  }
}

export async function enableWebPush(app, db, uid) {
  const state = await pushState();
  if (state === "ios-home" || state === "denied" || state === "unsupported" || state === "missing-key") {
    const err = new Error(pushStateText(state));
    err.code = state;
    throw err;
  }
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    const err = new Error(pushStateText(permission === "denied" ? "denied" : "prompt"));
    err.code = permission;
    throw err;
  }
  const registration = await navigator.serviceWorker.register("/firebase-messaging-sw.js");
  await navigator.serviceWorker.ready;
  const messaging = getMessaging(app);
  const token = await getToken(messaging, {
    vapidKey: vapidKey(),
    serviceWorkerRegistration: registration,
  });
  if (!token) throw new Error("No se pudo registrar este navegador para avisos.");
  await saveToken(db, uid, token);
  try {
    onMessage(messaging, (payload) => {
      const body = (payload.notification && payload.notification.body) || (payload.data && payload.data.body) || "";
      if (!body || Notification.permission !== "granted") return;
      showGrouped(registration, payload);
    });
  } catch (_) {}
  return token;
}

export async function syncWebPushIfAllowed(app, db, uid) {
  if (!app || !db || !uid) return false;
  if ((await pushState()) !== "granted") return false;
  try {
    await enableWebPush(app, db, uid);
    return true;
  } catch (e) {
    console.warn("syncWebPush", e);
    return false;
  }
}
