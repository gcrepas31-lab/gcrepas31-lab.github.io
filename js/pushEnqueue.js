/** Encola push_jobs (misma forma que la app Android). */
import { collection, addDoc } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

export async function enqueuePush(db, authUid, payload) {
  if (!db || !authUid) return;
  await addDoc(collection(db, "push_jobs"), {
    ...payload,
    audience: payload.audience || "target",
    status: "pending",
    createdAtEpochMs: Date.now(),
    createdByUid: authUid,
  });
}

function ownerUidOrEmpty(event) {
  return (event && event.ownerUid) || "";
}

export async function notifyEventActivity(db, authUid, event, body, excludeUids) {
  if (!db || !authUid || !event || !event.id) return;
  await enqueuePush(db, authUid, {
    type: "event_activity",
    title: event.title || "Evento",
    body,
    eventId: event.id,
    serieId: event.serieId || "",
    audience: "event_signups",
    excludeUids: (excludeUids || []).filter(Boolean),
  });
}

export async function afterSignupPush(db, authUid, event, displayName, status, filledNow) {
  if (!db || !authUid || !event) return;
  const title = event.title || "Evento";
  const eventId = event.id;
  if (status === "confirmed") {
    await enqueuePush(db, authUid, {
      type: "signup_confirmed",
      title: "¡Anotado!",
      body: `Quedaste confirmado en “${title}”.`,
      targetUid: authUid,
      eventId,
      serieId: event.serieId || "",
      audience: "target",
    });
  }
  await notifyEventActivity(
    db,
    authUid,
    event,
    status === "waitlist"
      ? `${displayName} quedó en reserva en “${title}”.`
      : `${displayName} se anotó en “${title}”.`,
    [authUid, ownerUidOrEmpty(event)],
  );
  const owner = event.ownerUid || "";
  if (owner && owner !== authUid) {
    await enqueuePush(db, authUid, {
      type: "organizer_activity",
      title: "Nueva inscripción",
      body: `${displayName} se anotó en “${title}”.`,
      targetUid: owner,
      eventId,
      audience: "target",
    });
  }
  if (filledNow) {
    const fullBody = `“${title}” alcanzó el cupo de plazas.`;
    await notifyEventActivity(db, authUid, event, fullBody, [authUid, ownerUidOrEmpty(event)]);
    if (owner && owner !== authUid) {
      await enqueuePush(db, authUid, {
        type: "organizer_activity",
        title: "Cupo completo",
        body: fullBody,
        targetUid: owner,
        eventId,
        audience: "target",
      });
    }
  }
}

export async function notifyOrganizerLeave(db, authUid, event, displayName) {
  const owner = ownerUidOrEmpty(event);
  if (!db || !authUid || !event || !event.id || !owner || owner === authUid) return;
  const title = event.title || "Evento";
  await enqueuePush(db, authUid, {
    type: "organizer_activity",
    title: "Baja",
    body: `${displayName} se dio de baja de “${title}”.`,
    targetUid: owner,
    eventId: event.id,
    audience: "target",
  });
}