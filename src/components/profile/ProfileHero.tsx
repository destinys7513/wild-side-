import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { User } from "lucide-react";
import { moodLabel, type ProfileMood } from "@/lib/profileMood";
import { useI18n } from "@/lib/i18n";
import BannerDecoration from "./BannerDecoration";
import ProfileBanner from "./ProfileBanner";
import ProfileFrame from "./ProfileFrame";
import {
  DEFAULT_PROFILE_STYLE,
  hexToHslTriplet,
  motionSpec,
  resolveAccent,
  unlockedFrame,
  withAlpha,
  type ProfileStyle,
} from "@/lib/profileStyle";

type ProfileHeroProps = {
  username: string;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
  /** Galería de fondos: se alternan con un fundido suave. */
  bannerUrls?: readonly string[];
  bio?: string | null;
  /** Título desbloqueado que se muestra bajo el nombre. */
  title?: string | null;
  /** Línea de estado corta, en una burbuja junto al título. */
  status?: string | null;
  /** Emoji de ánimo que acompaña al nombre. */
  mood?: ProfileMood | null;
  /** Color derivado del nombre; el estilo puede sobrescribirlo. */
  accent: string;
  /** Puntos del hub, para desbloquear marcos. */
  points?: number;
  profileStyle?: ProfileStyle;
  /** Detiene el movimiento del banner y del avatar (diálogos encima). */
  paused?: boolean;
  subtitle?: ReactNode;
  badges?: ReactNode;
  actions?: ReactNode;
};

/**
 * Cabecera de perfil reutilizada por la vista propia y la pública.
 *
 * El banner cubre toda la tarjeta y el contenido va encima. El marco, la forma
 * del avatar, el tema, el acento y el movimiento llegan del perfil guardado.
 */
