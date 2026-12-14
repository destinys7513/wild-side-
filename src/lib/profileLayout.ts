/**
 * Orden y visibilidad de las secciones del perfil. Cada persona decide qué
 * módulo ve primero (estadísticas, rendimiento o rango y puntos) y puede ocultar
 * los que no le interesen. Se guarda como una lista corta de ids, nunca como
 * HTML, para que el perfil siga siendo ligero y seguro.
 *
 * Formato guardado: una lista `["stats","rendimiento"]` cuando todo está
 * visible (formato antiguo, sigue leyéndose) y `{"order":[…],"hidden":[…]}` en
 * cuanto se oculta algo. Así los perfiles ya guardados no se rompen.
 */

export type ProfileModuleId = "stats" | "rendimiento" | "cuenta";

export type ProfileModule = {
  id: ProfileModuleId;
  label: string;
  labelEn?: string;
  hint: string;
  hintEn?: string;
};

export type ProfileLayoutState = {
  /** Orden de todos los módulos, incluidos los ocultos. */
  order: ProfileModuleId[];
  /** Módulos que no se pintan en el perfil. */
  hidden: ProfileModuleId[];
};

export const PROFILE_MODULES: readonly ProfileModule[] = [
  { id: "stats", label: "Estadísticas", labelEn: "Stats", hint: "KDA, winrate y partidas.", hintEn: "KDA, winrate and games." },
  { id: "rendimiento", label: "Rendimiento", labelEn: "Performance", hint: "Victorias y derrotas registradas.", hintEn: "Recorded wins and losses." },
  { id: "cuenta", label: "Rango y puntos", labelEn: "Rank and points", hint: "Rango, servidor y progreso de nivel.", hintEn: "Rank, server and level progress." },
];

export const DEFAULT_PROFILE_LAYOUT: ProfileModuleId[] = ["stats", "rendimiento", "cuenta"];
export const DEFAULT_PROFILE_LAYOUT_STATE: ProfileLayoutState = {
  order: [...DEFAULT_PROFILE_LAYOUT],
  hidden: [],
};

const MODULE_IDS = PROFILE_MODULES.map((module) => module.id);

function isModuleId(value: unknown): value is ProfileModuleId {
  return typeof value === "string" && (MODULE_IDS as readonly string[]).includes(value);
}

export function profileModuleLabel(id: ProfileModuleId, lang: "es" | "en" = "es"): string {
  const module = PROFILE_MODULES.find((entry) => entry.id === id);
  if (!module) return id;
  return lang === "en" ? module.labelEn ?? module.label : module.label;
}

/** Lista de ids válidos y sin repetir; `null` si no queda ninguno. */
function cleanIds(raw: unknown): ProfileModuleId[] | null {
  if (!Array.isArray(raw)) return null;
  const ids: ProfileModuleId[] = [];
  for (const item of raw) {
    if (!isModuleId(item) || ids.includes(item)) continue;
    ids.push(item);
  }
  return ids.length > 0 ? ids : null;
}

/** Añade al final los módulos que falten para que una lista antigua no los pierda. */
function completeOrder(order: ProfileModuleId[]): ProfileModuleId[] {
  const next = [...order];
  for (const id of MODULE_IDS) {
    if (!next.includes(id)) next.push(id);
  }
  return next;
}

/** Nunca se ocultan todas: el perfil necesita al menos una sección visible. */
function clampHidden(order: ProfileModuleId[], hidden: ProfileModuleId[]): ProfileModuleId[] {
  const valid = hidden.filter((id) => order.includes(id));
  if (valid.length < order.length) return valid;
  return valid.slice(0, order.length - 1);
}

function parseState(raw: unknown): ProfileLayoutState | null {
  let value = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      return null;
    }
  }

  if (Array.isArray(value)) {
    const order = cleanIds(value);
    return order ? { order: completeOrder(order), hidden: [] } : null;
  }

  if (value && typeof value === "object") {
    const candidate = value as { order?: unknown; hidden?: unknown };
    const order = cleanIds(candidate.order);
    const hidden = cleanIds(candidate.hidden);
    if (!order && !hidden) return null;
    const complete = completeOrder(order ?? []);
    return { order: complete, hidden: clampHidden(complete, hidden ?? []) };
  }

  return null;
}

