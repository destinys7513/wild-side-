import type { CSSProperties } from "react";
import { User } from "lucide-react";
import ProfileFrame from "./ProfileFrame";
import { isVideoSource } from "@/lib/profileMedia";
import type { ProfileMood } from "@/lib/profileMood";
import { useI18n } from "@/lib/i18n";
import {
  DEFAULT_PROFILE_STYLE,
  hexToHslTriplet,
  resolveAccent,
  unlockedFrame,
  type ProfileStyle,
} from "@/lib/profileStyle";

type ProfilePreviewCardProps = {
  username: string;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
  bio?: string | null;
  title?: string | null;
  status?: string | null;
  mood?: ProfileMood | null;
  /** Color derivado del nombre; el estilo puede sobrescribirlo. */
  accent: string;
  points?: number;
  style?: ProfileStyle;
};

/**
 * Versión reducida de la cabecera para los ajustes: se actualiza al instante
 * cuando cambias marco, forma, tema, acento o bio, sin tener que cerrar el
 * diálogo para ver el resultado. No anima el banner (el fondo solo se muestra).
 */
export default function ProfilePreviewCard({
  username,
  avatarUrl,
  bannerUrl,
  bio,
  title,
  status,
  mood,
  accent: accentFallback,
  points = 0,
  style = DEFAULT_PROFILE_STYLE,
}: ProfilePreviewCardProps) {
  const { t } = useI18n();
  const label = t("profile.previewLabel");
  const accent = resolveAccent(style.accent, accentFallback);
  const frame = unlockedFrame(style.frame, points);
  const themeClass =
    style.theme === "glass"
      ? "surface surface-glow"
      : style.theme === "neon"
        ? "border bg-[#070D22]"
        : "border border-white/10 bg-[#0F1832]";
  const themeStyle =
    style.theme === "glass"
      ? ({ "--glow": hexToHslTriplet(accent) } as CSSProperties)
      : style.theme === "neon"
        ? ({
            borderColor: accent,
            boxShadow: `0 0 0 1px ${accent}30, 0 18px 40px -30px ${accent}`,
          } as CSSProperties)
        : undefined;

  return (
    <div
      className={`relative overflow-hidden rounded-xl ${themeClass}`}
      style={themeStyle}
      data-theme={style.theme}
      data-testid="profile-preview"
    >
      <div className="relative h-24 sm:h-28">
        {bannerUrl ? (
          isVideoSource(bannerUrl) ? (
            <video
              src={bannerUrl}
              aria-hidden="true"
              muted
              loop
              playsInline
              preload="metadata"
              className="h-full w-full object-cover"
            />
          ) : (
            <img src={bannerUrl} alt="" aria-hidden="true" className="h-full w-full object-cover" />
          )
        ) : (
          <div
            className="h-full w-full"
            style={{
              background: `radial-gradient(120% 150% at 18% 0%, ${accent}3d, rgba(11,20,46,0.9) 62%), linear-gradient(120deg, #0B142E, #121A38)`,
            }}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B142E] via-[#0B142E]/55 to-[#0B142E]/10" />
        <span className="absolute right-2 top-2 rounded-full bg-[#0B142E]/80 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#9FAEDC] backdrop-blur">
          {label}
        </span>
      </div>

      <div className="relative -mt-9 flex items-end gap-3 px-4 pb-3">
        <ProfileFrame frame={frame} shape={style.shape} accent={accent} className="h-16 w-16 flex-none" still>
          {avatarUrl ? (
            <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <span
              className="flex h-full w-full items-center justify-center text-xl font-black"
              style={{
                background: `radial-gradient(circle at 30% 25%, ${accent}54, ${accent}14 70%)`,
                color: accent,
              }}
            >
              {username ? username.slice(0, 1).toUpperCase() : <User className="h-5 w-5" />}
            </span>
          )}
        </ProfileFrame>

        <div className="min-w-0 pb-1">
          <p className="flex items-center gap-1 truncate text-sm font-bold text-white" data-testid="preview-username">
            <span className="truncate">{username}</span>
            {mood && (
              <span className="flex-none text-xs leading-none" title={mood.label}>
                {mood.emoji}
              </span>
            )}
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-1">
            {title && (
              <span
                className="rounded-full border px-1.5 text-[9px] font-semibold uppercase tracking-[0.12em]"
                style={{ color: accent, borderColor: `${accent}73`, background: `${accent}1f` }}
              >
                {title}
              </span>
            )}
            {status && (
              <span className="max-w-[12rem] truncate rounded-full bg-white/[0.07] px-1.5 text-[10px] text-[#C7D3F5]">
                {status}
              </span>
            )}
          </div>
          {bio?.trim() ? (
            <p className="line-clamp-2 text-[11px] leading-snug text-[#AABAEA]" data-testid="preview-bio">
              {bio}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
