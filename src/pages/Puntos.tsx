import { useEffect, useState } from "react";
import { Link } from "wouter";
import {
  Zap,
  Trophy,
  CheckCircle,
  Star,
  Gift,
  Lock,
  Flame,
  Sparkles,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CountUp, Skeleton } from "@/components/visual/Decor";
import { setPageMeta } from "@/lib/seo";
import { useAppAuth } from "@/contexts/AuthContext";
import { authorColor } from "@/lib/authorColors";
import { useToast } from "@/hooks/use-toast";
import ClasificacionRow from "@/components/profile/ClasificacionRow";
import FrameGalleryCard from "@/components/profile/FrameGalleryCard";
import FramePreviewDialog from "@/components/profile/FramePreviewDialog";
import { useFrameUnlockNotice } from "@/components/profile/useFrameUnlocks";
import { PROFILE_FRAMES, frameUnlocked, type FrameOption } from "@/lib/profileStyle";
import { NIVELES, nivelName, rankAt, rankRarityLabel } from "@/lib/levels";
import RankEmblem from "@/components/profile/RankEmblem";
import RankTitle from "@/components/profile/RankTitle";
import PointsJourney from "@/components/profile/PointsJourney";
import { useI18n } from "@/lib/i18n";
import { getProfile } from "@/lib/auth";
import { challengeText } from "@/lib/gameTerms";
import {
  fetchUsuarioPuntos,
  fetchRecompensas,
  fetchRetos,
  fetchClasificacion,
  fetchMisCanjes,
  otorgarPuntosDiarios,
  subscribeToPuntos,
  type Canje,
} from "@/lib/points";

/** Portada de recompensa con respaldo, para no mostrar imágenes rotas. */
function RewardMedia({ url, title, affordable }: { url?: string | null; title: string; affordable: boolean }) {
  const { t } = useI18n();
  const [failed, setFailed] = useState(false);
  const showImage = !!url && !failed;
  return (
    <div className="media-frame h-32 bg-gradient-to-br from-[#3A2A6E] to-[#121A38]">
      {showImage ? (
        <img
          src={url}
          alt={title}
          width={480}
          height={192}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.07] ring-1 ring-white/10">
            <Gift className="h-6 w-6 text-[#C7A6FF]" />
          </span>
        </div>
      )}
      {affordable && (
        <span className="chip absolute right-3 top-3 bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-300/30">
          {t("pt.available")}
        </span>
      )}
    </div>
  );
}

/** Dato corto de la tarjeta «Mi Puntuación»: icono, etiqueta y cifra. */
function Stat({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 py-2">
      <Icon className="h-4 w-4 flex-none text-[#8E9DCB]" aria-hidden="true" />
      <div className="min-w-0">
        <div className="truncate text-[10px] uppercase tracking-[0.08em] text-[#8E9DCB]">{label}</div>
        <div className="text-sm font-semibold tabular-nums text-white">{value}</div>
      </div>
    </div>
  );
}

/** Apartados de la tienda: se ve uno cada vez y ninguno se mezcla con otro. */
type PanelId = "journey" | "earn" | "frames" | "shop" | "redeems" | "board";

