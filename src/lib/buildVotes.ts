/**
 * Votos de la comunidad sobre los equipamientos publicados. Se guardan en este
 * navegador: un voto por equipamiento y sentido, y se puede cambiar o quitar.
 */
export type VoteDirection = 1 | -1;

const STORAGE_KEY = "wr-hub-build-votes:v1";

type VoteMap = Record<string, VoteDirection>;

function storage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function readVotes(): VoteMap {
  const store = storage();
  if (!store) return {};
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return {};
    const result: VoteMap = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (value === 1 || value === -1) result[key] = value;
    }
    return result;
  } catch {
    return {};
  }
}

function persist(votes: VoteMap): void {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(votes));
  } catch {
    /* almacenamiento lleno: se ignora */
  }
}

/** Devuelve el voto nuevo: 1, -1 o null si se quitó. */
export function voteBuild(id: number, direction: VoteDirection): VoteDirection | null {
  const votes = readVotes();
  const key = String(id);
  const next = votes[key] === direction ? null : direction;

  if (next === null) delete votes[key];
  else votes[key] = next;

  persist(votes);
  return next;
}

/** Total de votos: los del equipo (base) más el voto de este navegador. */
export function totalVotes(id: number, base = 0): number {
  const own = readVotes()[String(id)] ?? 0;
  return Math.max(0, base + own);
}
