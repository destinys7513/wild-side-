import { useRef, useState } from "react";
import {
  Check, ChevronLeft, ChevronRight, Download, Eye, Gamepad2, ImagePlus, Lock, LogOut, MessageCircle, Palette, Shield, Sparkles, Trash2, UserRound, X,
} from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import ProfileStylePanel from "./ProfileStylePanel";
import ProfilePreviewCard from "./ProfilePreviewCard";
import { BIO_MAX_LENGTH, MAX_BANNER_GALLERY, dataUrlKilobytes, isVideoSource } from "@/lib/profileMedia";
import {
  PROFILE_TITLES, STATUS_MAX_LENGTH, titleText, titleUnlocked, type ProfileTitleContext, type ProfileTitleId,
} from "@/lib/profileTitles";
import { PROFILE_MOODS, moodLabel, profileMood, type ProfileMoodId } from "@/lib/profileMood";
import { DISCORD_MAX_LENGTH, parseDiscord } from "@/lib/discord";
import type { ProfileStyle } from "@/lib/profileStyle";

import { useI18n } from "@/lib/i18n";
import { Globe } from "lucide-react";

type ProfileSettingsDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  username: string;
  avatarUrl: string | null;
  bannerUrl: string | null;
  /** Fondos extra que rotan junto al banner. */
  bannerGallery: string[];
  galleryBusy: boolean;
  mediaBusy: "avatar" | "banner" | null;
  onPickAvatar: () => void;
  onPickBanner: () => void;
  onRemoveAvatar: () => void;
  onRemoveBanner: () => void;
  onPickGalleryImage: () => void;
  onRemoveGalleryImage: (index: number) => void;
  onMoveGalleryImage: (index: number, direction: -1 | 1) => void;
  titleId: ProfileTitleId | null;
  /** Título que se está mostrando (oculto si ya no cumple el hito). */
  titleLabel: string | null;
  titleContext: ProfileTitleContext;
  onTitleChange: (id: ProfileTitleId | null) => void;
  moodId: ProfileMoodId | null;
  onMoodChange: (id: ProfileMoodId | null) => void;
  statusDraft: string;
  onStatusDraftChange: (value: string) => void;
  statusSaving: boolean;
  onSaveStatus: () => void;
  bioDraft: string;
  savedBio: string;
  onBioDraftChange: (value: string) => void;
  bioSaving: boolean;
  onSaveBio: () => void;
  discordDraft: string;
  savedDiscord: string;
  onDiscordDraftChange: (value: string) => void;
  discordSaving: boolean;
  discordError: string;
  onSaveDiscord: () => void;
  tagInput: string;
  onTagInputChange: (value: string) => void;
  tagSaving: boolean;
  tagSaved: boolean;
  onSaveTag: () => void;
  style: ProfileStyle;
  accent: string;
  points: number;
  onStyleChange: (next: ProfileStyle) => void;
  onExport: () => void;
  exporting: boolean;
  isAdmin: boolean;
  onLogout: () => void;
};

/** Miniatura de un fondo: un vídeo no se puede pintar en un <img>. */
function GalleryThumb({ src, fallback }: { src: string | null; fallback: React.ReactNode }) {
  if (!src) {
    return <div className="flex h-full w-full items-center justify-center bg-white/5">{fallback}</div>;
  }
  if (isVideoSource(src)) {
    return (
      <video
        src={src}
        aria-hidden="true"
        muted
        loop
        playsInline
        preload="metadata"
        className="h-full w-full object-cover"
      />
    );
  }
  return <img src={src} alt="" className="h-full w-full object-cover" />;
}

/** Apartados del menú: se ve uno cada vez y ninguno se mezcla con otro. */
type PanelId =
  | "photos"
  | "about"
  | "titleStatus"
  | "style"
  | "tag"
  | "discord"
  | "language"
  | "account";

