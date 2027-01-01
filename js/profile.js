/** Perfil visible en web FixtureGo: nick por email + sync Firestore. */
const KEY_PREFIX = "fg_display_name_v1:";
const LEGACY_KEY = "fg_display_name_v1";
const THEME_KEY = "fg_theme_v1";

function emailKey(email) {
  return KEY_PREFIX + String(email || "").trim().toLowerCase();
}

/** Nick local de ESA cuenta (nunca el de otra). */
export function getStoredName(email) {
  try {
    if (email) {
      return (localStorage.getItem(emailKey(email)) || "").trim();
    }
    return (localStorage.getItem(LEGACY_KEY) || "").trim();
  } catch (_) {
    return "";
  }
}

export function setStoredName(name, email) {
  const n = String(name || "").trim().slice(0, 79);
  try {
    if (email) {
      const key = emailKey(email);
      if (n) localStorage.setItem(key, n);
      else localStorage.removeItem(key);
      // Evitar que el legacy “pegue” el nick entre cuentas
      localStorage.removeItem(LEGACY_KEY);
    } else if (n) {
      localStorage.setItem(LEGACY_KEY, n);
    } else {
      localStorage.removeItem(LEGACY_KEY);
    }
  } catch (_) {}
  return n;
}

export function niceName(u) {
  const stored = getStoredName(u && u.email);
  if (stored) return stored;
  const dn = ((u && u.displayName) || "").trim();
  if (dn) return dn;
  const local = ((u && u.email) || "").split("@")[0];
  return local || "Jugador";
}

export function greetName(u) {
  const full = niceName(u);
  return full.trim().split(/\s+/)[0] || "jugador";
}

export function initial(u) {
  return greetName(u).charAt(0).toUpperCase() || "F";
}

export function getTheme() {
  try {
    return localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark";
  } catch (_) {
    return "dark";
  }
}

export function setTheme(theme) {
  const t = theme === "light" ? "light" : "dark";
  try {
    localStorage.setItem(THEME_KEY, t);
  } catch (_) {}
  document.documentElement.setAttribute("data-theme", t);
  return t;
}

export function applySavedTheme() {
  return setTheme(getTheme());
}

/**
 * Carga nick desde Firestore (user_profiles/{uid}) y lo guarda local por email.
 * @returns {Promise<string>} nick resuelto (remoto, local o Google)
 */
export async function loadRemoteProfile(db, u, { getDoc, doc } = {}) {
  if (!db || !u || !u.uid || !getDoc || !doc) {
    return niceName(u);
  }
  try {
    const snap = await getDoc(doc(db, "user_profiles", u.uid));
    if (snap.exists()) {
      const remote = String((snap.data() || {}).displayName || "").trim().slice(0, 79);
      if (remote) {
        setStoredName(remote, u.email);
        return remote;
      }
    }
  } catch (e) {
    console.warn("loadRemoteProfile", e);
  }
  return niceName(u);
}

/**
 * Actualiza el nick en las inscripciones abiertas de ESA cuenta.
 * Invitados sin Google no se tocan. Eventos cerrados conservan el nombre histórico.
 * @returns {Promise<number>} cuántas plazas se reescribieron
 */
export async function syncOpenSignupDisplayNames(db, u, name, fs = {}) {
  const n = String(name || "").trim().slice(0, 79);
  if (!n || !db || !u || !u.uid) return 0;
  const {
    collectionGroup, query, where, getDocs, getDoc, updateDoc,
  } = fs;
  if (!collectionGroup || !query || !where || !getDocs || !getDoc || !updateDoc) {
    return 0;
  }
  const email = String(u.email || "").trim().toLowerCase();
  const seen = new Set();
  const docs = [];

  async function collect(q) {
    const snap = await getDocs(q);
    snap.forEach((d) => {
      const path = (d.ref && d.ref.path) || d.id;
      if (seen.has(path)) return;
      seen.add(path);
      docs.push(d);
    });
  }

  try {
    await collect(query(collectionGroup(db, "signups"), where("uid", "==", u.uid)));
  } catch (e) {
    console.warn("syncOpenSignupDisplayNames uid", e);
  }
  if (email) {
    try {
      await collect(query(collectionGroup(db, "signups"), where("email", "==", email)));
    } catch (e) {
      console.warn("syncOpenSignupDisplayNames email", e);
    }
  }

  let updated = 0;
  for (const d of docs) {
    const data = d.data() || {};
    const current = String(data.displayName || "").trim();
    if (current === n) continue;
    const parent = d.ref && d.ref.parent && d.ref.parent.parent;
    if (!parent) continue;
    try {
      const ev = await getDoc(parent);
      if (!ev.exists()) continue;
      if (String((ev.data() || {}).status || "open") !== "open") continue;
      await updateDoc(d.ref, { displayName: n });
      updated += 1;
    } catch (e) {
      console.warn("syncOpenSignupDisplayNames write", d.ref && d.ref.path, e);
    }
  }
  return updated;
}

/** Si la plaza es tuya y hay nick de perfil, mostralo; invitados quedan con el nombre del apunte. */
export function preferProfileNickOnSignup(signup, u, profileNick) {
  if (!signup) return signup;
  const nick = String(profileNick || "").trim().slice(0, 79);
  if (!nick || !u || u.isAnonymous) return signup;
  const email = String(u.email || "").trim().toLowerCase();
  const signupEmail = String(signup.email || "").trim().toLowerCase();
  const mine = signup.uid === u.uid || signup.id === u.uid
    || (email && signupEmail && email === signupEmail);
  if (!mine) return signup;
  if (String(signup.displayName || "").trim() === nick) return signup;
  return { ...signup, displayName: nick };
}

/** Guarda nick en Firestore + localStorage por email. */
export async function saveRemoteProfile(db, u, name, { setDoc, doc } = {}) {
  const n = String(name || "").trim().slice(0, 79);
  if (!n) return "";
  setStoredName(n, u && u.email);
  if (!db || !u || !u.uid || !setDoc || !doc) return n;
  try {
    await setDoc(
      doc(db, "user_profiles", u.uid),
      {
        email: String(u.email || "").trim().toLowerCase(),
        displayName: n,
        updatedAtEpochMs: Date.now(),
      },
      { merge: true },
    );
  } catch (e) {
    console.warn("saveRemoteProfile", e);
    throw e;
  }
  return n;
}
