import { Clock } from "lucide-react";
import { useI18n } from "@/lib/i18n";

/** Aviso de cuándo se actualizaron los datos que se están viendo. */
export default function Freshness({
  date,
  label = "Meta",
  className = "",
}: {
  date?: string | null;
  label?: string;
  className?: string;
}) {
  const { lang } = useI18n();
  if (!date) return null;

  const parsed = new Date(`${date}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return null;

  const days = Math.floor((Date.now() - parsed.getTime()) / (24 * 60 * 60 * 1000));
  const locale = lang === "es" ? "es-ES" : "en-GB";

  const when =
    lang === "es"
      ? days <= 0
        ? "hoy"
        : days === 1
          ? "ayer"
          : days < 30
            ? `hace ${days} días`
            : `el ${parsed.toLocaleDateString(locale)}`
      : days <= 0
        ? "today"
        : days === 1
          ? "yesterday"
          : days < 30
            ? `${days} days ago`
            : `on ${parsed.toLocaleDateString(locale)}`;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] text-[#AABAEA] ${className}`}
      title={`${label} · ${lang === "es" ? "actualizado" : "updated"} ${when}`}
    >
      <Clock className="h-3 w-3" />
      {lang === "es" ? "Actualizado" : "Updated"} {when}
    </span>
  );
}
