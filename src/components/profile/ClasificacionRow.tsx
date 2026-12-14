import { Link } from "wouter";
import { authorColor, authorTint } from "@/lib/authorColors";
import RankBadge from "./RankBadge";
import { moodLabel, profileMood } from "@/lib/profileMood";
import { withAlpha } from "@/lib/profileStyle";
import { useI18n } from "@/lib/i18n";
import type { ClasificacionEntry } from "@/lib/points";

/**
 * Fila de la clasificación con la personalización de cada miembro: foto, ánimo
 * y título del perfil, no solo el nombre.
 *
 * En móvil se oculta la píldora de nivel para que el nombre y el título quepan
 * sin recortes; los puntos siguen siempre visibles.
 */
export default function ClasificacionRow({
  entry,
  isMe = false,
}: {
  entry: ClasificacionEntry;
  isMe?: boolean;
}) {
  const { t, lang } = useI18n();
  const locale = lang === "es" ? "es-ES" : "en-GB";
  const name = entry.username ?? t("profile.anonymous");
  const mood = profileMood(entry.moodId);
  const accent = entry.accentColor ?? authorColor(name);
  const rank = entry.rank;

  return (
    <div
      data-testid={`leaderboard-row-${rank}`}
      className={`flex items-center gap-3 px-4 py-3.5 transition-colors sm:gap-4 sm:px-6 sm:py-4 ${
        isMe ? "bg-primary/10" : rank <= 3 ? "bg-primary/5" : "hover:bg-white/5"
      }`}
    >
      <div
        className={`flex h-9 w-9 flex-none items-center justify-center rounded-full text-sm font-bold tabular-nums ${
          rank === 1
            ? "text-yellow-200 ring-1 ring-yellow-300/50"
            : rank === 2
              ? "text-slate-100 ring-1 ring-slate-300/40"
              : rank === 3
                ? "text-amber-300 ring-1 ring-amber-400/40"
                : "bg-white/5 text-[#9FAEDC]"
        }`}
        style={
          rank === 1
            ? { background: "radial-gradient(circle at 30% 25%, #FACC1555, #FACC1514 70%)" }
            : rank === 2
              ? { background: "radial-gradient(circle at 30% 25%, #E2E8F055, #E2E8F014 70%)" }
              : rank === 3
                ? { background: "radial-gradient(circle at 30% 25%, #B4530955, #B4530914 70%)" }
                : undefined
        }
      >
        {rank}
      </div>

      <Link
        href={`/perfil/${encodeURIComponent(entry.username ?? "")}`}
        className="group flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3"
      >
        <span
          className="relative flex h-9 w-9 flex-none items-center justify-center overflow-hidden rounded-full text-[11px] font-bold uppercase"
          style={{
            background: authorTint(name),
            color: accent,
            boxShadow: `inset 0 0 0 1px ${withAlpha(accent, 0.45)}`,
          }}
          aria-hidden="true"
        >
          {entry.avatarUrl ? (
            <img
              src={entry.avatarUrl}
              alt=""
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
            />
          ) : (
            name.slice(0, 1)
          )}
        </span>

        <span className="block min-w-0">
          <span className="flex min-w-0 items-center gap-1.5 text-sm font-medium">
            <span className="truncate group-hover:underline" style={{ color: authorColor(name) }}>
              {name}
            </span>
            {mood && (
              <span
                className="flex-none text-sm leading-none"
                title={moodLabel(mood, lang)}
                aria-label={t("profile.moodAria", { name: moodLabel(mood, lang) })}
                data-testid={`leaderboard-mood-${rank}`}
              >
                {mood.emoji}
              </span>
            )}
            {isMe && <span className="flex-none text-xs text-primary">(tú)</span>}
          </span>
          {entry.title && (
            <span
              className="mt-0.5 block truncate text-[10px] font-semibold uppercase tracking-[0.14em]"
              style={{ color: accent }}
              title={entry.title}
              data-testid={`leaderboard-title-${rank}`}
            >
              {entry.title}
            </span>
          )}
        </span>
      </Link>

      <RankBadge points={entry.puntosTotales} className="hidden flex-none sm:inline-flex" />
      {/* El número grande es el total, que es el que da el rango. El del mes
          queda debajo, en pequeño, para no confundir las dos cifras. */}
      <div className="flex-none text-right">
        <div className="text-sm font-bold tabular-nums text-white">
          {entry.puntosTotales.toLocaleString(locale)} pts
        </div>
        <div className="text-[10px] tabular-nums text-[#8E9DCB]">
          {t("pt.thisMonth", { count: entry.puntosMensuales.toLocaleString(locale) })}
        </div>
      </div>
    </div>
  );
}
