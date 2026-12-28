/** Lectura Firestore por HTTPS, cuando el SDK del navegador no logra conectar. */

function decodeValue(v) {
  if (!v || typeof v !== "object") return null;
  if (Object.prototype.hasOwnProperty.call(v, "stringValue")) return v.stringValue;
  if (Object.prototype.hasOwnProperty.call(v, "integerValue")) return Number(v.integerValue);
  if (Object.prototype.hasOwnProperty.call(v, "doubleValue")) return v.doubleValue;
  if (Object.prototype.hasOwnProperty.call(v, "booleanValue")) return v.booleanValue;
  if (Object.prototype.hasOwnProperty.call(v, "nullValue")) return null;
  if (Object.prototype.hasOwnProperty.call(v, "timestampValue")) return v.timestampValue;
  if (Object.prototype.hasOwnProperty.call(v, "referenceValue")) return v.referenceValue;
  if (v.arrayValue) return (v.arrayValue.values || []).map(decodeValue);
  if (v.mapValue) {
    const out = {};
    const fields = v.mapValue.fields || {};
    for (const key of Object.keys(fields)) out[key] = decodeValue(fields[key]);
    return out;
  }
  return null;
}

function encodeValue(value) {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === "string") return { stringValue: value };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number") {
    return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  }
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encodeValue) } };
  const fields = {};
  for (const key of Object.keys(value)) fields[key] = encodeValue(value[key]);
  return { mapValue: { fields } };
}

export function decodeDoc(doc) {
  if (!doc || !doc.name) return null;
  const parts = String(doc.name).split("/");
  const docsAt = parts.lastIndexOf("documents");
  const pathParts = docsAt >= 0 ? parts.slice(docsAt + 1) : parts;
  const data = {};
  const fields = doc.fields || {};
  for (const key of Object.keys(fields)) data[key] = decodeValue(fields[key]);
  return {
    id: pathParts[pathParts.length - 1] || "",
    path: pathParts.join("/"),
    data,
  };
}

function docsBase(cfg) {
  return "https://firestore.googleapis.com/v1/projects/" +
    encodeURIComponent(cfg.projectId) +
    "/databases/(default)/documents";
}

function withKey(cfg, url) {
  return url + (url.includes("?") ? "&" : "?") + "key=" + encodeURIComponent(cfg.apiKey);
}

async function restFetch(cfg, url, idToken, options) {
  const headers = Object.assign({}, (options && options.headers) || {});
  if (idToken) headers.Authorization = "Bearer " + idToken;
  const res = await fetch(withKey(cfg, url), Object.assign({}, options || {}, { headers }));
  if (res.status === 404) return { missing: true, body: null };
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error("No se pudo leer Firestore (" + res.status + ")" + (text ? ": " + text.slice(0, 180) : ""));
  }
  return { missing: false, body: await res.json() };
}

export async function restGetDoc(cfg, path, idToken) {
  const clean = String(path || "").replace(/^\/+|\/+$/g, "");
  const got = await restFetch(cfg, docsBase(cfg) + "/" + clean, idToken);
  if (got.missing) return { exists: false, id: clean.split("/").pop(), path: clean, data: null };
  const decoded = decodeDoc(got.body);
  return { exists: true, id: decoded.id, path: decoded.path, data: decoded.data };
}

export async function restList(cfg, collectionPath, idToken) {
  const clean = String(collectionPath || "").replace(/^\/+|\/+$/g, "");
  const rows = [];
  let pageToken = "";
  do {
    let url = docsBase(cfg) + "/" + clean + "?pageSize=300";
    if (pageToken) url += "&pageToken=" + encodeURIComponent(pageToken);
    const got = await restFetch(cfg, url, idToken);
    const docs = (got.body && got.body.documents) || [];
    for (const doc of docs) {
      const decoded = decodeDoc(doc);
      if (decoded) rows.push(decoded);
    }
    pageToken = (got.body && got.body.nextPageToken) || "";
  } while (pageToken);
  return rows;
}

export async function restQuery(cfg, spec, idToken) {
  const parent = String((spec && spec.parent) || "").replace(/^\/+|\/+$/g, "");
  const url = docsBase(cfg) + (parent ? "/" + parent : "") + ":runQuery";
  const structuredQuery = {
    from: [{
      collectionId: spec.collectionId,
      allDescendants: !!spec.allDescendants,
    }],
  };
  const filters = (spec.filters || []).map((f) => ({
    fieldFilter: {
      field: { fieldPath: f.field },
      op: f.op,
      value: encodeValue(f.value),
    },
  }));
  if (filters.length === 1) structuredQuery.where = filters[0];
  else if (filters.length > 1) structuredQuery.where = { compositeFilter: { op: "AND", filters } };
  if (spec.orderBy && spec.orderBy.length) {
    structuredQuery.orderBy = spec.orderBy.map((o) => ({
      field: { fieldPath: o.field },
      direction: o.dir || "ASCENDING",
    }));
  }
  structuredQuery.limit = spec.limit || 300;
  const got = await restFetch(cfg, url, idToken, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ structuredQuery }),
  });
  const rows = [];
  for (const item of got.body || []) {
    if (!item || !item.document) continue;
    const decoded = decodeDoc(item.document);
    if (decoded) rows.push(decoded);
  }
  return rows;
}

export function querySnap(rows) {
  const docs = (rows || []).map((row) => ({
    id: row.id,
    path: row.path,
    data: () => row.data || {},
    ref: null,
  }));
  return {
    empty: docs.length === 0,
    docs,
    forEach(fn) { docs.forEach(fn); },
  };
}

export function docSnap(row) {
  return {
    exists: () => !!(row && row.exists),
    id: row && row.id,
    data: () => (row && row.data) || undefined,
  };
}
