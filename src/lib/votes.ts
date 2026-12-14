import { supabase } from "./supabase";

export interface ChampionVote {
  championId: number;
  votes: number;
}

interface RankingRow {
  champion_id: number;
  votos: number | string;
}

/** Votos por campeón en un parche, de más a menos votado. */
export async function fetchChampionRanking(patch: string): Promise<ChampionVote[]> {
  if (!supabase || !patch) return [];

  const { data, error } = await supabase.rpc("champion_ranking", { p_patch: patch });
  if (error || !data) {
    if (error) console.error("[votos] No se pudo cargar el ranking:", error.message);
    return [];
  }

  return (data as RankingRow[]).map((row) => ({
    championId: row.champion_id,
    votes: Number(row.votos),
  }));
}

/** El campeón que votó el usuario en ese parche, si ya votó. */
export async function fetchMyChampionVote(patch: string): Promise<number | null> {
  if (!supabase || !patch) return null;

  const { data, error } = await supabase.rpc("my_champion_vote", { p_patch: patch });
  if (error) return null;
  return typeof data === "number" ? data : null;
}

/** Registra (o cambia) el voto. Devuelve los puntos ganados: 5 la primera vez. */
export async function castChampionVote(patch: string, championId: number): Promise<number> {
  if (!supabase) throw new Error("Las cuentas no están configuradas.");

  const { data, error } = await supabase.rpc("cast_champion_vote", {
    p_patch: patch,
    p_champion: championId,
  });

  if (error) throw new Error(error.message || "No se pudo registrar tu voto.");
  return Number(data ?? 0);
}
