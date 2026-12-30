/**
 * Labels humanos para tipo/modalidad FixtureGo (web).
 * Alineado a chips de la app: online_modality_* / hub Inscripciones.
 *
 * Fuentes de wire:
 * - open_events.americanaModality: all_vs_all, pairs, …
 * - event_results.tipoFixture / Room: AMERICANA_TODOS_VS_TODOS, …
 */

const MODALITY_WIRE_LABEL = {
  all_vs_all: "Todos vs todos",
  pairs: "Por parejas",
  mixed_fixed: "Mixta fija",
  mixed_rotating: "Mixta rotativa",
  custom: "Personalizada",
  ladder: "Escalera",
  mexicana: "Mexicana",
  mixicana: "Mixicana",
};

/** TipoFixture.name y alias legacy que a veces llegan del publisher / series. */
const TIPO_FIXTURE_LABEL = {
  AMERICANA_TODOS_VS_TODOS: "Todos vs todos",
  AMERICANA_PAREJAS: "Por parejas",
  AMERICANA_MIXTA: "Mixta fija",
  AMERICANA_MIXTA_ROTATIVA: "Mixta rotativa",
  AMERICANA_PERSONALIZADA: "Personalizada",
  AMERICANA_ESCALERA: "Escalera",
  AMERICANA_MEXICANA: "Mexicana",
  AMERICANA_MIXICANA: "Mixicana",
  TORNEO: "Torneo",
  // Enum-ish / modality upper
  ALL_VS_ALL: "Todos vs todos",
  PAIRS: "Por parejas",
  MIXED_FIXED: "Mixta fija",
  MIXED_ROTATING: "Mixta rotativa",
  CUSTOM: "Personalizada",
  LADDER: "Escalera",
  MEXICANA: "Mexicana",
  MIXICANA: "Mixicana",
  // Alias históricos (TipoEventoRegistry / series viejas)
  AMERICA_TODOS_VS_TODOS: "Todos vs todos",
  AMERICANO: "Todos vs todos",
  NORMAL: "Todos vs todos",
  ROUND_ROBIN: "Todos vs todos",
};

function humanizeRaw(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  return s
    .replace(/^AMERICANA_/i, "")
    .replace(/_/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

/** Wire modality (all_vs_all) o TipoFixture / alias → label corto de chip. */
export function modalityLabelFromKey(key) {
  if (key == null || key === "") return "";
  const k = String(key).trim();
  if (MODALITY_WIRE_LABEL[k]) return MODALITY_WIRE_LABEL[k];
  const lower = k.toLowerCase();
  if (MODALITY_WIRE_LABEL[lower]) return MODALITY_WIRE_LABEL[lower];
  const up = k.toUpperCase();
  if (TIPO_FIXTURE_LABEL[up]) return TIPO_FIXTURE_LABEL[up];
  return humanizeRaw(k);
}

/** event_results.tipoFixture (u otro enum técnico). */
export function tipoFixtureLabel(raw) {
  return modalityLabelFromKey(raw);
}

function supportsSpecialRounds(tipoFixture) {
  const tipo = String(tipoFixture || "").trim().toUpperCase();
  return tipo === "AMERICANO" ||
    tipo === "AMERICANA_TODOS_VS_TODOS" ||
    tipo === "AMERICANA_MIXTA_ROTATIVA";
}

function extraRoundNumber(playerCount) {
  if (playerCount === 6) return 8;
  if (playerCount === 7) return 11;
  if (playerCount === 10) return 12;
  return 0;
}

/**
 * Nombre visible de una ronda, alineado con resultados de la app.
 * Si el publicador ya mandó `nombre`, se usa ese texto.
 */
function publishedRoundNumbers(event) {
  const rounds = Array.isArray(event && event.rounds) ? event.rounds : [];
  return rounds.map((rd) => Number(rd.ronda || 0));
}

function isPublishedExtraRound(event, extra) {
  const fixtureRounds = Number(event && event.fixtureRounds || 0);
  if (fixtureRounds > 0) return extra > fixtureRounds;
  const players = Number(event && (event.jugadoresCount || (event.ranking && event.ranking.length)) || 0);
  if (players === 10) return !publishedRoundNumbers(event).includes(11);
  return true;
}

export function roundDisplayName(round, event) {
  if (round && round.nombre) return String(round.nombre);
  const n = Number(round && round.ronda || 0);
  const players = Number(event && (event.jugadoresCount || (event.ranking && event.ranking.length)) || 0);
  const fixtureRounds = Number(event && event.fixtureRounds || 0);
  if (fixtureRounds > 0 && n <= fixtureRounds) return "Ronda " + n;
  if (!supportsSpecialRounds(event && event.tipoFixture)) return "Ronda " + n;
  const extra = extraRoundNumber(players);
  if (!extra) return "Ronda " + n;
  if (n === extra && isPublishedExtraRound(event, extra)) return "Ronda Extra";
  if (players === 6 && n === 9) return "Ronda de Equilibrio";
  if (n > extra && (players === 7 || players === 10) && isPublishedExtraRound(event, extra)) {
    return "Ronda adicional " + n;
  }
  return "Ronda " + n;
}

/**
 * Corrige el desfase de publicaciones antiguas: Extra/Equilibrio/Adicional
 * guardaban el número de ronda y la app sumaba 1 como si fuera un índice.
 */
export function liveCurrentRound(event) {
  const raw = Number(event && event.currentRound || 0);
  const rounds = Array.isArray(event && event.rounds) ? event.rounds : [];
  const nums = rounds.map((rd) => Number(rd.ronda || 0));
  if (!raw || nums.includes(raw) || !nums.includes(raw - 1)) return raw;
  const previous = rounds.find((rd) => Number(rd.ronda || 0) === raw - 1);
  const label = roundDisplayName(previous, event);
  if (label === "Ronda Extra" || label === "Ronda de Equilibrio" || label.indexOf("Ronda adicional ") === 0) {
    return raw - 1;
  }
  return raw;
}

/**
 * Para cards de open_events / detalle inscripción.
 * Torneo → "Torneo"; americana → modality chip.
 */
export function modalityLabelForEvent(ev) {
  if (!ev) return "";
  if (ev.type === "torneo") return "Torneo";
  return modalityLabelFromKey(
    ev.americanaModality || ev.modality || ev.tipoFixture || "",
  );
}

export { MODALITY_WIRE_LABEL, TIPO_FIXTURE_LABEL };
