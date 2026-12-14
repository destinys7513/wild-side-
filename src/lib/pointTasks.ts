import { supabase } from "./supabase";

/**
 * Tareas que el navegador puede reclamar: las que no dejan rastro en la base
 * (build, me gusta, seguir campeón). Las demás las paga el servidor solo con
 * sus triggers.
 *
 * El valor y el tope viven en la base: una vez al día por tarea. Llamar de más
 * no suma puntos extra.
 */
export type ClaimableTask = "build" | "me-gusta-build" | "seguir-campeon";

/** Suma los puntos de una tarea. Un fallo no rompe la acción que la dispara. */
export async function claimTask(kind: ClaimableTask): Promise<number> {
  if (!supabase) return 0;

  const { data, error } = await supabase.rpc("award_task", { p_kind: kind });
  if (error) return 0;

  return typeof data === "number" ? data : 0;
}
