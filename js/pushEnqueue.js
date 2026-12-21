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

export async function afterSignupPush(db, authUid, event, displayName, status) {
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
}