/** Estado limpio y siempre completo, con al menos una sección visible. */
export function resolveProfileLayoutState(raw: unknown): ProfileLayoutState {
  const parsed = parseState(raw);
  if (!parsed) return { order: [...DEFAULT_PROFILE_LAYOUT], hidden: [] };
  return { order: parsed.order, hidden: clampHidden(parsed.order, parsed.hidden) };
}

/** Orden de todos los módulos (los ocultos incluidos). */
export function resolveProfileLayout(raw: unknown): ProfileModuleId[] {
  return resolveProfileLayoutState(raw).order;
}

/** Solo los módulos que se pintan, en el orden elegido. */
export function visibleProfileModules(state: ProfileLayoutState): ProfileModuleId[] {
  return state.order.filter((id) => !state.hidden.includes(id));
}

/**
 * Mueve una sección una posición dentro de la lista recibida. No rellena
 * módulos ausentes: se usa tanto con la lista completa como con la visible.
 */
export function moveProfileModule(
  layout: readonly ProfileModuleId[],
  id: ProfileModuleId,
  direction: -1 | 1
): ProfileModuleId[] {
  const order = [...layout];
  const from = order.indexOf(id);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= order.length) return order;
  [order[from], order[to]] = [order[to], order[from]];
  return order;
}

/** Resultado de arrastrar una sección: la quita de `from` y la inserta en `to`. */
export function reorderProfileLayout(
  layout: readonly ProfileModuleId[],
  from: number,
  to: number
): ProfileModuleId[] {
  const order = [...layout];
  if (from === to || from < 0 || to < 0 || from >= order.length || to >= order.length) return order;
  const [moved] = order.splice(from, 1);
  order.splice(to, 0, moved);
  return order;
}

/**
 * Oculta o vuelve a mostrar una sección. Si es la última visible, sigue
 * visible: un perfil vacío no dice nada.
 */
export function toggleModuleHidden(state: ProfileLayoutState, id: ProfileModuleId): ProfileLayoutState {
  if (!state.order.includes(id)) return state;
  if (state.hidden.includes(id)) {
    return { ...state, hidden: state.hidden.filter((item) => item !== id) };
  }
  // Ocultar dejaría el perfil sin secciones: se ignora.
  if (state.hidden.length + 1 >= state.order.length) return state;
  return { ...state, hidden: [...state.hidden, id] };
}

/** Texto que se guarda en `profiles.profile_layout`. */
export function serializeProfileLayout(state: ProfileLayoutState): string {
  const order = cleanIds(state.order) ?? [...DEFAULT_PROFILE_LAYOUT];
  const complete = completeOrder(order);
  const hidden = clampHidden(complete, cleanIds(state.hidden) ?? []);
  // Sin nada oculto se guarda como lista simple: mismo formato que antes.
  return hidden.length > 0 ? JSON.stringify({ order: complete, hidden }) : JSON.stringify(complete);
}

const LAYOUT_PREFIX = "wr-profile-layout:v1";

function storage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

/** Copia local: el orden se ve al instante aunque la base de datos no lo tenga. */
export function readLocalLayout(userId: string): ProfileLayoutState | null {
  const store = storage();
  if (!store || !userId) return null;
  try {
    return parseState(store.getItem(`${LAYOUT_PREFIX}:${userId}`));
  } catch {
    return null;
  }
}

export function writeLocalLayout(userId: string, state: ProfileLayoutState): void {
  const store = storage();
  if (!store || !userId) return;
  try {
    store.setItem(`${LAYOUT_PREFIX}:${userId}`, serializeProfileLayout(state));
  } catch {
    /* almacenamiento lleno o bloqueado: se ignora */
  }
}

/**
 * El servidor manda si tiene un orden válido; si la columna aún no existe, la
 * copia local mantiene el orden elegido en este dispositivo.
 */
export function mergeProfileLayout(server: unknown, local: unknown): ProfileLayoutState {
  return resolveProfileLayoutState(parseState(server) ?? parseState(local) ?? DEFAULT_PROFILE_LAYOUT_STATE);
}
