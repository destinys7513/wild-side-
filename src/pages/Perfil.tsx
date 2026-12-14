import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation, Link } from "wouter";
import {
  ArrowRight, Check, Globe, GripVertical, Settings, Shield, Star, Swords, Target, TrendingUp, Trophy, Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { setPageMeta } from "@/lib/seo";
import { getProfile, updateProfile, type Profile } from "@/lib/auth";
import { authorColor } from "@/lib/authorColors";
import { useAppAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { useI18n } from "@/lib/i18n";
import { calcularNivel, nivelName } from "@/lib/levels";
import ProfileHero from "@/components/profile/ProfileHero";
import ProfileSettingsDialog from "@/components/profile/ProfileSettingsDialog";
import ProfileModuleGrid from "@/components/profile/ProfileModuleGrid";
import ProfileBadges from "@/components/profile/ProfileBadges";
import RankBadge from "@/components/profile/RankBadge";
import LevelUpSplash from "@/components/profile/LevelUpSplash";
import { useFrameUnlockNotice } from "@/components/profile/useFrameUnlocks";
import { exportProfileCard } from "@/lib/profileCard";
import {
  STATUS_MAX_LENGTH, effectiveProfileTitle, mergeProfileIdentity, normalizeStatus, profileTitleLabel,
  readLocalIdentity, writeLocalIdentity, type ProfileTitleContext, type ProfileTitleId,
} from "@/lib/profileTitles";
import { profileMood, type ProfileMoodId } from "@/lib/profileMood";
import { normalizeDiscord, parseDiscord, readLocalDiscord, writeLocalDiscord } from "@/lib/discord";
import { buildProfileSyncPatch } from "@/lib/profileSync";
import {
  AVATAR_MAX_SIZE, BANNER_MAX_HEIGHT, BANNER_MAX_WIDTH, BIO_MAX_LENGTH, MAX_ANIMATED_BYTES,
  MAX_BANNER_GALLERY, MAX_VIDEO_BYTES, bannerHint, imageToDataUrl, isAnimatedImage, isSupportedImage,
  isVideoFile, mergeProfileMedia, readLocalMedia, writeLocalMedia, type ProfileMedia,
} from "@/lib/profileMedia";
import { uploadProfileImage, uploadProfileMedia } from "@/lib/profileStorage";
import {
  DEFAULT_PROFILE_STYLE, PROFILE_FRAMES, mergeProfileStyle, readLocalStyle, resolveAccent, writeLocalStyle,
  type ProfileStyle,
} from "@/lib/profileStyle";
import {
  DEFAULT_PROFILE_LAYOUT, mergeProfileLayout, moveProfileModule, readLocalLayout, reorderProfileLayout,
  serializeProfileLayout, toggleModuleHidden, writeLocalLayout, type ProfileLayoutState, type ProfileModuleId,
} from "@/lib/profileLayout";

export default function Perfil() {
  const { t, lang } = useI18n();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [serverProfile, setServerProfile] = useState<Profile | null>(null);
  const [tagInput, setTagInput] = useState("");
  const [tagSaving, setTagSaving] = useState(false);
  const [tagSaved, setTagSaved] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [bannerUrl, setBannerUrl] = useState<string | null>(null);
  const [bannerGallery, setBannerGallery] = useState<string[]>([]);
  const [galleryBusy, setGalleryBusy] = useState(false);
  const [bio, setBio] = useState("");
  const [bioDraft, setBioDraft] = useState("");
  const [bioSaving, setBioSaving] = useState(false);
  const [discord, setDiscord] = useState("");
  const [discordDraft, setDiscordDraft] = useState("");
  const [discordSaving, setDiscordSaving] = useState(false);
  const [discordError, setDiscordError] = useState("");
  const [mediaBusy, setMediaBusy] = useState<"avatar" | "banner" | null>(null);
  const [profileStyle, setProfileStyle] = useState<ProfileStyle>(DEFAULT_PROFILE_STYLE);
  const [titleId, setTitleId] = useState<ProfileTitleId | null>(null);
  const [moodId, setMoodId] = useState<ProfileMoodId | null>(null);
  const [statusLine, setStatusLine] = useState("");
  const [statusDraft, setStatusDraft] = useState("");
  const [statusSaving, setStatusSaving] = useState(false);
  const [layout, setLayout] = useState<ProfileModuleId[]>(DEFAULT_PROFILE_LAYOUT);
  const [hidden, setHidden] = useState<ProfileModuleId[]>([]);
  const [arranging, setArranging] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  // El servidor rechazó un guardado: falta la migración del perfil.
  const [serverPersonalizationFailed, setServerPersonalizationFailed] = useState(false);
  const styleWarningShown = useRef(false);
  const layoutWarningShown = useRef(false);
  const identityWarningShown = useRef(false);
  const avatarInput = useRef<HTMLInputElement>(null);
  const bannerInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const { user, isLoading, signOut } = useAppAuth();

  useFrameUnlockNotice(user?.id, serverProfile?.puntosTotales ?? 0, !isLoading && Boolean(serverProfile));

  useEffect(() => {
    setPageMeta(
      "Mi Perfil – WR Hub | Estadísticas Personales Wild Rift",
      "Consulta tus estadísticas personales en Wild Rift: KDA, winrate, rango, victorias y derrotas registradas en tu cuenta de WR Hub.",
      { image: "/img/og-puntos.jpg" }
    );
    if (isLoading) return;
    if (!user) {
      setLocation("/login");
      return;
    }
    getProfile(user.id)
      .then((data) => {
        setServerProfile(data);
        setTagInput(data?.tagWildRift ?? "");
        if (data) {
          const localMedia = readLocalMedia(user.id);
          const localStyle = readLocalStyle(user.id);
          const localLayout = readLocalLayout(user.id);
          const localIdentity = readLocalIdentity(user.id);
          const media = mergeProfileMedia(data, localMedia);
          setAvatarUrl(media.avatarUrl);
          setBannerUrl(media.bannerUrl);
          setBannerGallery(media.bannerGallery);
          setBio(media.bio ?? "");
          setBioDraft(media.bio ?? "");
          const savedDiscord = data.discord ?? readLocalDiscord(user.id) ?? "";
          setDiscord(savedDiscord);
          setDiscordDraft(savedDiscord);
          setProfileStyle(
            mergeProfileStyle(
              {
                frame: data.frameId,
                shape: data.avatarShape,
                theme: data.cardTheme,
                accent: data.accentColor,
                motion: data.bannerMotion,
                bannerDecor: data.bannerDecor,
              },
              localStyle
            )
          );
          const layoutState = mergeProfileLayout(data.profileLayout, localLayout);
          setLayout(layoutState.order.filter((id) => !layoutState.hidden.includes(id)));
          setHidden(layoutState.hidden);

          const identity = mergeProfileIdentity(
            { title: data.titleId, status: data.statusLine },
            localIdentity
          );
          setTitleId(identity.title);
          setStatusLine(identity.status);
          setStatusDraft(identity.status);
          setMoodId(identity.mood);

          // Lo elegido en este navegador se sube solo en cuanto la base de datos
          // tenga las columnas: nadie tiene que volver a montar su perfil.
          const syncPatch = buildProfileSyncPatch(
            {
              avatarUrl: data.avatarUrl,
              bannerUrl: data.bannerUrl,
              bannerGallery: data.bannerGallery,
              bio: data.bio,
              titleId: data.titleId,
              statusLine: data.statusLine,
              moodId: data.moodId,
              frameId: data.frameId,
              avatarShape: data.avatarShape,
              cardTheme: data.cardTheme,
              accentColor: data.accentColor,
              bannerMotion: data.bannerMotion,
              bannerDecor: data.bannerDecor,
              profileLayout: data.profileLayout,
            },
            {
              media,
              style: Object.keys(localStyle).length > 0 ? localStyle : null,
              identity: localIdentity,
              layout: localLayout,
            }
          );
          if (syncPatch) {
            void updateProfile(user.id, syncPatch).then((result) => {
              noteServerResult(result);
            });
          }
        }
      })
      .catch(() => {});
  }, [isLoading, user, setLocation]);

  async function handleLogout() {
    await signOut();
    setLocation("/login");
  }

  async function handleSaveTag() {
    setTagSaving(true);
    try {
      if (!user) return;
      const result = await updateProfile(user.id, { tagWildRift: tagInput.trim() || null });
      if (!result.ok) return;
      setTagSaved(true);
      setTimeout(() => setTagSaved(false), 2500);
    } catch {
      /* ignore */
    } finally {
      setTagSaving(false);
    }
  }

  /** ¿El servidor aceptó el último guardado? Si no, falta ejecutar el SQL. */
  function noteServerResult(result: { ok: boolean }) {
    setServerPersonalizationFailed(!result.ok);
  }

  /** Guarda en el perfil y deja una copia local por si faltan las columnas. */
  async function persistMedia(patch: Partial<ProfileMedia>, successDescription = "Tu personalización ya se ve en la comunidad.") {
    if (!user) return;
    writeLocalMedia(user.id, patch);

    const result = await updateProfile(user.id, patch);
    noteServerResult(result);
    if (!result.ok) {
      toast({
        title: "Guardado en este dispositivo",
        description:
          "La base de datos aún no tiene las columnas de personalización. Ejecuta supabase/hub-extras.sql para que se vea en todos los dispositivos.",
      });
      return;
    }

    toast({ title: "Perfil actualizado", description: successDescription });
  }

  /** Guarda el estilo elegido en el perfil y en este dispositivo. */
  async function handleStyleChange(next: ProfileStyle) {
    if (!user) return;
    setProfileStyle(next);
    writeLocalStyle(user.id, next);

    const result = await updateProfile(user.id, {
      frameId: next.frame,
      avatarShape: next.shape,
      cardTheme: next.theme,
      accentColor: next.accent,
      bannerMotion: next.motion,
      bannerDecor: next.bannerDecor,
    });
    noteServerResult(result);

    if (!result.ok && !styleWarningShown.current) {
      styleWarningShown.current = true;
      toast({
        title: "Estilo guardado en este dispositivo",
        description:
          "Ejecuta supabase/hub-extras.sql para que el marco, el tema y el acento se vean en todos los dispositivos.",
      });
    }
  }

  /** Estado completo: el orden de todas las secciones y cuáles están ocultas. */
  function currentLayoutState(nextVisible = layout, nextHidden = hidden): ProfileLayoutState {
    return { order: [...nextVisible, ...nextHidden], hidden: nextHidden };
  }

  /** Guarda el orden y las secciones ocultas, y deja copia en este dispositivo. */
  async function applyLayout(nextVisible: ProfileModuleId[], nextHidden = hidden) {
    if (!user) return;
    const next = currentLayoutState(nextVisible, nextHidden);
    if (serializeProfileLayout(next) === serializeProfileLayout(currentLayoutState())) return;

    setLayout(nextVisible);
    setHidden(nextHidden);
    writeLocalLayout(user.id, next);

    const result = await updateProfile(user.id, { profileLayout: serializeProfileLayout(next) });
    noteServerResult(result);
    if (!result.ok && !layoutWarningShown.current) {
      layoutWarningShown.current = true;
      toast({
        title: "Orden guardado en este dispositivo",
        description:
          "Ejecuta supabase/hub-extras.sql para que el orden de las secciones se vea en todos los dispositivos.",
      });
    }
  }

  /** Flechas del modo ordenar: cambia de sitio una sección visible. */
  function handleMoveModule(id: ProfileModuleId, direction: -1 | 1) {
    void applyLayout(moveProfileModule(layout, id, direction));
  }

  /** Resultado de arrastrar y soltar una sección en otra posición. */
  function handleReorderModules(from: number, to: number) {
    void applyLayout(reorderProfileLayout(layout, from, to));
  }

  /** Oculta una sección o la devuelve al perfil desde el modo ordenar. */
  function handleToggleModuleHidden(id: ProfileModuleId) {
    const state = toggleModuleHidden(currentLayoutState(), id);
    void applyLayout(
      state.order.filter((module) => !state.hidden.includes(module)),
      state.hidden
    );
  }

  /** Guarda el título y el estado; si faltan columnas, quedan en el dispositivo. */
  async function persistIdentity(patch: {
    title?: ProfileTitleId | null;
    status?: string;
    mood?: ProfileMoodId | null;
  }) {
    if (!user) return;
    const nextTitle = patch.title !== undefined ? patch.title : titleId;
    const nextStatus = patch.status !== undefined ? normalizeStatus(patch.status) : statusLine;
    const nextMood = patch.mood !== undefined ? patch.mood : moodId;

    writeLocalIdentity(user.id, { title: nextTitle, status: nextStatus, mood: nextMood });
    const result = await updateProfile(user.id, {
      titleId: nextTitle,
      statusLine: nextStatus || null,
      moodId: nextMood,
    });
    noteServerResult(result);
    if (!result.ok && !identityWarningShown.current) {
      identityWarningShown.current = true;
      toast({
        title: "Título y estado guardados en este dispositivo",
        description:
          "Ejecuta supabase/hub-extras.sql para que se vean en todos los dispositivos.",
      });
    }
  }

  function handleTitleChange(next: ProfileTitleId | null) {
    setTitleId(next);
    void persistIdentity({ title: next });
  }

  function handleMoodChange(next: ProfileMoodId | null) {
    setMoodId(next);
    void persistIdentity({ mood: next });
  }

  async function handleSaveStatus() {
    const clean = normalizeStatus(statusDraft);
    setStatusLine(clean);
    setStatusDraft(clean);
    setStatusSaving(true);
    try {
      await persistIdentity({ status: clean });
    } finally {
      setStatusSaving(false);
    }
  }

  /** Genera la tarjeta PNG del perfil para compartir. */
  async function handleExport() {
    if (!user) return;
    setExporting(true);
    try {
      const accent = resolveAccent(profileStyle.accent, authorColor(user.username));
      const frameLabel = PROFILE_FRAMES.find((frame) => frame.id === profileStyle.frame)?.label;
      await exportProfileCard({
        username: user.username,
        bio,
        subtitle: `Servidor: ${servidor} · ${rango}`,
        avatarUrl,
        bannerUrl,
        accent,
        frameLabel,
        stats: [
          { label: "KDA", value: kda },
          { label: "Victorias", value: winrate },
          { label: "Partidas", value: partidas },
          { label: "Puntos", value: puntos.toLocaleString("es-ES") },
        ],
      });
      toast({ title: "Tarjeta descargada", description: "Lista para compartir en Discord o WhatsApp." });
    } catch (error) {
      toast({
        title: "No se pudo exportar la tarjeta",
        description: error instanceof Error ? error.message : "Prueba otra vez en unos segundos.",
        variant: "destructive",
      });
    } finally {
      setExporting(false);
    }
  }

  /** Guarda el fondo como portada o lo suma a la galería que rota. */
  async function applyBannerMedia(url: string, description: string, target: "cover" | "gallery") {
    if (target === "gallery") {
      const next = [...bannerGallery, url].slice(0, MAX_BANNER_GALLERY);
      setBannerGallery(next);
      await persistMedia({ bannerGallery: next }, "Ese fondo ya se alterna con tu banner.");
      return;
    }
    setBannerUrl(url);
    await persistMedia({ bannerUrl: url }, description);
  }

  async function handleFile(kind: "avatar" | "banner", file: File | undefined, target: "cover" | "gallery" = "cover") {
    if (!file || !user) return;

    const video = isVideoFile(file);

    if (!video && !isSupportedImage(file)) {
      toast({
        title: "Imagen no válida",
        description: "Usa un archivo de imagen de menos de 8 MB.",
        variant: "destructive",
      });
      return;
    }

    if (video && kind === "avatar") {
      toast({
        title: "La foto de perfil no puede ser un vídeo",
        description: "Usa una imagen fija o un GIF para el avatar.",
        variant: "destructive",
      });
      return;
    }

    if (video && file.size > MAX_VIDEO_BYTES) {
      toast({
        title: "Vídeo demasiado grande",
        description: `Prueba un clip de menos de ${Math.round(MAX_VIDEO_BYTES / (1024 * 1024))} MB.`,
        variant: "destructive",
      });
      return;
    }

    if (target === "gallery" && bannerGallery.length >= MAX_BANNER_GALLERY) {
      toast({
        title: "La galería está llena",
        description: `Puedes tener ${MAX_BANNER_GALLERY} fondos más el banner. Quita uno para añadir otro.`,
        variant: "destructive",
      });
      return;
    }

    if (target === "gallery") setGalleryBusy(true);
    else setMediaBusy(kind);
    try {
      // GIF, APNG y vídeo no pasan por el canvas: se suben tal cual para no
      // perder la animación y no engordar la fila del perfil.
      const animated = video ? false : await isAnimatedImage(file);
      if (animated && file.size > MAX_ANIMATED_BYTES) {
        toast({
          title: "GIF demasiado grande",
          description: `Prueba uno de menos de ${Math.round(MAX_ANIMATED_BYTES / (1024 * 1024))} MB.`,
          variant: "destructive",
        });
        return;
      }

      if (video || animated) {
        const uploaded = await uploadProfileMedia(user.id, file, kind);
        if (!uploaded.ok) {
          toast({ title: "No se pudo subir el archivo", description: uploaded.error, variant: "destructive" });
          return;
        }

        if (kind === "avatar") {
          setAvatarUrl(uploaded.url);
          await persistMedia({ avatarUrl: uploaded.url }, "Tu foto de perfil ya se ve en la comunidad.");
        } else {
          await applyBannerMedia(
            uploaded.url,
            video ? "Vídeo del banner en bucle y sin sonido." : "Fondo animado guardado.",
            target
          );
        }
        return;
      }

      const image = await imageToDataUrl(
        file,
        kind === "avatar"
          ? { maxWidth: AVATAR_MAX_SIZE, maxHeight: AVATAR_MAX_SIZE, quality: 0.85 }
          : { maxWidth: BANNER_MAX_WIDTH, maxHeight: BANNER_MAX_HEIGHT, quality: 0.85 }
      );

      if (kind === "avatar") {
        setAvatarUrl(image.dataUrl);
        await persistMedia({ avatarUrl: image.dataUrl });
      } else {
        // Los fondos de la galería se guardan en Storage (URL corta): así la
        // fila del perfil y la copia local no se llenan y la rotación aguanta
        // cualquier otro ajuste. Si Storage no está disponible, va la data URL.
        let url = image.dataUrl;
        if (target === "gallery") {
          const hosted = await uploadProfileImage(user.id, image.dataUrl);
          if (hosted.ok) url = hosted.url;
        }
        await applyBannerMedia(url, bannerHint(image.width, image.height), target);
      }
    } catch (error) {
      toast({
        title: "No se pudo procesar la imagen",
        description: error instanceof Error ? error.message : "Prueba con otra foto.",
        variant: "destructive",
      });
    } finally {
      setMediaBusy(null);
      setGalleryBusy(false);
      if (avatarInput.current) avatarInput.current.value = "";
      if (bannerInput.current) bannerInput.current.value = "";
      if (galleryInput.current) galleryInput.current.value = "";
    }
  }

  function handleRemoveGalleryImage(index: number) {
    const next = bannerGallery.filter((_, position) => position !== index);
    setBannerGallery(next);
    void persistMedia({ bannerGallery: next }, "Fondo quitado de la rotación.");
  }

  function handleMoveGalleryImage(index: number, direction: -1 | 1) {
    const to = index + direction;
    if (to < 0 || to >= bannerGallery.length) return;
    const next = [...bannerGallery];
    [next[index], next[to]] = [next[to], next[index]];
    setBannerGallery(next);
    void persistMedia({ bannerGallery: next }, "Orden de los fondos guardado.");
  }

  async function handleRemove(kind: "avatar" | "banner") {
    if (kind === "avatar") {
      setAvatarUrl(null);
      await persistMedia({ avatarUrl: null });
    } else {
      setBannerUrl(null);
      await persistMedia({ bannerUrl: null });
    }
  }

  /** Guarda el contacto de Discord que abre el tablón de Busco equipo. */
  async function handleSaveDiscord() {
    if (!user) return;
    const value = normalizeDiscord(discordDraft);
    if (!parseDiscord(value)) {
      setDiscordError(t("settings.discordInvalid"));
      return;
    }

    setDiscordError("");
    setDiscordSaving(true);
    try {
      writeLocalDiscord(user.id, value);
      setDiscord(value);
      const result = await updateProfile(user.id, { discord: value });
      noteServerResult(result);
      if (!result.ok) {
        toast({ title: t("settings.discordLocalOnly"), description: t("settings.discordLocalOnlyHint") });
        return;
      }
      toast({ title: t("settings.discordSaved"), description: t("settings.discordSavedHint") });
    } finally {
      setDiscordSaving(false);
    }
  }

  async function handleSaveBio() {
    const clean = bioDraft.trim().slice(0, BIO_MAX_LENGTH);
    setBio(clean);
    setBioSaving(true);
    try {
      await persistMedia({ bio: clean || null });
    } finally {
      setBioSaving(false);
    }
  }

  if (!user) return null;

  // Misma identidad de color que en la sala: el avatar del perfil la reutiliza.
  const accent = authorColor(user.username);

  const rango = serverProfile?.rango ?? t("profile.unranked");
  const servidor = serverProfile?.servidor ?? "—";
  const partidas = serverProfile?.partidas != null ? String(serverProfile.partidas) : "—";
  const kda = serverProfile?.kda ?? "—";
  const winrate = serverProfile?.winrate != null ? `${serverProfile.winrate}%` : "—";
  const victorias = serverProfile?.victorias ?? null;
  const derrotas = serverProfile?.derrotas ?? null;
  const totalVictoriasDerrotas = (victorias ?? 0) + (derrotas ?? 0);
  const porcentajeVictorias =
    totalVictoriasDerrotas > 0 ? Math.round(((victorias ?? 0) / totalVictoriasDerrotas) * 100) : null;

  const puntos = serverProfile?.puntosTotales ?? 0;
  const { nivel, siguienteNivel, progreso, puntosParaSiguiente } = calcularNivel(puntos);

  // Los títulos se desbloquean con datos que el hub ya mide.
  const titleContext: ProfileTitleContext = {
    points: puntos,
    wins: victorias ?? 0,
    games: serverProfile?.partidas ?? 0,
    memberSince: serverProfile?.createdAt ?? null,
    isAdmin: user.isAdmin,
  };
  const titleLabel = profileTitleLabel(effectiveProfileTitle(titleId, titleContext), lang);
  const mood = profileMood(moodId);

  const memberSinceLabel = (() => {
    if (!serverProfile?.createdAt) return null;
    const date = new Date(serverProfile.createdAt);
    if (Number.isNaN(date.getTime())) return null;
    return new Intl.DateTimeFormat(lang === "es" ? "es-ES" : "en-GB", { month: "long", year: "numeric" }).format(date);
  })();

  // Cada sección es un módulo con vida propia: el orden lo elige el usuario y el
  // primero ocupa todo el ancho, así el grid nunca queda con huecos.
  const modules: Record<ProfileModuleId, ReactNode> = {
    stats: (
      <div className="surface h-full rounded-xl border border-white/10 p-5">
        <h2 className="text-white font-semibold mb-4">{t("profile.stats")}</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {[
            { label: t("profile.kda"), value: kda, icon: Target, color: "text-yellow-400" },
            { label: t("profile.wins"), value: winrate, icon: TrendingUp, color: "text-green-400" },
            { label: t("profile.games"), value: partidas, icon: Zap, color: "text-blue-400" },
          ].map((stat) => (
            <div key={stat.label} data-testid={`stat-${stat.label.toLowerCase().replace(/\s+/g, "-")}`} className="surface-quiet rounded-xl p-4 text-center ring-1 ring-white/[0.06]">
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
      <div className="surface h-full rounded-xl border border-white/10 p-6">
        <h2 className="text-white font-semibold mb-4">{t("profile.performance")}</h2>

        {porcentajeVictorias === null ? (
          <div className="flex flex-col items-center justify-center text-center py-10">
            <TrendingUp className="w-9 h-9 text-[#8593BF] mb-3" />
            <p className="text-white text-sm font-medium">{t("profile.noGames")}</p>
            <p className="text-[#95A4D2] text-xs mt-1 max-w-xs">{t("profile.noGamesHint")}</p>
          </div>
        ) : (
          <>
            <div className="flex items-end justify-between mb-2">
              <div className="text-3xl font-black text-white tabular-nums">{porcentajeVictorias}%</div>
              <div className="text-[#9FAEDC] text-sm">
                {victorias ?? 0}
                {lang === "es" ? "V" : "W"} · {derrotas ?? 0}
                {lang === "es" ? "D" : "L"}
              </div>
            </div>
            <div className="flex h-3 overflow-hidden rounded-full bg-red-500/30 ring-1 ring-white/[0.06]">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-green-400 transition-all"
                style={{ width: `${porcentajeVictorias}%` }}
                data-testid="bar-victorias"
              />
            </div>
            <div className="flex items-center justify-between text-xs text-[#95A4D2] mt-2">
              <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-green-400" />{t("profile.wins")}</span>
              <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-red-500/60" />{t("profile.losses")}</span>
            </div>
            <p className="text-[#8593BF] text-xs mt-4 flex items-center gap-1">
              <Swords className="w-3 h-3" />
              {t("profile.dataByAdmin")}
            </p>
          </>
        )}
      </div>
    ),
    cuenta: (
      <div className="surface h-full rounded-xl border border-white/10 p-6 flex flex-col">
        <h2 className="text-white font-semibold mb-4">{t("profile.account")}</h2>

        <div className="flex items-center gap-4 mb-5">
          <div className="w-14 h-14 rounded-full bg-teal-500/20 flex items-center justify-center flex-none">
            <Trophy className="w-7 h-7 text-teal-400" />
          </div>
          <div className="min-w-0">
            <div className="text-white font-bold text-xl truncate">{rango}</div>
            <div className="flex items-center gap-1.5 text-[#9FAEDC] text-sm mt-0.5">
              <Globe className="w-3.5 h-3.5" />
              {t("profile.serverLine", { server: servidor })}
            </div>
          </div>
        </div>

        {/* Victorias, derrotas y winrate ya viven en Rendimiento y Estadísticas. */}
        <div className="mt-1 border-t border-white/5 pt-5">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Star className="w-4 h-4 text-primary" />
              <span className="text-white text-sm font-medium">{puntos.toLocaleString()} pts</span>
              <RankBadge points={puntos} />
            </div>
            {siguienteNivel && (
              <span className="text-[#8E9DCB] text-xs">{t("profile.missing", { count: puntosParaSiguiente })}</span>
            )}
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[#080F2A] ring-1 ring-white/[0.06]">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${progreso}%`, boxShadow: "0 0 16px -2px rgba(139,107,232,0.9)" }}
            />
          </div>
        </div>

        <Link href="/puntos" className="mt-auto pt-5">
          <Button variant="outline" size="sm" className="w-full border-primary/40 text-primary hover:bg-primary/10">
            {t("profile.myPoints")}
            <ArrowRight className="w-4 h-4 ml-1" />
          </Button>
        </Link>
      </div>
    ),
  };

  return (
    <div className="min-h-screen pt-24 pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        <input
          ref={avatarInput}
          type="file"
          accept="image/*"
          className="hidden"
          data-testid="input-avatar"
          onChange={(event) => void handleFile("avatar", event.target.files?.[0])}
        />
        <input
          ref={bannerInput}
          type="file"
          accept="image/*"
          className="hidden"
          data-testid="input-banner"
          onChange={(event) => void handleFile("banner", event.target.files?.[0])}
        />

        <input
          ref={galleryInput}
          type="file"
          accept="image/*,video/*"
          className="hidden"
          data-testid="input-gallery-banner"
          onChange={(event) => void handleFile("banner", event.target.files?.[0], "gallery")}
        />

        <LevelUpSplash username={user.username} points={puntos} />

        {serverPersonalizationFailed && (
          <div
            data-testid="profile-server-warning"
            className="mb-4 flex flex-col gap-1.5 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-100 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
          >
            <span>
              Tu diseño se está guardando solo en este navegador: los demás ven tu perfil sin personalizar.
            </span>
            <span className="text-xs leading-relaxed text-amber-200/85">
              Ejecuta <code className="rounded bg-black/30 px-1 py-0.5">supabase/perfil-servidor.sql</code> en el SQL
              Editor de Supabase y recarga: se sube solo.
            </span>
          </div>
        )}

        <ProfileHero
          username={user.username}
          avatarUrl={avatarUrl}
          bannerUrl={bannerUrl}
          bannerUrls={[bannerUrl, ...bannerGallery].filter((src): src is string => Boolean(src))}
          bio={bio || null}
          title={titleLabel}
          status={statusLine || null}
          mood={mood}
          accent={accent}
          points={puntos}
          profileStyle={profileStyle}
          paused={settingsOpen}
          badges={
            <ProfileBadges
              items={[
                { icon: Trophy, label: rango, tone: "rank" },
                { icon: Star, label: nivelName(nivel, lang), tone: "level" },
                ...(user.isAdmin ? [{ icon: Shield, label: "Admin", tone: "admin" as const }] : []),
              ]}
            />
          }
          subtitle={
            <>
              {t("profile.serverLine", { server: servidor })} ·{" "}
              {partidas !== "—" ? t("profile.gamesPlayed", { count: partidas }) : t("profile.noGamesShort")}
              {memberSinceLabel ? ` · ${t("profile.since", { date: memberSinceLabel })}` : ""}
            </>
          }
        />

        <div className="mb-4 flex items-center justify-end">
          <button
            type="button"
            onClick={() => setArranging((value) => !value)}
            aria-pressed={arranging}
            data-testid="button-arrange-profile"
            title={arranging ? t("profile.sortDoneHint") : t("profile.sortHint")}
            className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
              arranging
                ? "bg-primary/15 text-[#C7A6FF]"
                : "text-[#6E7CA6] hover:text-[#C7A6FF]"
            }`}
          >
            {arranging ? <Check className="h-3.5 w-3.5" /> : <GripVertical className="h-3.5 w-3.5" />}
            {arranging ? t("profile.sortDone") : t("profile.sort")}
          </button>
        </div>

        <ProfileModuleGrid
          layout={layout}
          modules={modules}
          arranging={arranging}
          onMove={handleMoveModule}
          onReorder={handleReorderModules}
          hidden={hidden}
          onHide={handleToggleModuleHidden}
          onShow={handleToggleModuleHidden}
        />

      </div>

      {/* Ajustes siempre a mano, sin ocupar la tarjeta. */}
      <button
        type="button"
        onClick={() => setSettingsOpen(true)}
        aria-label="Abrir ajustes del perfil"
        title="Ajustes del perfil"
        data-testid="button-open-settings"
        className="group fixed bottom-5 right-5 z-40 flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-[#0B142E]/95 text-[#D9E2FF] shadow-[0_18px_40px_-18px_rgba(0,0,0,0.95)] backdrop-blur transition-all hover:border-primary/60 hover:text-white hover:shadow-[0_18px_40px_-14px_rgba(110,75,200,0.85)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 sm:bottom-7 sm:right-7"
      >
        <span className="pointer-events-none absolute right-full mr-2 hidden whitespace-nowrap rounded-lg border border-white/10 bg-[#0B142E] px-2.5 py-1 text-[11px] font-semibold text-[#D9E2FF] opacity-0 shadow-lg transition-opacity group-hover:opacity-100 sm:block">
          Ajustes
        </span>
        <Settings className="h-5 w-5 transition-transform duration-500 group-hover:rotate-90" />
      </button>

      <ProfileSettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        username={user.username}
        avatarUrl={avatarUrl}
        bannerUrl={bannerUrl}
        bannerGallery={bannerGallery}
        galleryBusy={galleryBusy}
        mediaBusy={mediaBusy}
        onPickAvatar={() => avatarInput.current?.click()}
        onPickBanner={() => bannerInput.current?.click()}
        onRemoveAvatar={() => void handleRemove("avatar")}
        onRemoveBanner={() => void handleRemove("banner")}
        onPickGalleryImage={() => galleryInput.current?.click()}
        onRemoveGalleryImage={handleRemoveGalleryImage}
        onMoveGalleryImage={handleMoveGalleryImage}
        titleId={titleId}
        titleLabel={titleLabel}
        titleContext={titleContext}
        onTitleChange={handleTitleChange}
        moodId={moodId}
        onMoodChange={handleMoodChange}
        statusDraft={statusDraft}
        onStatusDraftChange={setStatusDraft}
        statusSaving={statusSaving}
        onSaveStatus={handleSaveStatus}
        bioDraft={bioDraft}
        savedBio={bio}
        onBioDraftChange={setBioDraft}
        bioSaving={bioSaving}
        onSaveBio={() => void handleSaveBio()}
        discordDraft={discordDraft}
        savedDiscord={discord}
        onDiscordDraftChange={setDiscordDraft}
        discordSaving={discordSaving}
        discordError={discordError}
        onSaveDiscord={() => void handleSaveDiscord()}
        tagInput={tagInput}
        onTagInputChange={setTagInput}
        tagSaving={tagSaving}
        tagSaved={tagSaved}
        onSaveTag={() => void handleSaveTag()}
        style={profileStyle}
        accent={accent}
        points={puntos}
        onStyleChange={(next) => void handleStyleChange(next)}
        onExport={() => void handleExport()}
        exporting={exporting}
        isAdmin={user.isAdmin}
        onLogout={() => void handleLogout()}
      />
    </div>
  );
}
