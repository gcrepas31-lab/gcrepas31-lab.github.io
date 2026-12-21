/** Preferencias globales de avisos (espejo de PushContracts / NotificationPreferences). */
export const FIELD_NOTIFICATION_PREFS = "notificationPrefs";

export const PREF_KEYS = [
  "league_new_matchday",
  "signup_confirmed",
  "promoted_from_waitlist",
  "event_change_cancel",
  "event_reminder_24h",
  "event_result_published",
  "league_table_published",
  "organizer_activity",
  "event_activity",
];

export const PREF_LABELS = {
  league_new_matchday: "Nueva jornada de mi liga",
  signup_confirmed: "Plaza confirmada al apuntarme",
  promoted_from_waitlist: "Paso de reserva a plaza",
  event_change_cancel: "Cambio de fecha/lugar o cancelación",
  event_reminder_24h: "Recordatorio (mañana jugás)",
  event_result_published: "Resultado publicado",
  league_table_published: "Tabla de liga actualizada",
  organizer_activity: "Avisos de organizador (altas/bajas/cupo)",
  event_activity: "Movimientos en mis eventos",
};

export function defaultPrefs() {
  return Object.fromEntries(PREF_KEYS.map((k) => [k, true]));
}

export async function loadNotificationPrefs(db, uid, { getDoc, doc }) {
  const base = defaultPrefs();
  if (!db || !uid) return base;
  try {
    const snap = await getDoc(doc(db, "user_profiles", uid));
    const remote = snap.exists() ? snap.data()[FIELD_NOTIFICATION_PREFS] : null;
    if (remote && typeof remote === "object") {
      for (const k of PREF_KEYS) {
        if (typeof remote[k] === "boolean") base[k] = remote[k];
      }
    }
  } catch (e) {
    console.warn("loadNotificationPrefs", e);
  }
  return base;
}

export async function saveNotificationPrefs(db, uid, prefs, { setDoc, doc }) {
  if (!db || !uid) throw new Error("Sin sesión");
  const merged = defaultPrefs();
  for (const k of PREF_KEYS) {
    if (typeof prefs[k] === "boolean") merged[k] = prefs[k];
  }
  await setDoc(
    doc(db, "user_profiles", uid),
    {
      [FIELD_NOTIFICATION_PREFS]: merged,
      updatedAtEpochMs: Date.now(),
    },
    { merge: true },
  );
  return merged;
}