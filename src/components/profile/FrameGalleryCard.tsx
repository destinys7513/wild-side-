import { CheckCircle, Lock } from "lucide-react";
import ProfileFrame from "./ProfileFrame";
import {
  frameProgress,
  frameUnlocked,
  pointsToUnlock,
  withAlpha,
  type FrameOption,
} from "@/lib/profileStyle";
import { useI18n } from "@/lib/i18n";

type FrameGalleryCardProps = {
  frame: FrameOption;
  points: number;
  accent: string;
  username?: string | null;
  avatarUrl?: string | null;
  loggedIn?: boolean;
  onPreview: (frame: FrameOption) => void;
};

/**
 * Tarjeta de la galería de marcos.
 *
 * La vista previa usa la foto real del usuario también en los marcos
 * bloqueados (en gris), para que se vea cómo quedaría antes de desbloquearlo.
 */
export default function FrameGalleryCard({
  frame,
  points,
  accent,
  username,
  avatarUrl,
  loggedIn = false,
  onPreview,
}:
  FrameGalleryCardProps) {
  const { t, lang } = useI18n();
  const locale = lang === "es" ? "es-ES" : "en-GB";
  const label = lang === "en" ? frame.labelEn ?? frame.label : frame.label;
  const hint = lang === "en" ? frame.hintEn ?? frame.hint : frame.hint;
  const unlocked = frameUnlocked(frame.id, points);
  const progress = frameProgress(points, frame.minPoints);
  const missing = pointsToUnlock(frame.id, points);
  const exclusive = !!frame.requires;

  return (
    <button
      type="button"
      onClick={() => onPreview(frame)}
      aria-haspopup="dialog"
      aria-label={`Previsualizar el marco ${frame.label}`}
      data-testid={`frame-card-${frame.id}`}
      data-unlocked={unlocked ? "true" : "false"}
      className={`surface flex w-full flex-col rounded-xl border p-4 text-center transition-colors hover:border-primary/45 ${
        unlocked ? "border-primary/25" : "border-white/10"
      }`}
    >
      <div className="mx-auto mb-3 w-fit">
        {/* Los marcos bloqueados se pintan quietos: la galería tiene muchos
            y no conviene animar todos a la vez. */}
        <ProfileFrame
          frame={frame.id}
          shape="squircle"
          accent={accent}
          still={!unlocked}
          className={unlocked ? "h-14 w-14" : "h-14 w-14 opacity-45 grayscale"}
        >
          {avatarUrl ? (
            <img src={avatarUrl} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
          ) : (
            <span
              className="flex h-full w-full items-center justify-center text-xs font-bold"
              style={{
                background: `radial-gradient(circle at 30% 25%, ${withAlpha(accent, 0.35)}, ${withAlpha(accent, 0.1)} 70%)`,
                color: accent,
              }}
            >
              {(username ?? "?").slice(0, 1).toUpperCase()}
            </span>
          )}
        </ProfileFrame>
      </div>
      <div className="text-sm font-semibold text-white">{label}</div>
      <div className="mt-0.5 line-clamp-2 text-[11px] text-[#8593BF]">{hint}</div>
      <div className="mt-auto pt-2">
        {unlocked ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
            <CheckCircle className="h-3 w-3" /> {t("style.unlocked")}
          </span>
        ) : exclusive ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FDE68A]">
            <Lock className="h-3 w-3" /> {t("style.exclusive")}
          </span>
        ) : (
          <>
            <div className="h-1.5 overflow-hidden rounded-full bg-[#080F2A] ring-1 ring-white/[0.06]">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="mt-1 flex items-center justify-center gap-1 text-[11px] text-[#8593BF]">
              <Lock className="h-3 w-3" />
              {loggedIn
                ? t("profile.missing", { count: missing.toLocaleString(locale) })
                : `${frame.minPoints.toLocaleString(locale)} pts`}
            </div>
          </>
        )}
      </div>
    </button>
  );
}
