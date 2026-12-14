import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle, Clock, RotateCcw, Server, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fetchSyncStatus, requestSync, type SyncRun, type SyncStatus } from "@/lib/sync";

const SECTION_LABEL: Record<string, string> = {
  patches: "Parches",
  events: "Eventos",
  champions: "Campeones",
  items: "Objetos",
  runes: "Runas",
};

function relative(iso: string): string {
  const time = new Date(iso).getTime();
  if (!time) return "sin datos";
  const minutes = Math.round((Date.now() - time) / 60000);
  if (minutes < 1) return "hace menos de un minuto";
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.round(hours / 24);
  return `hace ${days} día${days === 1 ? "" : "s"}`;
}

function counts(run: SyncRun) {
  let created = 0;
  let updated = 0;
  let removed = 0;
  for (const section of Object.values(run.sections ?? {})) {
    created += section.created?.length ?? 0;
    updated += section.updated?.length ?? 0;
    removed += section.stale?.length ?? 0;
  }
  return { created, updated, removed };
}

export default function SyncPanel() {
  const [status, setStatus] = useState<SyncStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const next = await fetchSyncStatus();
      setStatus(next);
      if (!next) {
        setError("No se pudo leer el estado. Ejecuta supabase/sync-runs.sql.");
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleSync() {
    setBusy(true);
    setMessage("");
    setError("");
    const result = await requestSync();
    setBusy(false);
    if (result.ok) {
      setMessage(result.message);
      window.setTimeout(() => void load(), 20000);
    } else {
      setError(result.message);
    }
  }

  const last = status?.last ?? null;
  const totals = last ? counts(last) : { created: 0, updated: 0, removed: 0 };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-white font-semibold">Sincronización con Wild Rift</h2>
          <p className="text-[#95A4D2] text-xs mt-0.5">
            El bot revisa la web oficial a diario y guarda lo que cambie.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void load()}
            className="text-[#B9C6EE] h-8"
            data-testid="sync-refresh"
          >
            <RotateCcw className="w-3.5 h-3.5 mr-1" />
            Recargar
          </Button>
          <Button
            size="sm"
            onClick={() => void handleSync()}
            disabled={busy}
            className="bg-primary text-white hover:bg-primary/90 h-8"
            data-testid="sync-now"
          >
            <Server className="w-3.5 h-3.5 mr-1" />
            {busy ? "Lanzando…" : "Sincronizar ahora"}
          </Button>
        </div>
      </div>

      {status?.stale && (
        <div className="flex items-start gap-2 rounded-xl border border-yellow-500/30 bg-yellow-500/5 px-4 py-3 text-yellow-300 text-sm">
          <AlertTriangle className="mt-0.5 h-4 w-4 flex-none" />
          <span>
            La última sincronización tiene más de 48 horas o no hay ninguna. Revisa que el workflow
            de GitHub siga activo y que el secreto del proyecto exista.
          </span>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-[#9FAEDC]">Leyendo…</p>
      ) : last ? (
        <div className="surface rounded-xl border border-white/10 overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b border-white/10 px-4 py-3">
            {last.ok ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-300 text-sm font-medium">
                <CheckCircle className="h-4 w-4" /> Última pasada correcta
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-red-300 text-sm font-medium">
                <XCircle className="h-4 w-4" /> Última pasada con error
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 text-xs text-[#95A4D2]">
              <Clock className="h-3.5 w-3.5" />
              {relative(last.runAt)} · {(last.durationMs / 1000).toFixed(0)} s · {last.source}
            </span>
            <span className="ml-auto text-xs text-[#B9C6EE] tabular-nums">
              {totals.created} nuevos · {totals.updated} actualizados · {totals.removed} retirados
            </span>
          </div>

          {last.error && (
            <p className="border-b border-white/10 bg-red-500/10 px-4 py-2 text-xs text-red-300">
              {last.error}
            </p>
          )}

          <div className="divide-y divide-white/5">
            {Object.entries(last.sections ?? {}).map(([kind, section]) => (
              <div key={kind} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-sm">
                <span className="text-white font-medium">{SECTION_LABEL[kind] ?? kind}</span>
                {section.skipped ? (
                  <span className="text-[#95A4D2] text-xs">sin cambios en la fuente</span>
                ) : (
                  <span className="text-[#95A4D2] text-xs tabular-nums">
                    {section.created?.length ?? 0} nuevos · {section.updated?.length ?? 0}{" "}
                    actualizados · {section.stale?.length ?? 0} retirados
                  </span>
                )}
                {(section.created?.length ?? 0) > 0 && (
                  <span className="w-full truncate text-xs text-[#8E9DCB]">
                    Nuevos: {section.created?.slice(0, 8).join(", ")}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-sm text-[#9FAEDC]">
          Todavía no hay ninguna pasada registrada. Lanza una con «Sincronizar ahora».
        </p>
      )}

      {message && <p className="text-xs text-emerald-300">{message}</p>}
      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/5 px-4 py-3 text-xs text-red-200">
          <p>{error}</p>
          {!status && (
            <ol className="mt-2 list-decimal space-y-1 pl-4 text-[#C7D3F5]">
              <li>Ejecuta `supabase/sync-runs.sql` en el SQL Editor de Supabase.</li>
              <li>Publica la función Edge `sync-now` (README → Sincronización).</li>
            </ol>
          )}
        </div>
      )}

      <div className="surface-quiet rounded-xl px-4 py-3 text-xs leading-relaxed text-[#9FAEDC]">
        <p className="text-white font-medium mb-1">Qué se revisa</p>
        <ul className="space-y-1">
          <li>Parches y eventos: web oficial de Wild Rift, cada día a las 06:00 UTC.</li>
          <li>Campeones: lista oficial; añade los nuevos y retira los que ya no están.</li>
          <li>Objetos y runas: wiki de Wild Rift, porque Riot no publica API de estos datos.</li>
          <li>
            Si la fuente no cambió, no se traduce ni se escribe nada. El botón lanza el mismo
            proceso fuera de horario.
          </li>
        </ul>
      </div>
    </div>
  );
}