export default function Puntos() {
  const { t, lang } = useI18n();
  const locale = lang === "es" ? "es-ES" : "en-GB";
  const { user } = useAppAuth();
  const session = user;
  const loggedIn = !!user;
  const { toast } = useToast();
  const [usuario, setUsuario] = useState<Awaited<ReturnType<typeof fetchUsuarioPuntos>> | null>(null);
  const [recompensas, setRecompensas] = useState<Awaited<ReturnType<typeof fetchRecompensas>>>([]);
  const [retos, setRetos] = useState<Awaited<ReturnType<typeof fetchRetos>>>([]);
  const [clasificacion, setClasificacion] = useState<Awaited<ReturnType<typeof fetchClasificacion>>>([]);
  const [misCanjes, setMisCanjes] = useState<Canje[]>([]);
  const [loading, setLoading] = useState(true);
  const [previewFrame, setPreviewFrame] = useState<FrameOption | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  // La página era una lista larga: ahora manda el menú y cada apartado se abre
  // solo. Empieza en «Mi camino», que es lo que se viene a ver.
  const [panel, setPanel] = useState<PanelId>("journey");

  function choosePanel(id: PanelId) {
    setPanel(id);
    // El apartado nuevo se lee desde arriba.
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const panels: { id: PanelId; label: string; icon: LucideIcon }[] = [
    { id: "journey", label: t("pt.panelJourney"), icon: TrendingUp },
    { id: "earn", label: t("pt.panelEarn"), icon: Zap },
    { id: "frames", label: t("pt.panelFrames"), icon: Sparkles },
    { id: "shop", label: t("pt.panelShop"), icon: Gift },
    // «Mis canjes» solo aparece cuando hay algo que enseñar.
    ...(loggedIn && misCanjes.length > 0
      ? [{ id: "redeems" as const, label: t("pt.redeems"), icon: CheckCircle }]
      : []),
    { id: "board", label: t("pt.panelBoard"), icon: Trophy },
  ];

  useFrameUnlockNotice(user?.id, usuario?.puntosTotales ?? 0, !loading && Boolean(usuario));

  // La foto real hace que la vista previa del marco sea fiel.
  useEffect(() => {
    if (!user) {
      setAvatarUrl(null);
      return;
    }
    let active = true;
    void getProfile(user.id)
      .then((profile) => {
        if (active) setAvatarUrl(profile?.avatarUrl ?? null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    setPageMeta(t("pt.seoTitle"), t("pt.seoDesc"));
  }, [lang, t]);

  async function loadData() {
    setLoading(true);
    try {
      if (loggedIn) {
        const awarded = await otorgarPuntosDiarios();
        if (awarded > 0) {
          toast({
            title: t("pt.visitToast", { count: awarded }),
            description: t("pt.visitToastHint"),
          });
        }
      }
      const [u, r, rt, c, mc] = await Promise.all([
        loggedIn ? fetchUsuarioPuntos() : Promise.resolve(null),
        fetchRecompensas(),
        fetchRetos(),
        fetchClasificacion(),
        loggedIn ? fetchMisCanjes() : Promise.resolve([] as Canje[]),
      ]);
      setUsuario(u);
      setRecompensas(r);
      setRetos(rt);
      setClasificacion(c);
      setMisCanjes(mc);
    } catch {
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [loggedIn]);

  /** Repaso silencioso: sin esqueletos y sin volver a sumar la visita del día. */
  async function refreshLive() {
    try {
      const [u, c] = await Promise.all([
        loggedIn ? fetchUsuarioPuntos() : Promise.resolve(null),
        fetchClasificacion(),
      ]);
      setUsuario(u);
      setClasificacion(c);
    } catch {
      // El siguiente aviso o repaso lo vuelve a intentar.
    }
  }

  // Puntos en vivo: Realtime avisa de cada cambio y, como respaldo, la página
  // repasa al volver a la pestaña y cada 30 s. Así el tablón no muestra cifras
  // viejas mientras otros jugadores suman puntos.
  useEffect(() => {
    const stop = subscribeToPuntos(() => void refreshLive());

    const onVisible = () => {
      if (document.visibilityState === "visible") void refreshLive();
    };
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refreshLive();
    }, 30000);

    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      stop();
      window.clearInterval(timer);
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [loggedIn]);

  const puntosTotales = usuario?.puntosTotales ?? 0;
  const puntosMensuales = usuario?.puntosMensuales ?? 0;
  /** Puesto propio en la clasificación; 0 cuando no aparece en el tablón. */
  const puesto =
    loggedIn && user
      ? clasificacion.findIndex((entry) => entry.username === user.username) + 1
      : 0;
  const rangoActual = rankAt(puntosTotales);
  const nivel = usuario?.nivel ?? NIVELES[0].name;
  const progreso = usuario?.progreso ?? 0;
  const siguienteNivel = usuario?.siguienteNivel ?? null;
  const puntosParaSiguiente = usuario?.puntosParaSiguiente ?? 0;
  const siguienteNivelMin = usuario?.siguienteNivelMin ?? null;
  const accent = authorColor(user?.username ?? "");
  const unlockedFrames = PROFILE_FRAMES.filter((frame) => frameUnlocked(frame.id, puntosTotales)).length;

  const retoCards =
    retos.length > 0
      ? retos.map((r) => ({
          label: challengeText(r.titulo, lang),
          desc: challengeText(r.descripcion, lang),
          points: `+${r.puntosRecompensa} pts`,
        }))
      : [{ label: t("pt.dailyTask"), desc: t("pt.dailyTaskHint"), points: "+10 pts" }];

  if (loading) {
    return (
      <div className="min-h-screen pt-24 pb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <Skeleton className="h-10 w-72" />
          <div data-reveal className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Skeleton className="h-32 rounded-2xl" />
            <Skeleton className="h-32 rounded-2xl" />
            <Skeleton className="h-32 rounded-2xl" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <Skeleton className="h-64 rounded-2xl" />
            <Skeleton className="h-64 rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-24 pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="label mb-1.5">{t("pt.kicker")}</p>
            <h1 className="text-3xl font-bold text-white mb-2">{t("pt.title")}</h1>
            <p className="text-[#AABAEA]">{t("pt.subtitle")}</p>
          </div>
          <span className="chip px-3 py-1.5 text-[#C7D3F5]">
            <Flame className="h-3.5 w-3.5 text-amber-300" />
            {t("pt.dailyChip")}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[200px_1fr] lg:items-start">
          {/* Menú de apartados: uno abierto cada vez, sin bajar media página. */}
          <nav
            aria-label={t("pt.panels")}
            data-testid="puntos-menu"
            className="flex flex-wrap gap-1.5 lg:sticky lg:top-24 lg:flex-col lg:flex-nowrap"
          >
            {panels.map((item) => {
              const active = panel === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => choosePanel(item.id)}
                  aria-current={active ? "true" : undefined}
                  data-testid={`puntos-menu-${item.id}`}
                  className={[
                    "flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors",
                    active
                      ? "border-primary/50 bg-primary/15 text-white"
                      : "border-white/10 text-[#B9C6EE] hover:border-white/25 hover:bg-white/5 hover:text-white",
                  ].join(" ")}
                >
                  <item.icon className="h-3.5 w-3.5 flex-none" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="min-w-0">
            <section hidden={panel !== "earn"} data-testid="puntos-panel-earn">
            {/* How to earn points */}
            <div className="mb-10">
              <h2 className="text-white font-semibold text-lg mb-1">{t("pt.how")}</h2>
              <p className="text-[#95A4D2] text-sm mb-5">{t("pt.howHint")}</p>
              {/* Lista compacta: con más tareas, las tarjetas grandes ocupaban media
                  página y había que bajar mucho para ver las demás secciones. */}
              <div data-reveal className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {retoCards.map((item) => (
                  <div
                    key={item.label}
                    data-testid={`point-action-${item.label.toLowerCase().replace(/\s+/g, "-")}`}
                    className="surface flex items-center gap-3 rounded-xl border border-white/10 p-4 transition-all hover:border-white/20"
                  >
                    <div className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Zap className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-white">{item.label}</div>
                      {item.desc && <div className="line-clamp-1 text-xs text-[#95A4D2]">{item.desc}</div>}
                    </div>
                    <div className="flex-none text-sm font-bold text-primary">{item.points}</div>
                  </div>
                ))}
              </div>
            </div>
            </section>

            <section hidden={panel !== "journey"} data-testid="puntos-panel-journey">
            {/* `items-start`: la tarjeta de rangos es más alta y, sin esto, la de al
                lado se estiraba y dejaba un hueco grande vacío. */}
            <div data-reveal className="mb-10 grid grid-cols-1 items-start gap-8 lg:grid-cols-5">
              {/* My Score */}
              <div className="surface rounded-xl border border-white/10 p-6 lg:col-span-2">
                <div className="mb-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-white font-semibold text-lg">{t("pt.mine")}</h2>
                      {loggedIn && (
                        <p className="mt-1 text-[10px] uppercase tracking-[0.14em] text-[#8E9DCB]">
                          {t("pt.currentRank")}
                        </p>
                      )}
                    </div>
                    {loggedIn && (
                      <span className="chip flex-none px-2.5 py-1 text-[11px] text-[#C7D3F5]">
                        <Sparkles className="h-3 w-3 text-[#C7A6FF]" />
                        {rankRarityLabel(rangoActual, lang)}
                      </span>
                    )}
                  </div>
                  {loggedIn && (
                    <RankTitle rank={rangoActual} className="mt-1 block text-2xl font-black tracking-tight" />
                  )}
                </div>

                {loggedIn ? (
                  <>
                    <div className="mb-6 flex items-center gap-5">
                      <div className="relative h-24 w-24 flex-none">
                        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
                          <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="8" />
                          <circle
                            cx="50"
                            cy="50"
                            r="42"
                            fill="none"
                            stroke="url(#puntos-grad)"
                            strokeWidth="8"
                            strokeLinecap="round"
                            strokeDasharray={2 * Math.PI * 42}
                            strokeDashoffset={2 * Math.PI * 42 * (1 - Math.min(100, Math.max(0, progreso)) / 100)}
                            className="transition-[stroke-dashoffset] duration-700"
                          />
                          <defs>
                            <linearGradient id="puntos-grad" x1="0" y1="0" x2="1" y2="1">
                              <stop offset="0%" stopColor="#A78BFA" />
                              <stop offset="100%" stopColor="#6E8FE0" />
                            </linearGradient>
                          </defs>
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center">
                          <Star className="mb-0.5 h-4 w-4 text-[#C7A6FF]" />
                          <span className="text-[11px] font-semibold tabular-nums text-[#C7D3F5]">
                            {Math.round(progreso)}%
                          </span>
                        </div>
                      </div>
                      <div>
                        <div className="text-4xl font-black text-white tabular-nums" data-testid="text-mis-puntos">
                          <CountUp value={puntosTotales} />
                        </div>
                        <div className="text-[#9FAEDC] text-sm">{t("pt.total")}</div>
                        <div className="mt-1 text-[11px] tabular-nums text-[#8E9DCB]">
                          {t("pt.thisMonth", { count: puntosMensuales })}
                        </div>
                      </div>
                    </div>

                    <div className="mb-4">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs text-[#8E9DCB]">{nivelName(nivel, lang)}</span>
                        {siguienteNivelMin !== null && (
                          <span className="text-[#8E9DCB] text-xs">{siguienteNivelMin} pts</span>
                        )}
                      </div>
                      <div className="h-3 overflow-hidden rounded-full bg-[#080F2A] ring-1 ring-white/[0.06]">
                        <div
                          className="relative h-full rounded-full bg-primary transition-all duration-700"
                          style={{ width: `${progreso}%`, boxShadow: "0 0 18px -2px rgba(139,107,232,0.9)" }}
                          data-testid="bar-progreso"
                        >
                          <span className="absolute inset-0 rounded-full bg-[linear-gradient(110deg,transparent_25%,rgba(255,255,255,0.35)_45%,transparent_62%)] opacity-70" />
                        </div>
                      </div>
                      {siguienteNivel && (
                        <div className="text-[#8E9DCB] text-xs mt-2 text-center">
                          {t("pt.toNext", {
                            count: puntosParaSiguiente,
                            level: nivelName(siguienteNivel, lang),
                          })}
                        </div>
                      )}
                    </div>

                    {/* Cuatro cifras de un vistazo: dónde estás, cuánto sumaste
                        este mes y qué llevas desbloqueado. */}
                    <div className="mb-5 grid grid-cols-2 gap-2">
                      <Stat icon={Trophy} label={t("pt.statPosition")} value={puesto > 0 ? `#${puesto}` : "—"} />
                      <Stat
                        icon={TrendingUp}
                        label={t("pt.statMonth")}
                        value={puntosMensuales.toLocaleString(locale)}
                      />
                      <Stat
                        icon={Sparkles}
                        label={t("pt.statFrames")}
                        value={`${unlockedFrames}/${PROFILE_FRAMES.length}`}
                      />
                      <Stat icon={Gift} label={t("pt.statRedeems")} value={String(misCanjes.length)} />
                    </div>

                    <PointsJourney points={puntosTotales} />
                  </>
                ) : (
                  <div className="flex flex-col items-center text-center py-8">
                    <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                      <Lock className="w-7 h-7 text-primary" />
                    </div>
                    <p className="text-white font-medium mb-1">{t("pt.loginTitle")}</p>
                    <p className="text-[#95A4D2] text-sm mb-4">{t("pt.loginHint")}</p>
                    <Link href="/login">
                      <Button className="bg-primary hover:bg-primary/90 text-white" data-testid="link-login-puntos">
                        {t("nav.login")}
                      </Button>
                    </Link>
                  </div>
                )}
              </div>

              {/* Level Badges: más ancho que la tarjeta de al lado, para que el
                  rango y su rareza quepan en una sola línea. */}
              <div className="surface rounded-xl border border-white/10 p-6 lg:col-span-3">
                <h2 className="text-white font-semibold text-lg mb-5">{t("pt.levels")}</h2>
                {/* Dos columnas en pantallas anchas: nueve rangos seguidos hacían una
                    lista muy larga. */}
                <div className="grid gap-3 sm:grid-cols-2">
                  {NIVELES.map((level) => {
                    const isActive = puntosTotales >= level.min;
                    const isCurrent = nivel === level.name;
                    return (
                      <div
                        key={level.id}
                        data-testid={`level-${level.id}`}
                        className={`relative flex items-center gap-4 overflow-hidden rounded-xl border p-3 transition-all ${
                          isCurrent
                            ? "border-white/25 bg-white/[0.08]"
                            : isActive
                              ? "border-white/10 bg-white/5"
                              : "border-white/5"
                        }`}
                      >
                        {/* Filo del color del rango en la tarjeta donde estás. */}
                        {isCurrent && (
                          <span
                            aria-hidden="true"
                            className="absolute bottom-2 left-0 top-2 w-[3px] rounded-full"
                            style={{ background: level.color, boxShadow: `0 0 10px ${level.color}` }}
                          />
                        )}
                        <div
                          className="flex h-11 w-11 flex-none items-center justify-center rounded-full"
                          style={{
                            background: `radial-gradient(circle at 30% 25%, ${level.color}55, ${level.color2}14 70%)`,
                            color: isActive ? level.color : `${level.color}8C`,
                            boxShadow: `inset 0 0 0 1px ${level.color}55, 0 8px 20px -14px ${level.color}`,
                          }}
                          aria-hidden="true"
                        >
                          <RankEmblem id={level.id} className="h-5 w-5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                            <RankTitle
                              rank={level}
                              className={`text-sm font-extrabold tracking-tight ${isActive ? "" : "opacity-55"}`}
                            />
                            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8E9DCB]">
                              {rankRarityLabel(level, lang)}
                            </span>
                          </div>
                          <div className={`mt-1 truncate text-[#95A4D2] text-xs ${isActive ? "" : "opacity-60"}`}>
                            {lang === "en" ? level.mottoEn : level.motto}
                          </div>
                          <div className={`mt-0.5 text-[#8E9DCB] text-[11px] ${isActive ? "" : "opacity-60"}`}>
                            {level.max === Infinity ? `${level.min}+ pts` : `${level.min} – ${level.max} pts`}
                          </div>
                        </div>
                        {isActive && <CheckCircle className="w-4 h-4 text-green-400 flex-none" />}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
            </section>

            <section hidden={panel !== "frames"} data-testid="puntos-panel-frames">
            {/* Marcos de perfil: galería con progreso hacia cada desbloqueo */}
            <div className="mb-10" data-testid="frame-gallery">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-primary" />
                  <h2 className="text-white font-semibold text-lg">{t("pt.frames")}</h2>
                </div>
                <div className="flex items-center gap-3">
                  <span className="chip px-3 py-1 text-[#C7D3F5]" data-testid="frame-gallery-progress">
                    {t("pt.framesProgress", { unlocked: unlockedFrames, total: PROFILE_FRAMES.length })}
                  </span>
                  {loggedIn && (
                    <Link href="/perfil">
                      <span className="cursor-pointer text-xs font-semibold text-primary hover:underline">
                        {t("framePreview.choose")}
                      </span>
                    </Link>
                  )}
                </div>
              </div>
              <p className="mb-5 text-sm text-[#95A4D2]">{t("pt.framesHint")}</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {PROFILE_FRAMES.map((frame) => (
                  <FrameGalleryCard
                    key={frame.id}
                    frame={frame}
                    points={puntosTotales}
                    accent={accent}
                    username={user?.username}
                    avatarUrl={avatarUrl}
                    loggedIn={loggedIn}
                    onPreview={setPreviewFrame}
                  />
                ))}
              </div>
            </div>

            </section>

        <FramePreviewDialog
          frame={previewFrame}
          open={previewFrame !== null}
          onOpenChange={(open) => {
            if (!open) setPreviewFrame(null);
          }}
          points={puntosTotales}
          accent={accent}
          username={user?.username}
          avatarUrl={avatarUrl}
        />

            <section hidden={panel !== "shop"} data-testid="puntos-panel-shop">
            {/* Rewards shop */}
            <div className="mb-10">
              <div className="flex items-center gap-2 mb-2">
                <Gift className="w-5 h-5 text-primary" />
                <h2 className="text-white font-semibold text-lg">{t("pt.shop")}</h2>
              </div>
              <p className="text-[#95A4D2] text-sm mb-5">{t("pt.shopHint")}</p>
              {recompensas.length === 0 ? (
                <div className="surface rounded-xl border border-white/10 py-16 text-center text-[#8E9DCB]">
                  <Gift className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">{t("pt.noRewards")}</p>
                </div>
              ) : (
                <div data-reveal className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {recompensas.map((r) => {
                    const affordable = loggedIn && puntosTotales >= r.costoPuntos;
                    return (
                      <div
                        key={r.id}
                        data-testid={`reward-${r.id}`}
                        className="surface rounded-xl border border-white/10 overflow-hidden flex flex-col"
                      >
                        <RewardMedia url={r.imagenUrl} title={r.titulo} affordable={affordable} />
                        <div className="p-5 flex flex-col flex-1">
                          <div className="text-white font-semibold mb-1">{r.titulo}</div>
                          {r.descripcion && (
                            <div className="text-[#95A4D2] text-sm mb-4 line-clamp-2">{r.descripcion}</div>
                          )}
                          <div className="flex items-center justify-between mt-auto pt-2">
                            <div className="flex items-center gap-1.5 text-primary font-bold">
                              <Star className="w-4 h-4" />
                              {r.costoPuntos.toLocaleString()} pts
                            </div>
                            {affordable ? (
                              <span
                                data-testid={`canje-admin-${r.id}`}
                                className="text-[11px] font-medium text-green-400 bg-green-400/10 border border-green-400/20 px-2.5 py-1 rounded-full"
                              >
                                {t("pt.adminGives")}
                              </span>
                            ) : (
                              <span className="text-[11px] text-[#8E9DCB] bg-white/5 border border-white/10 px-2.5 py-1 rounded-full">
                                {loggedIn ? t("pt.needPoints") : t("pt.loginShort")}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            </section>

            <section
                  hidden={panel !== "redeems" || !loggedIn || misCanjes.length === 0}
                  data-testid="puntos-panel-redeems"
                >
            {/* Mis canjes */}
            <div className="mb-10">
                <div className="flex items-center gap-2 mb-4">
                  <CheckCircle className="w-5 h-5 text-green-400" />
                  <h2 className="text-white font-semibold text-lg">{t("pt.redeems")}</h2>
                </div>
                <div className="surface rounded-xl border border-white/10 overflow-hidden divide-y divide-white/5">
                  {misCanjes.map((c) => (
                    <div key={c.id} className="flex items-center gap-4 px-5 py-3.5">
                      <div className="flex-1 min-w-0">
                        <div className="text-white text-sm font-medium truncate">
                          {c.recompensaTitulo ?? t("pt.reward")}
                        </div>
                        <div className="text-[#8E9DCB] text-xs">
                          {new Date(c.fechaCanje).toLocaleDateString(locale)} · {c.costoPuntos ?? 0} pts
                        </div>
                      </div>
                      <span
                        className={`text-xs px-2.5 py-0.5 rounded-full border ${
                          c.estado === "entregado"
                            ? "text-green-400 bg-green-400/10 border-green-400/20"
                            : "text-yellow-400 bg-yellow-400/10 border-yellow-400/20"
                        }`}
                      >
                        {c.estado === "entregado" ? t("pt.delivered") : t("pt.pending")}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <section hidden={panel !== "board"} data-testid="puntos-panel-board">
            {/* Leaderboard */}
            <div className="surface rounded-xl border border-white/10 overflow-hidden">
              <div className="px-6 py-4 border-b border-white/10 flex items-center gap-2">
                <Trophy className="w-5 h-5 text-yellow-400" />
                <div>
                  <h2 className="text-white font-semibold text-lg">{t("pt.board")}</h2>
                  <p className="text-[#95A4D2] text-xs mt-0.5">{t("pt.boardHint")}</p>
                </div>
              </div>
              {clasificacion.length === 0 ? (
                <div className="py-16 text-center text-[#8E9DCB]">
                  <Trophy className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">{t("pt.boardEmpty")}</p>
                </div>
              ) : (
                <div className="divide-y divide-white/5">
                  {clasificacion.slice(0, 10).map((entry) => (
                    <ClasificacionRow
                      key={entry.rank}
                      entry={entry}
                      isMe={loggedIn && entry.username === session?.username}
                    />
                  ))}
                </div>
              )}
            </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}