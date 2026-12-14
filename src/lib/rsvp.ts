import { getCurrentUser } from "./auth";
import { supabase } from "./supabase";

export type RsvpStatus = "voy" | "quizas" | "no";

export interface RsvpSummary {
  voy: number;
  quizas: number;
  no: number;
}

const EMPTY: RsvpSummary = { voy: 0, quizas: 0, no: 0 };

/**
 * Resumen de confirmaciones por evento (solo totales, sin exponer quién).
 * Devuelve `null` si la función no está disponible: la página oculta los
 * botones en vez de enseñar contadores que no existen.
 */
export async function fetchRsvpSummaries(
  keys: string[]
): Promise<Record<string, RsvpSummary> | null> {
  if (!supabase || keys.length === 0) return {};

  const { data, error } = await supabase
    .from("event_rsvps")
    .select("event_key, status")
    .in("event_key", keys);

  if (error || !data) return null;

  const summaries: Record<string, RsvpSummary> = {};
  for (const row of data as Array<{ event_key: string; status: RsvpStatus }>) {
    const current = summaries[row.event_key] ?? { ...EMPTY };
    if (row.status === "voy" || row.status === "quizas" || row.status === "no") {
      current[row.status] += 1;
    }
    summaries[row.event_key] = current;
  }
  return summaries;
}

export async function fetchMyRsvps(): Promise<Record<string, RsvpStatus>> {
  if (!supabase) return {};
  const user = await getCurrentUser();
  if (!user) return {};

  const { data, error } = await supabase
    .from("event_rsvps")
    .select("event_key, status")
    .eq("user_id", user.id);

  if (error || !data) return {};

  const mine: Record<string, RsvpStatus> = {};
  for (const row of data as Array<{ event_key: string; status: RsvpStatus }>) {
    mine[row.event_key] = row.status;
  }
  return mine;
}

export async function setRsvp(eventKeyValue: string, status: RsvpStatus): Promise<void> {
  if (!supabase) throw new Error("Las cuentas no están configuradas.");
  const user = await getCurrentUser();
  if (!user) throw new Error("Inicia sesión para confirmar asistencia.");

  const { error } = await supabase
    .from("event_rsvps")
    .upsert(
      { event_key: eventKeyValue, user_id: user.id, status, updated_at: new Date().toISOString() },
      { onConflict: "event_key,user_id" }
    );

  if (error) throw new Error("No se pudo guardar tu asistencia. Prueba de nuevo.");
}

export async function clearRsvp(eventKeyValue: string): Promise<void> {
  if (!supabase) return;
  const user = await getCurrentUser();
  if (!user) return;

  const { error } = await supabase
    .from("event_rsvps")
    .delete()
    .eq("event_key", eventKeyValue)
    .eq("user_id", user.id);

  if (error) throw new Error("No se pudo quitar tu asistencia.");
}
