/**
 * Builds guardadas por el usuario. Son personales y viven en el navegador:
 * sirven de cuaderno rápido mientras se compara el meta, sin tocar la base de
 * datos ni los datos oficiales del hub.
 */

export interface SavedBuild {
  id: string;
  champion: string;
  role: string;
  items: string[];
  runes: string[];
  note: string;
  /** De dónde se copió la build, si vino de la comunidad. */
  source?: string;
  createdAt: string;
}

export const ROLES = ["Mid", "Jungla", "Baron", "Support", "Cazador"] as const;
export const MAX_SAVED_BUILDS = 24;
export const MAX_NOTE_LENGTH = 120;
export const ITEMS_PER_BUILD = 5;
export const MAX_RUNES = 3;

const STORAGE_KEY = "wr-hub-saved-builds:v1";

function storage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

function isBuild(value: unknown): value is SavedBuild {
  if (!value || typeof value !== "object") return false;
  const build = value as Partial<SavedBuild>;
  return (
    typeof build.id === "string" &&
    typeof build.champion === "string" &&
    build.champion.trim().length > 0 &&
    typeof build.role === "string" &&
    Array.isArray(build.items) &&
    build.items.every((item) => typeof item === "string") &&
    typeof build.createdAt === "string"
  );
}

export function listBuilds(): SavedBuild[] {
  const store = storage();
  if (!store) return [];
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isBuild).map((build) => ({
      ...build,
      note: typeof build.note === "string" ? build.note : "",
      runes: Array.isArray(build.runes)
        ? build.runes.filter((rune) => typeof rune === "string").slice(0, MAX_RUNES)
        : [],
      source: typeof build.source === "string" && build.source.trim() ? build.source : undefined,
    }));
  } catch {
    return [];
  }
}

function persist(builds: SavedBuild[]): void {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(builds.slice(0, MAX_SAVED_BUILDS)));
  } catch {
    /* almacenamiento lleno: se ignora */
  }
}

export type BuildInput = {
  champion: string;
  role: string;
  items: string[];
  runes?: string[];
  note?: string;
  source?: string;
};

export type BuildResult = { ok: true; build: SavedBuild; builds: SavedBuild[] } | { ok: false; error: string };

/** Guarda o reemplaza la build del mismo campeón y rol. */
export function saveBuild(input: BuildInput): BuildResult {
  const champion = input.champion.trim();
  if (!champion) return { ok: false, error: "Elige un campeón." };
  if (!ROLES.includes(input.role as (typeof ROLES)[number])) {
    return { ok: false, error: "Elige un rol válido." };
  }

  const items = input.items.map((item) => item.trim()).filter(Boolean);
  if (items.length !== ITEMS_PER_BUILD) {
    return { ok: false, error: `Marca exactamente ${ITEMS_PER_BUILD} objetos.` };
  }
  if (new Set(items.map((item) => item.toLowerCase())).size !== items.length) {
    return { ok: false, error: "No repitas objetos en la misma build." };
  }

  const note = (input.note ?? "").trim();
  if (note.length > MAX_NOTE_LENGTH) {
    return { ok: false, error: `La nota no puede pasar de ${MAX_NOTE_LENGTH} caracteres.` };
  }

  const runes = (input.runes ?? []).map((rune) => rune.trim()).filter(Boolean);
  if (runes.length > MAX_RUNES) {
    return { ok: false, error: `Máximo ${MAX_RUNES} runas por build.` };
  }
  if (new Set(runes.map((rune) => rune.toLowerCase())).size !== runes.length) {
    return { ok: false, error: "No repitas runas en la misma build." };
  }

  const builds = listBuilds().filter(
    (build) => !(build.champion === champion && build.role === input.role)
  );

  if (builds.length >= MAX_SAVED_BUILDS) {
    return { ok: false, error: `Solo puedes guardar ${MAX_SAVED_BUILDS} builds. Borra una para añadir otra.` };
  }

  const build: SavedBuild = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    champion,
    role: input.role,
    items,
    runes,
    note,
    source: input.source?.trim() || undefined,
    createdAt: new Date().toISOString(),
  };

  const next = [build, ...builds];
  persist(next);
  return { ok: true, build, builds: next };
}

export function removeBuild(id: string): SavedBuild[] {
  const next = listBuilds().filter((build) => build.id !== id);
  persist(next);
  return next;
}

export function buildsForChampion(champion: string): SavedBuild[] {
  const needle = champion.trim().toLowerCase();
  return listBuilds().filter((build) => build.champion.toLowerCase() === needle);
}