export default function ProfileHero({
  username,
  avatarUrl,
  bannerUrl,
  bannerUrls,
  bio,
  title,
  status,
  mood,
  accent: accentFallback,
  points = 0,
  profileStyle,
  paused = false,
  subtitle,
  badges,
  actions,
}: ProfileHeroProps) {
  const { t, lang } = useI18n();
  const style = profileStyle ?? DEFAULT_PROFILE_STYLE;
  const accent = resolveAccent(style.accent, accentFallback);
  const banners = (bannerUrls && bannerUrls.length > 0 ? bannerUrls : bannerUrl ? [bannerUrl] : []).filter(
    (src): src is string => typeof src === "string" && src.length > 0
  );
  const [bannerIndex, setBannerIndex] = useState(0);
  // "Quieto" es el único interruptor: con él la galería se queda en el primer
  // fondo, igual que el zoom del banner.
  const rotating = banners.length > 1 && !paused && style.motion !== "off";
  const activeBanner = banners[bannerIndex % Math.max(banners.length, 1)] ?? null;

  useEffect(() => {
    setBannerIndex(0);
  }, [banners.join("|")]);

  useEffect(() => {
    if (!rotating) {
      setBannerIndex(0);
      return;
    }
    const timer = window.setInterval(() => {
      setBannerIndex((current) => (current + 1) % banners.length);
    }, 8000);
    return () => window.clearInterval(timer);
  }, [rotating, banners.length]);

  // El siguiente fondo se descarga antes del cambio para que el fundido no
  // enseñe un hueco.
  useEffect(() => {
    if (!rotating) return;
    const next = banners[(bannerIndex + 1) % banners.length];
    if (!next || /^data:video\//i.test(next)) return;
    const image = new Image();
    image.src = next;
  }, [rotating, bannerIndex, banners.length]);
  const frame = unlockedFrame(style.frame, points);
  const avatarMotion = motionSpec(style.motion);
  const avatarAnimates = !paused && style.motion !== "off";
  const themeClass =
    style.theme === "glass"
      ? "surface surface-glow"
      : style.theme === "neon"
        ? "border bg-[#070D22]"
        : "border border-white/10 bg-[#0F1832]";

  const themeStyle =
    style.theme === "glass"
      ? { "--glow": hexToHslTriplet(accent) }
      : style.theme === "neon"
        ? {
            borderColor: withAlpha(accent, 0.45),
            boxShadow: `0 0 0 1px ${withAlpha(accent, 0.18)}, 0 34px 80px -46px ${accent}, inset 0 1px 0 rgba(255,255,255,0.07)`,
          }
        : { boxShadow: "0 24px 48px -40px rgba(0, 0, 0, 0.9)" };

  return (
    <div className="relative mb-6" data-theme={style.theme} data-testid="profile-hero-shell">
      {/* Aura ambiental con el color del perfil, detrás de la tarjeta.
          Estática: animar una capa de este tamaño (con o sin blur) recortaba
          los FPS en equipos sin aceleración gráfica y no aportaba nada. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-2 z-0 rounded-[36px] sm:-inset-6"
        style={{
          background: `radial-gradient(58% 68% at 50% 6%, ${withAlpha(accent, 0.34)}, ${withAlpha(
            accent,
            0.14
          )} 42%, transparent 74%)`,
        }}
      />

      <section
        className={`relative z-10 overflow-hidden rounded-2xl ${themeClass}`}
        style={themeStyle as React.CSSProperties}
        data-testid="profile-hero"
      >
        {activeBanner && (
          <div
            key={activeBanner}
            className={`absolute inset-0 ${rotating ? "pl-banner-in" : ""}`}
            data-banner-index={bannerIndex}
          >
            <ProfileBanner src={activeBanner} motion={style.motion} paused={paused} />
          </div>
        )}
        {/* Velo sobre toda la tarjeta: la imagen cubre el rectángulo completo y el
            texto y los botones quedan encima, siempre legibles. */}
        {activeBanner && (
          <div
            className={[
              "pointer-events-none absolute inset-0",
              style.theme === "minimal"
                ? "bg-gradient-to-t from-[#0B142E] via-[#0B142E]/62 to-[#0B142E]/18"
                : "bg-gradient-to-t from-[#0B142E] via-[#0B142E]/55 to-[#0B142E]/10",
            ].join(" ")}
          />
        )}

        {/* Decoración del banner: encima del velo para que se vea y debajo del
            contenido para no tapar el texto. */}
        <BannerDecoration decor={style.bannerDecor} accent={accent} still={paused} />

        <div
          className="relative h-40 w-full sm:h-52"
          style={
            activeBanner
              ? undefined
              : {
                  background: `radial-gradient(120% 150% at 18% 0%, ${withAlpha(accent, 0.24)}, rgba(11,20,46,0.9) 62%), linear-gradient(120deg, #0B142E, #121A38)`,
                }
          }
        />

        <div className="relative px-5 pb-5 sm:px-6">
          <div className="-mt-12 flex flex-col gap-4 sm:-mt-14 sm:flex-row sm:items-end">
            <div className="relative flex-none">
              {/* Halo del avatar con el acento del perfil; late salvo en «Quieto». */}
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute -inset-2.5 rounded-full blur-lg ${avatarAnimates ? "pl-avatar-aura" : ""}`}
                style={{ background: withAlpha(accent, 0.55), opacity: 0.5 }}
              />
              <ProfileFrame
                frame={frame}
                shape={style.shape}
                accent={accent}
                className="relative h-24 w-24 sm:h-28 sm:w-28"
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={`Foto de ${username}`}
                    className={
                      avatarAnimates
                        ? "pl-avatar-zoom h-full w-full object-cover"
                        : "h-full w-full object-cover"
                    }
                    style={
                      avatarAnimates
                        ? ({
                            "--pl-av-duration": `${avatarMotion.durationSeconds + 6}s`,
                            "--pl-av-scale": String(1 + (avatarMotion.scale - 1) * 0.8),
                          } as CSSProperties)
                        : undefined
                    }
                  />
                ) : (
                  <span
                    className="flex h-full w-full items-center justify-center text-3xl font-black"
                    style={{
                      background: `radial-gradient(circle at 30% 25%, ${withAlpha(accent, 0.33)}, ${withAlpha(accent, 0.08)} 70%)`,
                      color: accent,
                    }}
                  >
                    {username ? username.slice(0, 1).toUpperCase() : <User className="h-8 w-8" />}
                  </span>
                )}
              </ProfileFrame>
            </div>

            <div className="min-w-0 flex-1 sm:pb-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="h-display truncate text-2xl font-bold text-white">{username}</h1>
                {mood && (
                  <span
                    className="text-xl leading-none"
                    title={moodLabel(mood, lang)}
                    aria-label={t("profile.moodAria", { name: moodLabel(mood, lang) })}
                    data-testid="profile-mood"
                  >
                    {mood.emoji}
                  </span>
                )}
              </div>
              {(title || status) && (
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  {title && (
                    <span
                      className="rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em]"
                      style={{
                        color: accent,
                        borderColor: withAlpha(accent, 0.45),
                        background: withAlpha(accent, 0.12),
                      }}
                      data-testid="profile-title"
                    >
                      {title}
                    </span>
                  )}
                  {status && (
                    <span
                      className="max-w-full truncate rounded-full bg-white/[0.07] px-2.5 py-0.5 text-[11px] text-[#C7D3F5]"
                      title={status}
                      data-testid="profile-status"
                    >
                      {status}
                    </span>
                  )}
                </div>
              )}
              {/* Rango, nivel y admin en una línea pequeña: informan sin tapar el banner. */}
              {badges && <div className="pl-badges mt-1.5">{badges}</div>}
              {bio ? (
                <p className="mt-1 max-w-xl text-sm leading-relaxed text-[#AABAEA]" data-testid="profile-bio">
                  {bio}
                </p>
              ) : null}
              {subtitle && <div className="mt-1.5 text-sm text-[#9FAEDC]">{subtitle}</div>}
            </div>

            {actions && <div className="flex flex-wrap items-center gap-2 sm:pb-1">{actions}</div>}
          </div>
        </div>
      </section>
    </div>
  );
}
