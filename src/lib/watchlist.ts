import { useCallback, useEffect, useState } from "react";
import { claimTask } from "./pointTasks";

const STORAGE_KEY = "wr_watchlist";
const CHANGE_EVENT = "wr-watchlist-change";

function readWatchlist(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === "string") : [];
  } catch {
    return [];
  }
}

export function getWatchlist(): string[] {
  return readWatchlist();
}

/** Sigue o deja de seguir un campeón (por slug). Devuelve la lista nueva. */
export function toggleWatchChampion(slug: string): string[] {
  const current = readWatchlist();
  const following = !current.includes(slug);
  const next = following ? [...current, slug] : current.filter((value) => value !== slug);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  // Seguir suma puntos (una vez al día); dejar de seguir no suma nada.
  if (following) void claimTask("seguir-campeon");
  window.dispatchEvent(new Event(CHANGE_EVENT));
  return next;
}

/** Lista de campeones seguidos, compartida entre la ficha y la home. */
export function useWatchlist() {
  const [watchlist, setWatchlist] = useState<string[]>(() => readWatchlist());

  useEffect(() => {
    const sync = () => setWatchlist(readWatchlist());
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const isWatched = useCallback((slug: string) => watchlist.includes(slug), [watchlist]);

  return { watchlist, isWatched, toggle: toggleWatchChampion };
}
