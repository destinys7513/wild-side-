import { getCurrentUser } from "./auth";
import { supabase } from "./supabase";

export type TournamentState = "inscripcion" | "en_curso" | "finalizado";

export interface Tournament {
  id: number;
  titulo: string;
  equipos: string[];
  resultados: Record<string, string>;
  estado: TournamentState;
  campeon: string | null;
  fecha: string | null;
  createdAt: string;
}

interface TournamentRow {
  id: number;
  titulo: string;
  equipos: unknown;
  resultados: unknown;
  estado: string;
  campeon: string | null;
  fecha: string | null;
  created_at: string;
}

export interface BracketMatch {
  key: string;
  round: number;
  index: number;
  a: string | null;
  b: string | null;
  winner: string | null;
}

export interface BracketRound {
  round: number;
  label: string;
  matches: BracketMatch[];
}

function asTeams(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((team): team is string => typeof team === "string" && team.trim().length > 0);
}

function asResults(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const entries = Object.entries(value as Record<string, unknown>).filter(
    (entry): entry is [string, string] => typeof entry[1] === "string"
  );
  return Object.fromEntries(entries);
}

function toTournament(row: TournamentRow): Tournament {
  const estado: TournamentState =
    row.estado === "finalizado" ? "finalizado" : row.estado === "en_curso" ? "en_curso" : "inscripcion";

  return {
    id: row.id,
    titulo: row.titulo,
    equipos: asTeams(row.equipos),
    resultados: asResults(row.resultados),
    estado,
    campeon: row.campeon,
    fecha: row.fecha,
    createdAt: row.created_at,
  };
}

export async function fetchTournaments(): Promise<Tournament[]> {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("tournaments")
    .select("id, titulo, equipos, resultados, estado, campeon, fecha, created_at")
    .order("created_at", { ascending: false })
    .limit(30);

  if (error || !data) {
    if (error) console.error("[torneos] No se pudo cargar:", error.message);
    return [];
  }

  return (data as TournamentRow[]).map(toTournament);
}

export function normalizeTeams(raw: string): string[] {
  const seen = new Set<string>();
  const teams: string[] = [];

  for (const line of raw.split(/\r?\n/)) {
    const team = line.trim();
    if (!team) continue;
    const key = team.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    teams.push(team.slice(0, 40));
  }

  return teams.slice(0, 16);
}

export function validateTournament(titulo: string, teams: string[]): string | null {
  const clean = titulo.trim();
  if (clean.length < 3) return "El título debe tener al menos 3 caracteres.";
  if (clean.length > 60) return "El título no puede pasar de 60 caracteres.";
  if (teams.length < 2) return "Añade al menos dos equipos.";
  return null;
}

export async function createTournament(input: {
  titulo: string;
  equipos: string[];
  fecha: string;
}): Promise<Tournament> {
  if (!supabase) throw new Error("Las cuentas no están configuradas.");

  const problem = validateTournament(input.titulo, input.equipos);
  if (problem) throw new Error(problem);

  // Cualquier miembro con sesión puede organizar uno: la autoría da los puntos.
  const user = await getCurrentUser();
  if (!user) throw new Error("Inicia sesión para crear un torneo.");

  const { data, error } = await supabase
    .from("tournaments")
    .insert({
      titulo: input.titulo.trim(),
      equipos: input.equipos,
      fecha: input.fecha || null,
      estado: "en_curso",
      creado_por: user.id,
    })
    .select("id, titulo, equipos, resultados, estado, campeon, fecha, created_at")
    .single();

  if (error || !data) {
    // El servidor pone los topes diarios: su mensaje es el que entiende el usuario.
    const message = error?.message?.trim();
    throw new Error(message && message.length > 12 ? message : "No se pudo crear el torneo. Vuelve a intentarlo.");
  }
  return toTournament(data as TournamentRow);
}

export async function saveTournamentResult(
  id: number,
  resultados: Record<string, string>,
  campeon: string | null
): Promise<void> {
  if (!supabase) throw new Error("Las cuentas no están configuradas.");

  const { error } = await supabase
    .from("tournaments")
    .update({
      resultados,
      campeon,
      estado: campeon ? "finalizado" : "en_curso",
    })
    .eq("id", id);

  if (error) throw new Error("No se pudo guardar el resultado.");
}

export async function deleteTournament(id: number): Promise<void> {
  if (!supabase) throw new Error("Las cuentas no están configuradas.");
  const { error } = await supabase.from("tournaments").delete().eq("id", id);
  if (error) throw new Error("No se pudo borrar el torneo.");
}

// ─── Bracket ──────────────────────────────────────────────────────────────────

export function nextPowerOfTwo(value: number): number {
  if (value <= 1) return 1;
  return 2 ** Math.ceil(Math.log2(value));
}

export function roundLabel(matchesInRound: number): string {
  if (matchesInRound === 1) return "Final";
  if (matchesInRound === 2) return "Semifinales";
  if (matchesInRound === 4) return "Cuartos";
  if (matchesInRound === 8) return "Octavos";
  return `Ronda de ${matchesInRound * 2}`;
}

/**
 * Cuadro de eliminación directa. Los equipos se emparejan en el orden dado y
 * los huecos del cuadro pasan automáticamente a la ronda siguiente.
 */
