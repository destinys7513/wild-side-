import { useState } from "react";
import { Check, Download, Eye, Lock, Sparkles } from "lucide-react";
import BannerDecoration from "./BannerDecoration";
import ProfileFrame from "./ProfileFrame";
import FramePreviewDialog from "./FramePreviewDialog";
import { useI18n } from "@/lib/i18n";
import {
  BANNER_DECORS,
  DECOR_DENSITIES,
  DECOR_PATTERNS,
  DECOR_SPEEDS,
  decorUnlocked,
  parseBannerDecor,
  serializeBannerDecor,
  type BannerDecorSpec,
} from "@/lib/bannerDecor";
import {
  ACCENT_SWATCHES,
  BANNER_MOTIONS,
  PROFILE_FRAMES,
  PROFILE_SHAPES,
  PROFILE_THEMES,
  frameUnlocked,
  resolveAccent,
  withAlpha,
  type ProfileStyle,
} from "@/lib/profileStyle";

type ProfileStylePanelProps = {
  value: ProfileStyle;
  /** Color derivado del nombre, para previsualizar el modo automático. */
  fallbackAccent: string;
  points: number;
  username?: string | null;
  avatarUrl?: string | null;
  onChange: (next: ProfileStyle) => void;
  onExport?: () => void;
  exporting?: boolean;
  /** Dentro de un diálogo: sin tarjeta propia ni animación de entrada. */
  embedded?: boolean;
};

function SectionLabel({ children, hint }: { children: string; hint?: string }) {
  return (
    <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
      <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#9FAEDC]">{children}</h3>
      {hint && <p className="text-[11px] text-[#8593BF]">{hint}</p>}
    </div>
  );
}

function Pill({
  active,
  onClick,
  children,
  testId,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  testId: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      data-testid={testId}
      className={[
        "rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors",
        active
          ? "border-primary/60 bg-primary/15 text-white"
          : "border-white/10 bg-[#080F2A]/60 text-[#9FAEDC] hover:text-white",
      ].join(" ")}
    >
      {children}
    </button>
  );
}

function ChoiceButton({
  active,
  disabled,
  onClick,
  children,
  testId,
}: {
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
  testId: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      data-testid={testId}
      className={[
        "relative rounded-xl border px-3 py-2 text-left text-xs transition-colors",
        active
          ? "border-primary/60 bg-primary/15 text-white"
          : "border-white/10 bg-[#080F2A]/60 text-[#B9C6EE] hover:border-white/25 hover:text-white",
        disabled ? "cursor-not-allowed opacity-45 hover:border-white/10" : "",
      ].join(" ")}
    >
      {children}
      {active && <Check className="absolute right-2 top-2 h-3.5 w-3.5 text-primary" />}
    </button>
  );
}

/**
 * Panel de personalización del perfil: marco, forma del avatar, tema, acento y
 * movimiento del banner. Todo son presets, así que no hay subidas ni archivos
 * extra que guardar.
 */
