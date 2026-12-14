/**
 * Enfrentamientos publicados por el equipo. Viven en la tabla `content` con
 * kind "matchups": así no hace falta una tabla nueva y el admin los publica con
 * el mismo flujo de contenido. Si no hay datos, las sugerencias calculadas del
 * parche siguen funcionando.
 */
import type { Champion } from "./storage";
import { suggestCounters, type CounterSuggestion } from "./metaCompare";
import type { Lang } from "./gameTerms";
import { supabase } from "./supabase";

const DISCLAIMERS = {
  es: "Enfrentamientos publicados por el equipo del hub. Si falta un campeón, se usa la sugerencia calculada con los datos del parche.",
  en: "Matchups published by the hub team. When a champion is missing, the suggestion is calculated from patch data.",
} as const;

/** Aviso del panel de enfrentamientos en el idioma activo. */
export function matchupDisclaimer(lang: "es" | "en"): string {
  return DISCLAIMERS[lang];
}

export interface MatchupCounter {
  champion: string;
  reason: string;
  source?: string;
}

export interface Matchup {
  id: number;
  champion: string;
  patch?: string;
  counters: MatchupCounter[];
}

type MatchupRow = { id: number; data: unknown };

function isCounter(value: unknown): value is MatchupCounter {
  if (!value || typeof value !== "object") return false;
  const counter = value as Partial<MatchupCounter>;
  return typeof counter.champion === "string" && counter.champion.trim().length > 0;
}

/** Valida la fila de contenido antes de usarla. */
export function parseMatchup(row: MatchupRow): Matchup | null {
  if (!row || typeof row.id !== "number") return null;
  const data = row.data;
  if (!data || typeof data !== "object") return null;
  const record = data as { champion?: unknown; patch?: unknown; counters?: unknown };
  if (typeof record.champion !== "string" || !record.champion.trim()) return null;
  const counters = Array.isArray(record.counters)
    ? record.counters.filter(isCounter).map((counter) => ({
        champion: counter.champion.trim(),
        reason: typeof counter.reason === "string" ? counter.reason : "",
        source: typeof counter.source === "string" && counter.source.trim() ? counter.source : undefined,
      }))
    : [];

  return {
    id: row.id,
    champion: record.champion.trim(),
    patch: typeof record.patch === "string" && record.patch.trim() ? record.patch : undefined,
    counters,
  };
}

export async function fetchMatchups(): Promise<Matchup[]> {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("content")
    .select("id, data")
    .eq("kind", "matchups")
    .order("id", { ascending: false });

  if (error || !data) {
    if (error) console.warn("[matchups] No se pudieron cargar los enfrentamientos:", error.message);
    return [];
  }

  return (data as MatchupRow[])
    .map(parseMatchup)
    .filter((entry): entry is Matchup => entry !== null);
}

export function findMatchup(championName: string, matchups: Matchup[]): Matchup | null {
  const needle = championName.trim().toLowerCase();
  return matchups.find((entry) => entry.champion.toLowerCase() === needle) ?? null;
}

export interface CounterResult {
  champion: Champion;
  reasons: string[];
  /** "publicado" cuando viene de un enfrentamiento del equipo. */
  origin: "publicado" | "calculado";
}

/**
 * Junta los enfrentamientos publicados con las sugerencias calculadas. Los
 * publicados van primero y no se repiten.
 */
export function counterList(
  target: Champion,
  champions: Champion[],
  matchups: Matchup[],
  limit = 3,
  lang: Lang = "es"
): CounterResult[] {
  const published = findMatchup(target.name, matchups);
  const result: CounterResult[] = [];
  const used = new Set<number>();

  if (published) {
    for (const counter of published.counters) {
      const found = champions.find(
        (candidate) => candidate.name.toLowerCase() === counter.champion.toLowerCase()
      );
      if (!found || found.id === target.id || used.has(found.id)) continue;
      used.add(found.id);
      result.push({
        champion: found,
        reasons: counter.reason
          ? [counter.reason]
          : [lang === "es" ? "Enfrentamiento publicado" : "Published matchup"],
        origin: "publicado",
      });
      if (result.length >= limit) return result;
    }
  }

  const computed: CounterSuggestion[] = suggestCounters(target, champions, limit + used.size, lang);
  for (const suggestion of computed) {
    if (used.has(suggestion.champion.id)) continue;
    used.add(suggestion.champion.id);
    result.push({
      champion: suggestion.champion,
      reasons: suggestion.reasons,
      origin: "calculado",
    });
    if (result.length >= limit) break;
  }

  return result;
}