function Section({
  title,
  hint,
  active = true,
  children,
}: {
  title: string;
  hint?: string;
  /** `false` deja el apartado oculto mientras se edita otro. */
  active?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section hidden={!active} className="rounded-xl border border-white/10 bg-[#080F2A]/50 p-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-white">{title}</h3>
        {hint && <p className="text-[11px] text-[#8593BF]">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

/**
 * Todos los ajustes del perfil (fotos, bio, tag, marcos y cuenta) viven aquí en
 * vez de encima del banner, para que la cabecera solo muestre la tarjeta.
 */
export default function ProfileSettingsDialog({
  open,
  onOpenChange,
  username,
  avatarUrl,
  bannerUrl,
  bannerGallery,
  galleryBusy,
  mediaBusy,
  onPickAvatar,
  onPickBanner,
  onRemoveAvatar,
  onRemoveBanner,
  onPickGalleryImage,
  onRemoveGalleryImage,
  onMoveGalleryImage,
  titleId,
  titleLabel,
  titleContext,
  onTitleChange,
  moodId,
  onMoodChange,
  statusDraft,
  onStatusDraftChange,
  statusSaving,
  onSaveStatus,
  bioDraft,
  savedBio,
  onBioDraftChange,
  bioSaving,
  onSaveBio,
  discordDraft,
  savedDiscord,
  onDiscordDraftChange,
  discordSaving,
  discordError,
  onSaveDiscord,
  tagInput,
  onTagInputChange,
  tagSaving,
  tagSaved,
  onSaveTag,
  style,
  accent,
  points,
  onStyleChange,
  onExport,
  exporting,
  isAdmin,
  onLogout,
}: ProfileSettingsDialogProps) {
  const { t, lang, setLang } = useI18n();
  const bannerKb = bannerUrl?.startsWith("data:") ? dataUrlKilobytes(bannerUrl) : 0;

  // El diálogo era una lista larga: ahora manda el menú y cada apartado se
  // abre solo. Empieza en «Fotos», que es lo que más se toca.
  const [panel, setPanel] = useState<PanelId>("photos");
  const scrollRef = useRef<HTMLDivElement>(null);

  function choosePanel(id: PanelId) {
    setPanel(id);
    // El apartado nuevo se lee desde arriba.
    scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }

  const panels: { id: PanelId; label: string; icon: typeof Globe }[] = [
    { id: "photos", label: t("settings.photos"), icon: ImagePlus },
    { id: "about", label: t("settings.about"), icon: UserRound },
    { id: "titleStatus", label: t("settings.titleStatus"), icon: Sparkles },
    { id: "style", label: t("style.panelTitle"), icon: Palette },
    { id: "tag", label: t("settings.tag"), icon: Gamepad2 },
    { id: "discord", label: t("settings.discord"), icon: MessageCircle },
    { id: "language", label: t("settings.language"), icon: Globe },
    { id: "account", label: t("settings.account"), icon: LogOut },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        ref={scrollRef}
        className="max-h-[88vh] max-w-4xl overflow-y-auto border-white/10 bg-[#0F1832] p-5 text-white shadow-2xl sm:p-6"
        data-testid="profile-settings-dialog"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-semibold">
            <Sparkles className="h-4 w-4 text-[#C7A6FF]" />
            {t("settings.title")}
          </DialogTitle>
          <DialogDescription className="text-xs text-[#9FAEDC]">
            {t("settings.subtitle", { name: username })}
          </DialogDescription>
        </DialogHeader>

        {/* Se queda fija mientras editas: cada cambio se ve al instante. */}
        <div className="sticky top-0 z-20 -mx-5 -mt-2 mb-2 bg-[#0F1832] px-5 pb-2 pt-2 sm:-mx-6 sm:px-6">
          <ProfilePreviewCard
            username={username}
            avatarUrl={avatarUrl}
            bannerUrl={bannerUrl}
            bio={bioDraft}
            title={titleLabel}
            status={statusDraft.trim() || null}
            mood={profileMood(moodId)}
            accent={accent}
            points={points}
            style={style}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[196px_1fr] lg:items-start">
          {/* Menú de apartados: uno abierto cada vez, sin listas largas. */}
          <nav
            aria-label={t("settings.sections")}
            data-testid="settings-menu"
            className="flex flex-wrap gap-1.5 lg:sticky lg:top-[150px] lg:flex-col lg:flex-nowrap"
          >
            {panels.map((item) => {
              const active = panel === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => choosePanel(item.id)}
                  aria-current={active ? "true" : undefined}
                  data-testid={`settings-menu-${item.id}`}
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

          <div className="space-y-4">
            <Section active={panel === "language"} title={t("settings.language")}>
              <div className="space-y-3" data-testid="settings-language">
                <p className="flex items-center gap-1.5 text-[11px] text-[#8593BF]">
                  <Globe className="h-3.5 w-3.5" />
                  {t("settings.languageHint")}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {([
                    { id: "es" as const, label: t("settings.spanish"), flag: "🇪🇸" },
                    { id: "en" as const, label: t("settings.english"), flag: "🇬🇧" },
                  ]).map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setLang(option.id)}
                      aria-pressed={lang === option.id}
                      data-testid={`button-language-${option.id}`}
                      className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                        lang === option.id
                          ? "border-primary/50 bg-primary/15 text-white"
                          : "border-white/10 text-[#B9C6EE] hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      <span aria-hidden="true">{option.flag}</span>
                      {option.label}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] leading-relaxed text-[#8593BF]">{t("settings.languageSections")}</p>
              </div>
            </Section>

            <Section active={panel === "photos"} title={t("settings.photos")}>
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative h-14 w-14 flex-none overflow-hidden rounded-full ring-1 ring-white/15">
                    {avatarUrl ? (
                      <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center bg-white/5 text-[#8593BF]">
                        <UserRound className="h-6 w-6" />
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-white">{t("settings.avatar")}</p>
                    <p className="text-[11px] text-[#8593BF]">{t("settings.avatarHint")}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={onPickAvatar}
                      disabled={mediaBusy === "avatar"}
                      className="h-8 border-white/15 text-[#C7D3F5]"
                      data-testid="button-change-avatar"
                    >
                      {mediaBusy === "avatar" ? t("settings.processing") : t("settings.change")}
                    </Button>
                    {avatarUrl && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={onRemoveAvatar}
                        aria-label={t("settings.removeAvatar")}
                        title={t("settings.removeAvatar")}
                        className="h-8 px-2 text-[#9FAEDC] hover:bg-red-400/10 hover:text-red-300"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 border-t border-white/5 pt-4">
                  <div className="relative h-14 w-24 flex-none overflow-hidden rounded-lg ring-1 ring-white/15">
                    {bannerUrl ? (
                      <img src={bannerUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center bg-white/5 text-[#8593BF]">
                        <ImagePlus className="h-5 w-5" />
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-white">{t("settings.banner")}</p>
                    <p className="text-[11px] text-[#8593BF]">{t("settings.bannerHint")}</p>
                    {bannerKb > 400 && (
                      <p className="mt-0.5 text-[11px] text-amber-400">
                        {t("settings.bannerHeavy", { kb: bannerKb })}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={onPickBanner}
                      disabled={mediaBusy === "banner"}
                      className="h-8 border-white/15 text-[#C7D3F5]"
                      data-testid="button-change-banner"
                    >
                      {mediaBusy === "banner"
                        ? t("settings.processing")
                        : bannerUrl
                          ? t("settings.change")
                          : t("settings.add")}
                    </Button>
                    {bannerUrl && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={onRemoveBanner}
                        aria-label={t("settings.removeBanner")}
                        title={t("settings.removeBanner")}
                        className="h-8 px-2 text-[#9FAEDC] hover:bg-red-400/10 hover:text-red-300"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>

                <div className="border-t border-white/5 pt-4" data-testid="profile-gallery-section">
                  <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-sm font-medium text-white">{t("settings.gallery")}</p>
                    <p className="text-[11px] text-[#8593BF]">
                      {t("settings.galleryHint", { count: bannerGallery.length, max: MAX_BANNER_GALLERY })}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-start gap-2">
                    <div className="relative h-14 w-24 flex-none overflow-hidden rounded-lg ring-1 ring-primary/40">
                      <GalleryThumb src={bannerUrl} fallback={<ImagePlus className="h-4 w-4 text-[#8593BF]" />} />
                      <span className="absolute bottom-0.5 left-0.5 rounded bg-[#0B142E]/85 px-1 text-[9px] font-semibold uppercase tracking-wide text-[#C7A6FF]">
                        {t("settings.cover")}
                      </span>
                    </div>

                    {bannerGallery.map((src, index) => (
                      <div key={`${src.slice(0, 24)}-${index}`} className="relative h-14 w-24 flex-none overflow-hidden rounded-lg ring-1 ring-white/10">
                        <GalleryThumb src={src} fallback={<ImagePlus className="h-4 w-4 text-[#8593BF]" />} />
                        <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-0.5 bg-[#0B142E]/85 py-0.5">
                          <button
                            type="button"
                            onClick={() => onMoveGalleryImage(index, -1)}
                            disabled={index === 0}
                            aria-label={t("settings.moveLeft")}
                            className="flex h-5 w-5 items-center justify-center rounded text-[#C7D3F5] hover:bg-white/15 hover:text-white disabled:opacity-30"
                          >
                            <ChevronLeft className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onMoveGalleryImage(index, 1)}
                            disabled={index === bannerGallery.length - 1}
                            aria-label={t("settings.moveRight")}
                            className="flex h-5 w-5 items-center justify-center rounded text-[#C7D3F5] hover:bg-white/15 hover:text-white disabled:opacity-30"
                          >
                            <ChevronRight className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveGalleryImage(index)}
                            aria-label={t("settings.removeBackground")}
                            className="flex h-5 w-5 items-center justify-center rounded text-[#C7D3F5] hover:bg-red-400/20 hover:text-red-300"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}

                    {bannerGallery.length < MAX_BANNER_GALLERY && (
                      <button
                        type="button"
                        onClick={onPickGalleryImage}
                        disabled={galleryBusy}
                        data-testid="button-add-gallery-image"
                        className="flex h-14 w-24 flex-none flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-white/20 text-[10px] font-medium text-[#9FAEDC] transition-colors hover:border-primary/50 hover:text-white disabled:opacity-60"
                      >
                        {galleryBusy ? t("settings.processing") : <><ImagePlus className="h-4 w-4" />{t("settings.addBackground")}</>}
                      </button>
                    )}
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#8593BF]">{t("settings.galleryNote")}</p>
                </div>
              </div>
            </Section>

            <Section active={panel === "about"} title={t("settings.about")} hint={`${bioDraft.length}/${BIO_MAX_LENGTH}`}>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Textarea
                  value={bioDraft}
                  onChange={(event) => onBioDraftChange(event.target.value.slice(0, BIO_MAX_LENGTH))}
                  placeholder={t("settings.bioPlaceholder")}
                  rows={2}
                  maxLength={BIO_MAX_LENGTH}
                  className="min-h-[64px] flex-1 resize-none border-white/10 bg-[#080F2A]/70 text-sm text-white placeholder:text-[#8593BF]"
                  data-testid="input-bio"
                />
                <Button
                  size="sm"
                  onClick={onSaveBio}
                  disabled={bioSaving || bioDraft.trim() === savedBio.trim()}
                  className="h-9 self-end bg-primary px-4 text-sm text-white hover:bg-primary/90"
                  data-testid="button-save-bio"
                >
                  {bioSaving ? t("settings.saving") : t("common.save")}
                </Button>
              </div>
            </Section>

            <Section active={panel === "discord"} title={t("settings.discord")} hint={t("settings.discordHint")}>
              <div className="flex items-center gap-2">
                <MessageCircle className="h-4 w-4 flex-none text-[#9FAEDC]" />
                <Input
                  value={discordDraft}
                  onChange={(event) => onDiscordDraftChange(event.target.value.slice(0, DISCORD_MAX_LENGTH))}
                  placeholder={t("settings.discordPlaceholder")}
                  maxLength={DISCORD_MAX_LENGTH}
                  className="h-9 flex-1 border-white/10 bg-[#080F2A]/70 text-sm text-white placeholder:text-[#8593BF]"
                  data-testid="input-discord"
                />
                <Button
                  size="sm"
                  onClick={onSaveDiscord}
                  disabled={discordSaving || discordDraft.trim() === savedDiscord.trim()}
                  className="h-9 bg-primary px-4 text-sm text-white hover:bg-primary/90"
                  data-testid="button-save-discord"
                >
                  {discordSaving ? t("settings.saving") : t("common.save")}
                </Button>
              </div>
              {discordError && <p className="mt-1.5 text-[11px] text-amber-300">{discordError}</p>}
              <p className="mt-1.5 text-[11px] text-[#8593BF]">{t("settings.discordNote")}</p>
              {!parseDiscord(savedDiscord) && (
                <p className="mt-1 flex items-center gap-1 text-[11px] text-amber-300/90">
                  <Lock className="h-3 w-3 flex-none" />
                  {t("lfg.gateTitle")}
                </p>
              )}
            </Section>

            <Section active={panel === "titleStatus"} title={t("settings.titleStatus")} hint={t("settings.titleStatusHint")}>
              <p className="mb-1.5 text-[11px] font-medium text-[#9FAEDC]">{t("settings.mood")}</p>
              <div className="mb-3 flex flex-wrap items-center gap-1.5" data-testid="mood-picker">
                <button
                  type="button"
                  onClick={() => onMoodChange(null)}
                  aria-pressed={moodId === null}
                  data-testid="button-mood-none"
                  className={[
                    "h-8 rounded-full border px-2.5 text-[11px] transition-colors",
                    moodId === null
                      ? "border-primary/60 bg-primary/15 text-white"
                      : "border-white/10 text-[#8593BF] hover:border-white/25 hover:text-white",
                  ].join(" ")}
                >
                  {t("settings.noMood")}
                </button>
                {PROFILE_MOODS.map((mood) => (
                  <button
                    key={mood.id}
                    type="button"
                    onClick={() => onMoodChange(mood.id)}
                    aria-pressed={moodId === mood.id}
                    aria-label={moodLabel(mood, lang)}
                    title={moodLabel(mood, lang)}
                    data-testid={`button-mood-${mood.id}`}
                    className={[
                      "flex h-8 w-8 items-center justify-center rounded-full border text-base leading-none transition-colors",
                      moodId === mood.id
                        ? "border-primary/60 bg-primary/15"
                        : "border-white/10 hover:border-white/25 hover:bg-white/[0.06]",
                    ].join(" ")}
                  >
                    {mood.emoji}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => onTitleChange(null)}
                  aria-pressed={titleId === null}
                  data-testid="button-title-none"
                  className={[
                    "rounded-xl border px-3 py-2 text-left text-xs transition-colors",
                    titleId === null
                      ? "border-primary/60 bg-primary/15 text-white"
                      : "border-white/10 bg-[#080F2A]/60 text-[#B9C6EE] hover:border-white/25 hover:text-white",
                  ].join(" ")}
                >
                  <span className="block font-semibold">{t("settings.noTitle")}</span>
                  <span className="mt-0.5 block text-[10px] text-[#8593BF]">{t("settings.noTitleHint")}</span>
                </button>

                {PROFILE_TITLES.map((title) => {
                  const unlocked = titleUnlocked(title.id, titleContext);
                  const active = titleId === title.id && unlocked;
                  const label = titleText(title, lang);
                  return (
                    <button
                      key={title.id}
                      type="button"
                      onClick={() => onTitleChange(title.id)}
                      disabled={!unlocked}
                      aria-pressed={active}
                      data-testid={`button-title-${title.id}`}
                      className={[
                        "relative rounded-xl border px-3 py-2 text-left text-xs transition-colors",
                        active
                          ? "border-primary/60 bg-primary/15 text-white"
                          : "border-white/10 bg-[#080F2A]/60 text-[#B9C6EE] hover:border-white/25 hover:text-white",
                        unlocked ? "" : "cursor-not-allowed opacity-45 hover:border-white/10",
                      ].join(" ")}
                    >
                      <span className="block font-semibold">{label.label}</span>
                      <span className="mt-0.5 flex items-center gap-1 text-[10px] text-[#8593BF]">
                        {!unlocked && <Lock className="h-3 w-3 flex-none" />}
                        {label.requirement}
                      </span>
                      {active && <Check className="absolute right-2 top-2 h-3.5 w-3.5 text-primary" />}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <Input
                  value={statusDraft}
                  onChange={(event) => onStatusDraftChange(event.target.value.slice(0, STATUS_MAX_LENGTH))}
                  placeholder={t("settings.statusPlaceholder")}
                  maxLength={STATUS_MAX_LENGTH}
                  className="h-9 flex-1 border-white/10 bg-[#080F2A]/70 text-sm text-white placeholder:text-[#8593BF]"
                  data-testid="input-status"
                />
                <Button
                  size="sm"
                  onClick={onSaveStatus}
                  disabled={statusSaving}
                  className="h-9 self-end bg-primary px-4 text-sm text-white hover:bg-primary/90"
                  data-testid="button-save-status"
                >
                  {statusSaving ? t("settings.saving") : t("settings.saveStatus")}
                </Button>
              </div>
              <p className="mt-1 text-[11px] text-[#8593BF]">
                {t("settings.statusHint", { count: statusDraft.length, max: STATUS_MAX_LENGTH })}
              </p>
            </Section>

            <Section active={panel === "tag"} title={t("settings.tag")} hint={t("settings.tagHint")}>
              <div className="flex items-center gap-2">
                <Gamepad2 className="h-4 w-4 flex-none text-[#9FAEDC]" />
                <Input
                  value={tagInput}
                  onChange={(event) => onTagInputChange(event.target.value)}
                  placeholder={t("settings.tagPlaceholder")}
                  className="h-9 flex-1 border-white/10 bg-[#080F2A]/70 text-sm text-white placeholder:text-[#8593BF]"
                  maxLength={60}
                  data-testid="input-tag"
                />
                <Button
                  size="sm"
                  onClick={onSaveTag}
                  disabled={tagSaving}
                  className="h-9 px-4 bg-primary text-sm text-white hover:bg-primary/90"
                  data-testid="button-save-tag"
                >
                  {tagSaved ? (
                    <>
                      <Check className="mr-1 h-3.5 w-3.5" />
                      {t("settings.saved")}
                    </>
                  ) : (
                    t("common.save")
                  )}
                </Button>
              </div>
            </Section>

            {/* El panel de estilo trae su propia caja: se envuelve para ocultarlo. */}
            <div hidden={panel !== "style"}>
              <ProfileStylePanel
                embedded
                value={style}
                fallbackAccent={accent}
                points={points}
                username={username}
                avatarUrl={avatarUrl}
                onChange={onStyleChange}
                onExport={onExport}
                exporting={exporting}
              />
            </div>

            <Section active={panel === "account"} title={t("settings.account")}>
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                <Link href={`/perfil/${encodeURIComponent(username)}`} className="sm:flex-1">
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full border-white/15 text-[#C7D3F5]"
                    data-testid="button-view-public"
                  >
                    <Eye className="mr-1 h-4 w-4" />
                    {t("settings.viewPublic")}
                  </Button>
                </Link>
                {isAdmin && (
                  <Link href="/admin" className="sm:flex-1">
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full border-yellow-500/30 text-yellow-400 hover:bg-yellow-400/10"
                    >
                      <Shield className="mr-1 h-4 w-4" />
                      {t("settings.adminPanel")}
                    </Button>
                  </Link>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={onLogout}
                  data-testid="button-logout"
                  className="w-full border-white/15 text-[#9FAEDC] hover:border-red-400/40 hover:bg-red-400/10 hover:text-red-300 sm:w-auto"
                >
                  <LogOut className="mr-1 h-4 w-4" />
                  {t("settings.logout")}
                </Button>
              </div>
              {onExport && (
                <button
                  type="button"
                  onClick={onExport}
                  disabled={exporting}
                  data-testid="button-export-card-inline"
                  className="mt-3 inline-flex items-center gap-2 text-[11px] text-[#8593BF] transition-colors hover:text-white disabled:opacity-60"
                >
                  <Download className="h-3.5 w-3.5" />
                  {t("settings.downloadCard")}
                </button>
              )}
            </Section>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