export default function ProfileStylePanel({
  value,
  fallbackAccent,
  points,
  username,
  avatarUrl,
  onChange,
  onExport,
  exporting = false,
  embedded = false,
}: ProfileStylePanelProps) {
  const { t, lang } = useI18n();
  const numberLocale = lang === "es" ? "es-ES" : "en-GB";
  const accent = resolveAccent(value.accent, fallbackAccent);
  const [previewOpen, setPreviewOpen] = useState(false);
  const selectedFrame = PROFILE_FRAMES.find((frame) => frame.id === value.frame) ?? null;
  // Borrador del creador: arranca con lo que ya tenga guardado el perfil.
  const [custom, setCustom] = useState<BannerDecorSpec>(
    () => parseBannerDecor(value.bannerDecor) ?? { pattern: "aurora", color: null, speed: 2, density: 2 }
  );

  function applyCustom(next: BannerDecorSpec) {
    setCustom(next);
    onChange({ ...value, bannerDecor: serializeBannerDecor(next) });
  }

  return (
    <div
      className={
        embedded
          ? "rounded-xl border border-white/10 bg-[#080F2A]/50 p-4"
          : "surface fade-up d1 mb-6 rounded-xl border border-white/10 p-5"
      }
      data-testid="profile-style-panel"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
            <Sparkles className="h-4 w-4 text-[#C7A6FF]" />
            {t("style.panelTitle")}
          </h2>
          <p className="mt-0.5 text-xs text-[#8593BF]">{t("style.panelHint")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            data-testid="button-preview-frame"
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#080F2A]/70 px-3 py-2 text-xs font-semibold text-[#D9E2FF] transition-colors hover:border-white/30 hover:text-white"
          >
            <Eye className="h-4 w-4" />
            {t("style.preview")}
          </button>
          {onExport && (
            <button
              type="button"
              onClick={onExport}
              disabled={exporting}
              data-testid="button-export-card"
              className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#080F2A]/70 px-3 py-2 text-xs font-semibold text-[#D9E2FF] transition-colors hover:border-white/30 hover:text-white disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              {exporting ? t("style.exporting") : t("style.export")}
            </button>
          )}
        </div>
      </div>

      <div className="space-y-5">
        <div>
          <SectionLabel hint={t("style.unlockAt", { count: points.toLocaleString(numberLocale) })}>
            {t("style.frame")}
          </SectionLabel>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {PROFILE_FRAMES.map((frame) => {
              const unlocked = frameUnlocked(frame.id, points);
              const active = value.frame === frame.id;
              return (
                <ChoiceButton
                  key={frame.id}
                  active={active && unlocked}
                  disabled={!unlocked}
                  onClick={() => onChange({ ...value, frame: frame.id })}
                  testId={`button-frame-${frame.id}`}
                >
                  <span className="flex items-center gap-2">
                    <ProfileFrame frame={frame.id} shape="circle" accent={accent} className="h-8 w-8" still>
                      <span
                        className="h-full w-full"
                        style={{ background: withAlpha(accent, 0.22) }}
                      />
                    </ProfileFrame>
                    <span className="min-w-0">
                      <span className="block font-semibold">
                        {lang === "en" ? frame.labelEn ?? frame.label : frame.label}
                      </span>
                      <span className="mt-0.5 flex items-center gap-1 text-[10px] text-[#8593BF]">
                        {unlocked ? (
                          lang === "en" ? frame.hintEn ?? frame.hint : frame.hint
                        ) : frame.requires ? (
                          <>
                            <Lock className="h-3 w-3" />
                            {t("style.exclusive")}
                          </>
                        ) : (
                          <>
                            <Lock className="h-3 w-3" />
                            {t("style.unlockAt", { count: frame.minPoints.toLocaleString(numberLocale) })}
                          </>
                        )}
                      </span>
                    </span>
                  </span>
                </ChoiceButton>
              );
            })}
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <SectionLabel>{t("style.shape")}</SectionLabel>
            <div className="grid grid-cols-3 gap-2">
              {PROFILE_SHAPES.map((shape) => (
                <ChoiceButton
                  key={shape.id}
                  active={value.shape === shape.id}
                  onClick={() => onChange({ ...value, shape: shape.id })}
                  testId={`button-shape-${shape.id}`}
                >
                  <span className="font-semibold">
                    {lang === "en" ? shape.labelEn ?? shape.label : shape.label}
                  </span>
                </ChoiceButton>
              ))}
            </div>
          </div>

          <div>
            <SectionLabel>{t("style.theme")}</SectionLabel>
            <div className="grid grid-cols-3 gap-2">
              {PROFILE_THEMES.map((theme) => (
                <ChoiceButton
                  key={theme.id}
                  active={value.theme === theme.id}
                  onClick={() => onChange({ ...value, theme: theme.id })}
                  testId={`button-theme-${theme.id}`}
                >
                  <span className="font-semibold">
                    {lang === "en" ? theme.labelEn ?? theme.label : theme.label}
                  </span>
                </ChoiceButton>
              ))}
            </div>
          </div>
        </div>

        <div>
          <SectionLabel hint={value.accent ? value.accent : t("style.accentAutoHint")}>
            {t("style.accent")}
          </SectionLabel>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onChange({ ...value, accent: null })}
              aria-pressed={value.accent === null}
              data-testid="button-accent-auto"
              className={[
                "rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors",
                value.accent === null
                  ? "border-white/40 bg-white/10 text-white"
                  : "border-white/10 bg-[#080F2A]/60 text-[#9FAEDC] hover:text-white",
              ].join(" ")}
            >
              {t("style.accentAuto")}
            </button>
            {ACCENT_SWATCHES.map((swatch) => (
              <button
                key={swatch}
                type="button"
                onClick={() => onChange({ ...value, accent: swatch })}
                aria-label={t("style.accentLabel", { hex: swatch })}
                aria-pressed={value.accent?.toUpperCase() === swatch.toUpperCase()}
                data-testid={`button-accent-${swatch.slice(1)}`}
                className="flex h-7 w-7 items-center justify-center rounded-full ring-offset-2 ring-offset-[#0B142E] transition-transform hover:scale-110"
                style={{
                  background: swatch,
                  boxShadow:
                    value.accent?.toUpperCase() === swatch.toUpperCase() ? `0 0 0 2px #0B142E, 0 0 0 4px ${swatch}` : undefined,
                }}
              >
                {value.accent?.toUpperCase() === swatch.toUpperCase() && <Check className="h-3.5 w-3.5 text-[#0B142E]" />}
              </button>
            ))}
          </div>
        </div>

        <div>
          <SectionLabel hint={t("style.motionHint")}>{t("style.motion")}</SectionLabel>
          <div className="grid grid-cols-3 gap-2">
            {BANNER_MOTIONS.map((motion) => (
              <ChoiceButton
                key={motion.id}
                active={value.motion === motion.id}
                onClick={() => onChange({ ...value, motion: motion.id })}
                testId={`button-motion-${motion.id}`}
              >
                <span className="font-semibold">
                  {lang === "en" ? motion.labelEn ?? motion.label : motion.label}
                </span>
                <span className="mt-0.5 block text-[10px] text-[#8593BF]">
                  {lang === "en" ? motion.hintEn ?? motion.hint : motion.hint}
                </span>
              </ChoiceButton>
            ))}
          </div>
        </div>

        <div>
          <SectionLabel hint={t("style.decorHint")}>{t("style.decor")}</SectionLabel>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {BANNER_DECORS.map((decor) => {
              const unlocked = decorUnlocked(decor.minPoints, points);
              const serialized = serializeBannerDecor(decor.spec);
              const active = value.bannerDecor === serialized;
              return (
                <ChoiceButton
                  key={decor.id}
                  active={active && unlocked}
                  disabled={!unlocked}
                  onClick={() => onChange({ ...value, bannerDecor: serialized })}
                  testId={`button-decor-${decor.id}`}
                >
                  <span
                    className="relative mb-1.5 block h-9 w-full overflow-hidden rounded-md"
                    style={{ background: "linear-gradient(120deg, #0B142E, #1B2A55)" }}
                  >
                    <BannerDecoration decor={serialized} accent={accent} still />
                  </span>
                  <span className="block font-semibold">
                    {lang === "en" ? decor.labelEn ?? decor.label : decor.label}
                  </span>
                  <span className="mt-0.5 block text-[10px] text-[#8593BF]">
                    {unlocked
                      ? lang === "en"
                        ? decor.hintEn ?? decor.hint
                        : decor.hint
                      : t("style.unlockAt", { count: decor.minPoints.toLocaleString(numberLocale) })}
                  </span>
                </ChoiceButton>
              );
            })}
          </div>

          <details className="mt-3 rounded-xl border border-white/10 bg-[#080F2A]/50 p-3">
            <summary className="cursor-pointer text-xs font-semibold text-[#D9E2FF]">
              {t("style.decorCustom")}
            </summary>
            <div className="mt-3 space-y-3">
              <div>
                <p className="mb-1.5 text-[10px] uppercase tracking-[0.14em] text-[#8593BF]">
                  {t("style.decorPattern")}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {DECOR_PATTERNS.map((pattern) => (
                    <Pill
                      key={pattern.id}
                      active={custom.pattern === pattern.id}
                      onClick={() => applyCustom({ ...custom, pattern: pattern.id })}
                      testId={`button-decor-pattern-${pattern.id}`}
                    >
                      {lang === "en" ? pattern.labelEn ?? pattern.label : pattern.label}
                    </Pill>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-[10px] uppercase tracking-[0.14em] text-[#8593BF]">
                  {t("style.decorColor")}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <Pill
                    active={custom.color === null}
                    onClick={() => applyCustom({ ...custom, color: null })}
                    testId="button-decor-color-auto"
                  >
                    {t("style.accentAuto")}
                  </Pill>
                  {ACCENT_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => applyCustom({ ...custom, color: swatch })}
                      aria-label={t("style.accentLabel", { hex: swatch })}
                      aria-pressed={custom.color?.toUpperCase() === swatch.toUpperCase()}
                      data-testid={`button-decor-color-${swatch.slice(1)}`}
                      className="h-6 w-6 rounded-full transition-transform hover:scale-110"
                      style={{
                        background: swatch,
                        boxShadow:
                          custom.color?.toUpperCase() === swatch.toUpperCase()
                            ? `0 0 0 2px #0B142E, 0 0 0 4px ${swatch}`
                            : undefined,
                      }}
                    />
                  ))}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="mb-1.5 text-[10px] uppercase tracking-[0.14em] text-[#8593BF]">
                    {t("style.decorSpeed")}
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {DECOR_SPEEDS.map((speed) => (
                      <Pill
                        key={speed.id}
                        active={custom.speed === speed.id}
                        onClick={() => applyCustom({ ...custom, speed: speed.id })}
                        testId={`button-decor-speed-${speed.id}`}
                      >
                        {lang === "en" ? speed.labelEn ?? speed.label : speed.label}
                      </Pill>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-[10px] uppercase tracking-[0.14em] text-[#8593BF]">
                    {t("style.decorDensity")}
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {DECOR_DENSITIES.map((density) => (
                      <Pill
                        key={density.id}
                        active={custom.density === density.id}
                        onClick={() => applyCustom({ ...custom, density: density.id })}
                        testId={`button-decor-density-${density.id}`}
                      >
                        {lang === "en" ? density.labelEn ?? density.label : density.label}
                      </Pill>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </details>
        </div>
      </div>

      <FramePreviewDialog
        frame={selectedFrame}
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        points={points}
        accent={accent}
        username={username}
        avatarUrl={avatarUrl}
        shape={value.shape}
      />
    </div>
  );
}