export function buildBracket(equipos: string[], resultados: Record<string, string> = {}): BracketRound[] {
  const teams = equipos.filter((team, index) => equipos.indexOf(team) === index).slice(0, 16);
  if (teams.length < 2) return [];

  const size = nextPowerOfTwo(teams.length);
  const slots: Array<string | null> = [...teams];
  while (slots.length < size) slots.push(null);

  const rounds: BracketRound[] = [];
  let current: BracketMatch[] = [];

  for (let index = 0; index < slots.length; index += 2) {
    const a = slots[index] ?? null;
    const b = slots[index + 1] ?? null;
    const key = `r0m${index / 2}`;
    const autoWinner = a && !b ? a : b && !a ? b : null;
    const saved = resultados[key] ?? null;
    current.push({
      key,
      round: 0,
      index: index / 2,
      a,
      b,
      winner: autoWinner ?? (saved && (saved === a || saved === b) ? saved : null),
    });
  }

  rounds.push({ round: 0, label: roundLabel(current.length), matches: current });

  let round = 1;
  while (current.length > 1) {
    const previous = current;
    const next: BracketMatch[] = [];

    for (let index = 0; index < previous.length; index += 2) {
      const a = previous[index]?.winner ?? null;
      const b = previous[index + 1]?.winner ?? null;
      const key = `r${round}m${index / 2}`;
      const autoWinner = a && !b ? a : b && !a ? b : null;
      const saved = resultados[key] ?? null;

      next.push({
        key,
        round,
        index: index / 2,
        a,
        b,
        winner: autoWinner ?? (saved && (saved === a || saved === b) ? saved : null),
      });
    }

    rounds.push({ round, label: roundLabel(next.length), matches: next });
    current = next;
    round += 1;
  }

  return rounds;
}

/** Equipo que ha ganado el cuadro completo, si todas las rondas están resueltas. */
export function bracketChampion(rounds: BracketRound[]): string | null {
  const finalRound = rounds[rounds.length - 1];
  return finalRound?.matches[0]?.winner ?? null;
}

export interface MyPick {
  tournamentId: number;
  team: string;
}

export async function fetchMyPicks(): Promise<Record<number, string>> {
  if (!supabase) return {};
  const user = await getCurrentUser();
  if (!user) return {};

  const { data, error } = await supabase
    .from("tournament_picks")
    .select("tournament_id, team")
    .eq("user_id", user.id);

  if (error || !data) return {};

  const picks: Record<number, string> = {};
  for (const row of data as Array<{ tournament_id: number; team: string }>) {
    picks[row.tournament_id] = row.team;
  }
  return picks;
}

export interface MyPickResult {
  team: string;
  /** `null` mientras el torneo no tiene campeón. */
  acierto: boolean | null;
  /** Ya cobró los puntos de esta predicción. */
  premiado: boolean;
}

/**
 * Predicciones del usuario con su resultado. Se lee aparte de `fetchMyPicks`
 * porque las columnas nuevas pueden no existir hasta ejecutar el SQL.
 */
export async function fetchMyPickResults(): Promise<Record<number, MyPickResult>> {
  if (!supabase) return {};
  const user = await getCurrentUser();
  if (!user) return {};

  const { data, error } = await supabase
    .from("tournament_picks")
    .select("tournament_id, team, acierto, premiado")
    .eq("user_id", user.id);

  // Antes de ejecutar `predicciones.sql` las columnas nuevas no existen: el
  // favorito ya elegido se sigue viendo, sin resultado.
  if (error || !data) {
    const fallback = await fetchMyPicks();
    return Object.fromEntries(
      Object.entries(fallback).map(([id, team]) => [
        Number(id),
        { team, acierto: null, premiado: false },
      ])
    );
  }

  const results: Record<number, MyPickResult> = {};
  for (const row of data as Array<{
    tournament_id: number;
    team: string;
    acierto: boolean | null;
    premiado: boolean | null;
  }>) {
    results[row.tournament_id] = {
      team: row.team,
      acierto: typeof row.acierto === "boolean" ? row.acierto : null,
      premiado: row.premiado === true,
    };
  }
  return results;
}

export async function savePick(tournamentId: number, team: string): Promise<void> {
  if (!supabase) throw new Error("Las cuentas no están configuradas.");
  const user = await getCurrentUser();
  if (!user) throw new Error("Inicia sesión para votar tu favorito.");

  const { error } = await supabase
    .from("tournament_picks")
    .upsert(
      { tournament_id: tournamentId, user_id: user.id, team, created_at: new Date().toISOString() },
      { onConflict: "tournament_id,user_id" }
    );

  if (error) {
    // Los topes y el cierre del torneo los comprueba el servidor.
    const message = error.message?.trim();
    throw new Error(message && message.length > 12 ? message : "No se pudo guardar tu predicción.");
  }
}

/** Cuántos usuarios han elegido a cada equipo. */
export async function fetchPickCounts(tournamentId: number): Promise<Record<string, number>> {
  if (!supabase) return {};

  const { data, error } = await supabase
    .from("tournament_picks")
    .select("team")
    .eq("tournament_id", tournamentId);

  if (error || !data) return {};

  const counts: Record<string, number> = {};
  for (const row of data as Array<{ team: string }>) {
    counts[row.team] = (counts[row.team] ?? 0) + 1;
  }
  return counts;
}
