/**
 * Predicciones de torneo: cupos diarios, premio y marco exclusivo.
 *
 * Los topes y el pago los decide el servidor (`supabase/predicciones.sql`).
 * Aquí solo se leen para que la pantalla avise antes de fallar y para que la
 * galería sepa qué marcos exclusivos tiene el usuario.
 */

import { getCurrentUser } from "./auth";
import { setEarnedFrames } from "./profileStyle";
import { supabase } from "./supabase";

/** Predicciones por usuario y día. */
export const DAILY_PICK_LIMIT = 5;
/** Torneos que un miembro puede crear al día. */
export const DAILY_TOURNAMENT_LIMIT = 3;
/** Puntos por cada predicción acertada. */
export const PICK_WIN_POINTS = 50;

export interface PredictionStatus {
  /** Predicciones hechas hoy. */
  picksToday: number;
  /** Torneos creados hoy por el usuario. */
  tournamentsToday: number;
  /** Predicciones acertadas de todos los tiempos. */
  hits: number;
  /** El usuario ya tiene el marco exclusivo de predicción. */
  hasFrame: boolean;
}

export const EMPTY_PREDICTION_STATUS: PredictionStatus = {
  picksToday: 0,
  tournamentsToday: 0,
  hits: 0,
  hasFrame: false,
};

export function picksLeft(status: PredictionStatus): number {
  return Math.max(0, DAILY_PICK_LIMIT - Math.max(0, status.picksToday));
}

export function tournamentsLeft(status: PredictionStatus): number {
  return Math.max(0, DAILY_TOURNAMENT_LIMIT - Math.max(0, status.tournamentsToday));
}

/** Puede predecir si le queda cupo o si ya había votado en ese torneo. */
export function canPickToday(status: PredictionStatus, alreadyPicked: boolean): boolean {
  return alreadyPicked || picksLeft(status) > 0;
}

function asCount(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
}

/** Limpia la respuesta del servidor; si llega rara, deja todo a cero. */
export function parsePredictionStatus(raw: unknown): PredictionStatus {
  if (!raw || typeof raw !== "object") return { ...EMPTY_PREDICTION_STATUS };
  const row = raw as Record<string, unknown>;
  return {
    picksToday: asCount(row.predicciones_hoy),
    tournamentsToday: asCount(row.torneos_hoy),
    hits: asCount(row.aciertos),
    hasFrame: row.marco === true,
  };
}

export async function fetchPredictionStatus(): Promise<PredictionStatus> {
  if (!supabase) return { ...EMPTY_PREDICTION_STATUS };

  const user = await getCurrentUser();
  if (!user) return { ...EMPTY_PREDICTION_STATUS };

  const { data, error } = await supabase.rpc("prediction_status");
  if (error || !data) {
    if (error) console.error("[predicciones] No se pudo leer el estado:", error.message);
    return { ...EMPTY_PREDICTION_STATUS };
  }

  return parsePredictionStatus(data);
}

/** Marcos exclusivos ya ganados; se cachean en `profileStyle` para la galería. */
export async function fetchEarnedFrames(): Promise<string[]> {
  if (!supabase) return [];

  const user = await getCurrentUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("profile_unlocks")
    .select("id")
    .eq("usuario_id", user.id);

  if (error || !data) return [];
  return (data as Array<{ id: string }>).map((row) => row.id);
}

/** Carga los marcos ganados y los deja listos para `frameUnlocked`. */
export async function loadEarnedFrames(): Promise<string[]> {
  const ids = await fetchEarnedFrames();
  setEarnedFrames(ids);
  return ids;
}
