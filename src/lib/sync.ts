import { supabase } from "./supabase";

/** Resumen de una sección dentro de una pasada del bot. */
export interface SyncSection {
  created?: string[];
  updated?: string[];
  stale?: number[];
  skipped?: boolean;
}

export interface SyncRun {
  runAt: string;
  durationMs: number;
  ok: boolean;
  source: string;
  error: string | null;
  sections: Record<string, SyncSection>;
}

export interface SyncStatus {
  last: SyncRun | null;
  recent: Omit<SyncRun, "sections">[];
  /** true si la última pasada tiene más de 48 horas (o no hay ninguna). */
  stale: boolean;
}

interface RawRun {
  run_at?: string;
  duration_ms?: number;
  ok?: boolean;
  source?: string;
  error?: string | null;
  sections?: Record<string, SyncSection>;
}

function toRun(row: RawRun): SyncRun {
  return {
    runAt: row.run_at ?? "",
    durationMs: row.duration_ms ?? 0,
    ok: row.ok !== false,
    source: row.source ?? "local",
    error: row.error ?? null,
    sections: row.sections ?? {},
  };
}

/** Última pasada del bot y aviso de si está parado. Exige sesión de admin. */
export async function fetchSyncStatus(): Promise<SyncStatus | null> {
  if (!supabase) return null;

  const { data, error } = await supabase.rpc("sync_status");
  if (error || !data) {
    if (error) console.error("[sync] No se pudo leer el estado:", error.message);
    return null;
  }

  const payload = data as { last?: RawRun | null; recent?: RawRun[]; stale?: boolean };
  return {
    last: payload.last ? toRun(payload.last) : null,
    recent: (payload.recent ?? []).map(toRun),
    stale: payload.stale !== false,
  };
}

/** Código y mensaje que devolvió la función Edge, si se pueden leer. */
async function functionError(error: unknown): Promise<{ status: number; detail: string | null }> {
  const context = (error as { context?: Response })?.context;
  if (!context || typeof context.clone !== "function") return { status: 0, detail: null };

  let detail: string | null = null;
  try {
    const body = (await context.clone().json()) as { error?: string; message?: string };
    detail = body?.error ?? body?.message ?? null;
  } catch {
    /* la respuesta no era JSON */
  }
  return { status: context.status, detail };
}

/**
 * Pide una pasada ahora mismo. La función Edge `sync-now` lanza el workflow de
 * GitHub, que ejecuta el mismo script que el cron.
 */
export async function requestSync(): Promise<{ ok: boolean; message: string }> {
  if (!supabase) {
    return { ok: false, message: "Faltan las claves de Supabase." };
  }

  const { data, error } = await supabase.functions.invoke("sync-now", { body: {} });
  if (error) {
    const { status, detail } = await functionError(error);
    if (status === 404) {
      return {
        ok: false,
        message:
          "La función «sync-now» no está publicada. Despliégala desde el panel de Supabase o con la CLI y vuelve a probar.",
      };
    }
    if (detail) return { ok: false, message: detail };
    return {
      ok: false,
      message: "No se pudo lanzar la sincronización. Revisa los secretos de la función.",
    };
  }

  const payload = data as { ok?: boolean; error?: string; message?: string } | null;
  return {
    ok: payload?.ok === true,
    message:
      payload?.message ??
      payload?.error ??
      (payload?.ok === false ? "No se pudo lanzar la sincronización." : "Sincronización lanzada."),
  };
}
