import { useEffect, useState, type ReactNode } from "react";
import { Link, useParams } from "wouter";
import {
  ArrowLeft, CalendarDays, Globe, Shield, Star, Swords, Target, TrendingUp, Trophy, Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/visual/Decor";
import ProfileHero from "@/components/profile/ProfileHero";
import { setPageMeta } from "@/lib/seo";
import { getProfileByUsername, type Profile } from "@/lib/auth";
import { authorColor } from "@/lib/authorColors";
import { useAppAuth } from "@/contexts/AuthContext";
import { calcularNivel, nivelName } from "@/lib/levels";
import { mergeProfileStyle, readLocalStyle, resolveProfileStyle } from "@/lib/profileStyle";
import { resolveProfileLayoutState, type ProfileModuleId } from "@/lib/profileLayout";
import { effectiveProfileTitle, profileTitleLabel } from "@/lib/profileTitles";
import ProfileBadges from "@/components/profile/ProfileBadges";
import RankBadge from "@/components/profile/RankBadge";
import { profileMood } from "@/lib/profileMood";
import { useI18n } from "@/lib/i18n";

/** Perfil de otro miembro del hub, enlazable desde la clasificación y el buscador. */
export default function PerfilPublico() {
  const params = useParams<{ username?: string }>();
  const username = decodeURIComponent(params.username ?? "");
  const { user } = useAppAuth();
  const { t, lang } = useI18n();
  const locale = lang === "es" ? "es-ES" : "en-GB";
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setPageMeta(
      t("pp.seoTitle", { name: username || t("pp.member") }),
      t("pp.seoDesc", { name: username || t("pp.member") })
    );
  }, [username, lang, t]);

  useEffect(() => {
    let active = true;
    if (!user || !username) {
      setLoading(false);
      return;
    }

    void getProfileByUsername(username)
      .then((data) => {
        if (active) setProfile(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user, username]);

  if (!user) {
    return (
      <div className="min-h-screen pt-24 pb-16">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="surface mt-10 rounded-2xl p-10 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/[0.06] ring-1 ring-white/10">
              <Shield className="h-6 w-6 text-[#B9C6EE]" />
            </div>
            <h1 className="text-xl font-bold text-white">{t("pp.loginTitle")}</h1>
            <p className="mt-2 text-sm text-[#9FAEDC]">{t("pp.loginHint")}</p>
            <Link href="/login">
              <Button className="mt-6 bg-primary text-white hover:bg-primary/90">{t("nav.login")}</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen pt-24 pb-16">
        <div className="mx-auto max-w-5xl space-y-4 px-4 sm:px-6 lg:px-8">
          <Skeleton className="h-64 w-full rounded-2xl" />
          <Skeleton className="h-40 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen pt-24 pb-16">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="surface mt-10 rounded-2xl p-10 text-center">
            <p className="text-lg font-semibold text-white">{t("pp.notFound", { name: username })}</p>
            <p className="mt-1 text-sm text-[#9FAEDC]">{t("pp.notFoundHint")}</p>
            <Link href="/puntos">
              <Button variant="outline" className="mt-6 border-white/15 text-[#C7D3F5]">
                {t("pp.seeRanking")}
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const accent = authorColor(profile.username);
  const nivel = calcularNivel(profile.puntosTotales);
  const levelLabel = nivelName(nivel.nivel, lang);
  const rango = profile.rango ?? t("profile.unranked");
  const victorias = profile.victorias ?? 0;
  const derrotas = profile.derrotas ?? 0;
  const total = victorias + derrotas;
  const winrate = total > 0 ? Math.round((victorias / total) * 100) : null;
  const isMe = user.username.toLowerCase() === profile.username.toLowerCase();
  // Quien mira su propio perfil ve también el estilo guardado en este dispositivo
  // mientras la base de datos no tenga las columnas nuevas.
  const profileStyle = isMe
    ? mergeProfileStyle(
        {
          frame: profile.frameId,
          shape: profile.avatarShape,
          theme: profile.cardTheme,
          accent: profile.accentColor,
          motion: profile.bannerMotion,
          bannerDecor: profile.bannerDecor,
        },
        readLocalStyle(profile.id)
      )
    : resolveProfileStyle({
        frame: profile.frameId,
        shape: profile.avatarShape,
        theme: profile.cardTheme,
        accent: profile.accentColor,
        motion: profile.bannerMotion,
        bannerDecor: profile.bannerDecor,
      });

  // El orden y las secciones ocultas que eligió el dueño se respetan aquí.
  const layoutState = resolveProfileLayoutState(profile.profileLayout);
  const visibleModules = layoutState.order.filter((id) => !layoutState.hidden.includes(id));

  // El título solo se pinta si el hito sigue cumplido.
  const titleLabel = profileTitleLabel(
    effectiveProfileTitle(profile.titleId, {
      points: profile.puntosTotales,
      wins: victorias,
      games: profile.partidas ?? 0,
      memberSince: profile.createdAt,
      isAdmin: profile.role === "admin",
    }),
    lang
  );
  const modules: Record<ProfileModuleId, ReactNode> = {
    stats: (
      <div className="surface h-full rounded-xl p-4 ring-1 ring-white/[0.06]">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            { label: t("pp.kda"), value: profile.kda ?? "—", icon: Target, color: "text-yellow-400" },
            { label: t("pp.wins"), value: profile.winrate != null ? `${profile.winrate}%` : "—", icon: TrendingUp, color: "text-green-400" },
            { label: t("pp.games"), value: profile.partidas != null ? String(profile.partidas) : "—", icon: Zap, color: "text-blue-400" },
            { label: t("pp.points"), value: profile.puntosTotales.toLocaleString(locale), icon: Star, color: "text-[#C7A6FF]" },
          ].map((stat) => (
            <div key={stat.label} className="surface rounded-xl p-4 text-center ring-1 ring-white/[0.06]">
              <span className="mx-auto mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.06] ring-1 ring-white/10">
                <stat.icon className={`h-4 w-4 ${stat.color}`} />
              </span>
              <div className={`text-lg font-bold tabular-nums ${stat.color}`}>{stat.value}</div>
              <div className="label mt-1">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>
    ),
    rendimiento: (
      <div className="surface h-full rounded-xl p-6">
        <h2 className="mb-4 text-white font-semibold">{t("pp.performance")}</h2>
        {winrate === null ? (
          <p className="py-8 text-center text-sm text-[#95A4D2]">{t("pp.noGames")}</p>
        ) : (
          <>
            <div className="mb-2 flex items-end justify-between">
              <div className="text-3xl font-black tabular-nums text-white">{winrate}%</div>
              <div className="text-sm text-[#9FAEDC]">
                {t("pp.record", { wins: victorias, losses: derrotas })}
              </div>
            </div>
            <div className="flex h-3 overflow-hidden rounded-full bg-red-500/30 ring-1 ring-white/[0.06]">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-green-400"
                style={{ width: `${winrate}%` }}
              />
            </div>
          </>
        )}
      </div>
    ),
    cuenta: (
      <div className="surface h-full rounded-xl p-6">
        <h2 className="mb-4 text-white font-semibold">{t("pp.progress")}</h2>
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Star className="h-4 w-4 text-primary" />
            <span className="text-sm font-medium text-white">
              {profile.puntosTotales.toLocaleString(locale)} pts
            </span>
            <RankBadge points={profile.puntosTotales} />
          </div>
          {nivel.siguienteNivel && (
            <span className="text-xs text-[#8E9DCB]">{t("pp.missing", { count: nivel.puntosParaSiguiente })}</span>
          )}
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-[#080F2A] ring-1 ring-white/[0.06]">
          <div
            className="h-full rounded-full bg-primary"
            style={{ width: `${nivel.progreso}%` }}
          />
        </div>
        <p className="mt-4 flex items-center gap-1.5 text-xs text-[#8593BF]">
          <Swords className="h-3 w-3" />
          {t("pp.pointsHint")}
        </p>
      </div>
    ),
  };

  return (
    <div className="min-h-screen pt-24 pb-16">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <Link href="/puntos">
          <span className="mb-4 inline-flex cursor-pointer items-center gap-1.5 text-sm text-[#9FAEDC] transition-colors hover:text-white">
            <ArrowLeft className="h-4 w-4" />
            {t("pp.back")}
          </span>
        </Link>

        <ProfileHero
          username={profile.username}
          avatarUrl={profile.avatarUrl}
          bannerUrl={profile.bannerUrl}
          bannerUrls={[profile.bannerUrl, ...profile.bannerGallery].filter(
            (src): src is string => Boolean(src)
          )}
          bio={profile.bio}
          title={titleLabel}
          status={profile.statusLine}
          mood={profileMood(profile.moodId)}
          accent={accent}
          points={profile.puntosTotales}
          profileStyle={profileStyle}
          badges={
            <ProfileBadges
              items={[
                { icon: Trophy, label: rango, tone: "rank" },
                { icon: Star, label: levelLabel, tone: "level" },
                ...(profile.role === "admin"
                  ? [{ icon: Shield, label: "Admin", tone: "admin" as const }]
                  : []),
              ]}
            />
          }
          subtitle={
            <span className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5" />
                {profile.servidor ?? t("pp.noServer")}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5" />
                {t("pp.memberSince", {
                  date: new Date(profile.createdAt).toLocaleDateString(locale, {
                    month: "long",
                    year: "numeric",
                  }),
                })}
              </span>
            </span>
          }
          actions={
            <>
              {isMe && (
                <Link href="/perfil">
                  <Button size="sm" className="bg-primary text-white hover:bg-primary/90">
                    {t("pp.edit")}
                  </Button>
                </Link>
              )}
              {profile.tagWildRift && (
                <span className="rounded-lg border border-white/10 bg-[#080F2A]/70 px-3 py-1.5 font-mono text-xs text-[#C7D3F5]">
                  {profile.tagWildRift}
                </span>
              )}
            </>
          }
        />

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {visibleModules.map((id, index) => (
            <div key={id} className={`min-w-0 ${index === 0 ? "lg:col-span-2" : ""}`}>
              {modules[id]}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
