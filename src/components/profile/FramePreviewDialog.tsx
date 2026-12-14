import { Link } from "wouter";
import { CheckCircle, Lock, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import ProfileFrame from "./ProfileFrame";
import { useI18n } from "@/lib/i18n";
import {
  frameProgress,
  frameUnlocked,
  pointsToUnlock,
  withAlpha,
  type FrameOption,
  type ProfileShape,
} from "@/lib/profileStyle";

type FramePreviewDialogProps = {
  frame: FrameOption | null;
  points: number;
  accent: string;
  username?: string | null;
  avatarUrl?: string | null;
  /** Forma elegida en el perfil; por defecto squircle. */
  shape?: ProfileShape;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Vista previa de un marco a tamaño real.
 *
 * El avatar del diálogo usa las mismas medidas que la cabecera del perfil
 * (`h-24` en móvil y `h-28` en escritorio), así que lo que se ve aquí es
 * exactamente lo que se verá en la tarjeta. Funciona igual con marcos
 * bloqueados: se muestran sin desbloquear, solo para decidir cuál perseguir.
 */
export default function FramePreviewDialog({
  frame,
  points,
  accent,
  username,
  avatarUrl,
  shape = "squircle",
  open,
  onOpenChange,
}: FramePreviewDialogProps) {
  const { t, lang } = useI18n();
  const numberLocale = lang === "es" ? "es-ES" : "en-GB";
  const frameLabel = frame ? (lang === "en" ? frame.labelEn ?? frame.label : frame.label) : t("framePreview.frame");
  const frameHint = frame ? (lang === "en" ? frame.hintEn ?? frame.hint : frame.hint) : "";
  const shapeLabel =
    shape === "circle"
      ? t("framePreview.shapeCircle")
      : shape === "hexagon"
        ? t("framePreview.shapeHex")
        : t("framePreview.shapeSquircle");
  const frameId = frame?.id ?? "aura";
  const unlocked = frameUnlocked(frameId, points);
  const missing = pointsToUnlock(frameId, points);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Sin `.surface`: esa clase fija `position: relative` y sacaría el panel
          del centro que marca el diálogo. */}
      <DialogContent
        className="max-w-lg border-white/10 bg-[#0F1832] text-white shadow-2xl"
        data-testid="frame-preview-dialog"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-semibold">
            <Sparkles className="h-4 w-4 text-primary" />
            {frameLabel}
          </DialogTitle>
          <DialogDescription className="text-xs text-[#9FAEDC]">
            {t("framePreview.about", { hint: frameHint })}
          </DialogDescription>
        </DialogHeader>

        <div
          className="relative overflow-hidden rounded-xl border border-white/10 p-4"
          style={{
            background: `radial-gradient(120% 150% at 18% 0%, ${withAlpha(accent, 0.28)}, rgba(11,20,46,0.92) 62%), linear-gradient(120deg, #0B142E, #121A38)`,
          }}
        >
          <div className="flex items-center gap-4">
            <ProfileFrame frame={frameId} shape={shape} accent={accent} className="h-24 w-24 sm:h-28 sm:w-28">
              {avatarUrl ? (
                <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <span
                  className="flex h-full w-full items-center justify-center text-3xl font-black"
                  style={{
                    background: `radial-gradient(circle at 30% 25%, ${withAlpha(accent, 0.33)}, ${withAlpha(accent, 0.08)} 70%)`,
                    color: accent,
                  }}
                >
                  {(username ?? "?").slice(0, 1).toUpperCase()}
                </span>
              )}
            </ProfileFrame>

            <div className="min-w-0">
              <p className="truncate text-lg font-bold text-white">
                {username || t("framePreview.ownName")}
              </p>
              <p className="mt-0.5 text-xs text-[#9FAEDC]">
                {frame?.requires
                  ? t("style.exclusiveHint")
                  : frame && frame.minPoints > 0
                    ? t("framePreview.unlockAt", { points: frame.minPoints.toLocaleString(numberLocale) })
                    : t("framePreview.available")}
              </p>
              <p className="mt-2 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] text-[#B9C6EE]">
                {t("framePreview.shape", { shape: shapeLabel })}
              </p>
            </div>
          </div>
        </div>

        {unlocked ? (
          <p className="flex items-center gap-2 text-sm text-emerald-400">
            <CheckCircle className="h-4 w-4" />
            {t("framePreview.have")}
          </p>
        ) : frame?.requires ? (
          <p className="flex items-start gap-2 text-sm text-[#FDE68A]">
            <Lock className="mt-0.5 h-4 w-4 flex-none" />
            {t("style.exclusiveHint")}
          </p>
        ) : (
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs text-[#9FAEDC]">
              <span className="inline-flex items-center gap-1">
                <Lock className="h-3 w-3" />
                {t("framePreview.locked")}
              </span>
              <span>{t("framePreview.missing", { points: missing.toLocaleString(numberLocale) })}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-[#080F2A] ring-1 ring-white/[0.06]">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${frameProgress(points, frame?.minPoints ?? 0)}%` }}
              />
            </div>
          </div>
        )}

        <DialogFooter>
          <Link href="/perfil">
            <Button variant="outline" className="border-white/15 text-[#C7D3F5]">
              {unlocked ? t("framePreview.choose") : t("framePreview.see")}
            </Button>
          </Link>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
