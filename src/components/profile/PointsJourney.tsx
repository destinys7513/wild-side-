import type { CSSProperties } from "react";
import { useI18n } from "@/lib/i18n";
import { NIVELES, rankAt } from "@/lib/levels";
import RankEmblem from "./RankEmblem";

/** Puntos abreviados para las marcas del camino: 13 000 se lee como 13k. */
function corto(puntos: number): string {
  return puntos >= 1000 ? `${Math.round(puntos / 1000)}k` : String(puntos);
}

/**
 * Camino recorrido: los rangos uno tras otro, con el actual encendido y los
 * que faltan apagados. El rango actual lleva flecha, anillo doble y su nombre
 * en blanco, y el pie del bloque repite «ahora» y «próxima parada» para que no
 * haya que adivinar dónde estás dentro del recorrido.
 */
export default function PointsJourney({ points }: { points: number }) {
  const { t, lang } = useI18n();
  const actual = rankAt(points);
  const index = NIVELES.findIndex((rank) => rank.id === actual.id);
  const siguiente = NIVELES[index + 1] ?? null;
  const faltan = siguiente ? Math.max(0, siguiente.min - points) : 0;
  const nombre = (rank: (typeof NIVELES)[number]) => (lang === "en" ? rank.nameEn : rank.name);

  return (
    <div data-testid="points-journey">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8E9DCB]">
          {t("pt.journey")}
        </span>
        <span className="text-[11px] tabular-nums text-[#8E9DCB]">
          {t("pt.journeyCount", { done: index, total: NIVELES.length })}
        </span>
      </div>

      <div className="overflow-x-auto">
        <div className="flex min-w-[260px] items-start pt-3">
          {NIVELES.map((rank, i) => {
            const logrado = i <= index;
            const esActual = i === index;
            const estiloNodo = {
              borderColor: esActual
                ? rank.color
                : logrado
                  ? `${rank.color}99`
                  : "rgba(255,255,255,0.12)",
              background: logrado
                ? `radial-gradient(circle at 30% 25%, ${rank.color}3d, #0B1230 78%)`
                : "#0A1130",
              color: logrado ? rank.color : "#4A5680",
              boxShadow: esActual
                ? `0 0 0 3px #0A1130, 0 0 0 4px ${rank.color}80, 0 10px 22px -12px ${rank.color}`
                : undefined,
              "--rank-glow": `${rank.color}66`,
            } as CSSProperties;

            return (
              <div key={rank.id} className="relative flex flex-1 flex-col items-center">
                {/* Tramo que une este rango con el anterior. */}
                <span
                  aria-hidden="true"
                  className="absolute top-[15px] h-px bg-white/10"
                  style={{ left: i === 0 ? "50%" : 0, right: i === NIVELES.length - 1 ? "50%" : 0 }}
                />
                {logrado && i > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute right-1/2 top-[15px] h-px"
                    style={{
                      left: 0,
                      background: `linear-gradient(90deg, ${NIVELES[i - 1].color}99, ${rank.color})`,
                    }}
                  />
                )}

                {/* Flecha sobre el rango donde estás. */}
                {esActual && (
                  <span
                    aria-hidden="true"
                    className="absolute top-[7px] h-1.5 w-1.5 rotate-45"
                    style={{ background: rank.color, boxShadow: `0 0 8px ${rank.color}` }}
                  />
                )}

                <span
                  title={nombre(rank)}
                  className={`relative z-10 flex flex-none items-center justify-center rounded-full border transition-colors ${
                    esActual ? "rank-node-current h-9 w-9" : "h-8 w-8"
                  }`}
                  style={estiloNodo}
                >
                  <RankEmblem id={rank.id} className={esActual ? "h-4.5 w-4.5" : "h-4 w-4"} />
                </span>

                <span
                  className={`mt-1.5 hidden text-center text-[9px] leading-tight sm:block ${
                    esActual ? "font-bold text-white" : "tabular-nums text-[#5E6B96]"
                  }`}
                >
                  {esActual ? nombre(rank) : corto(rank.min)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2 rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 py-2 sm:grid-cols-2">
        <div className="min-w-0">
          <div className="text-[10px] uppercase tracking-[0.1em] text-[#8E9DCB]">{t("pt.youAreHere")}</div>
          <div className="mt-0.5 flex items-center gap-1.5">
            <RankEmblem id={actual.id} className="h-3.5 w-3.5 flex-none" style={{ color: actual.color }} />
            <span className="truncate text-xs font-bold text-white">{nombre(actual)}</span>
          </div>
        </div>
        <div className="min-w-0">
          <div className="text-[10px] uppercase tracking-[0.1em] text-[#8E9DCB]">
            {siguiente ? t("pt.nextStopShort") : t("pt.goal")}
          </div>
          {siguiente ? (
            <div className="mt-0.5 flex items-center gap-1.5">
              <RankEmblem id={siguiente.id} className="h-3.5 w-3.5 flex-none" style={{ color: siguiente.color }} />
              <span className="truncate text-xs font-semibold text-[#C7D3F5]">{nombre(siguiente)}</span>
              <span className="ml-auto flex-none text-[11px] tabular-nums text-[#95A4D2]">
                {t("pt.nextStopPoints", { count: faltan })}
              </span>
            </div>
          ) : (
            <div className="mt-0.5 text-xs font-semibold text-white">{t("pt.topRank")}</div>
          )}
        </div>
      </div>
    </div>
  );
}
