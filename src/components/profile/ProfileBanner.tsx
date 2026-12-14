import { useEffect, useRef, useState } from "react";
import { bannerLayout, isVideoSource } from "@/lib/profileMedia";
import { motionSpec, type BannerMotion } from "@/lib/profileStyle";

type ProfileBannerProps = {
  src: string;
  motion?: BannerMotion;
  /** Detiene las animaciones mientras hay un diálogo encima. */
  paused?: boolean;
};

/**
 * Banner del perfil.
 *
 * La imagen (o el vídeo) cubre toda la tarjeta. Las imágenes horizontales y
 * panorámicas se recortan para llenar el marco; las cuadradas y verticales se
 * ven enteras sobre un fondo difuminado. El movimiento (zoom lento y barrido
 * de luz) lo decide el ajuste del perfil y se aplica igual a cualquier imagen o
 * vídeo; solo se detiene si se elige "Quieto".
 */
export default function ProfileBanner({ src, motion = "soft", paused = false }: ProfileBannerProps) {
  const imageRef = useRef<HTMLImageElement | HTMLVideoElement>(null);
  const [imageRatio, setImageRatio] = useState(0);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(true);

  const video = isVideoSource(src);
  const spec = motionSpec(paused ? "off" : motion);

  // Un data URL o una imagen en caché puede terminar de cargar antes de que
  // React enganche `onLoad`, así que se mide en cuanto el navegador la tiene.
  useEffect(() => {
    setImageRatio(0);
    setReady(false);

    const media = imageRef.current;
    if (!(media instanceof HTMLImageElement) || !media.complete) return;
    if (media.naturalWidth > 0 && media.naturalHeight > 0) {
      setImageRatio(media.naturalWidth / media.naturalHeight);
      setReady(true);
    }
  }, [src]);

  // Con un diálogo encima no se ve el banner: pausar el vídeo ahorra decodificar
  // y componer frames que nadie mira.
  useEffect(() => {
    const media = imageRef.current;
    if (!(media instanceof HTMLVideoElement)) return;
    if (paused) media.pause();
    else void media.play().catch(() => {});
  }, [paused, src]);

  function measure(media: HTMLImageElement | HTMLVideoElement) {
    // Un vídeo mide en `videoWidth/videoHeight`; una imagen en `natural*`.
    const width = media instanceof HTMLVideoElement ? media.videoWidth : media.naturalWidth;
    const height = media instanceof HTMLVideoElement ? media.videoHeight : media.naturalHeight;
    if (width > 0 && height > 0) setImageRatio(width / height);
    setReady(true);
  }

  const layout = video ? "fill" : bannerLayout(imageRatio);

  const objectPosition = layout === "fill" && !video ? { objectPosition: "50% 32%" } : undefined;
  // En modo `fit` la imagen se dibuja en una caja con su propia proporción y se
  // funden sus bordes reales; con `object-contain` el fundido caía en el marco
  // vacío y el rectángulo seguía viéndose duro.
  const fitMask = {
    maskImage: "linear-gradient(to right, transparent, #000 22%, #000 78%, transparent)",
    WebkitMaskImage: "linear-gradient(to right, transparent, #000 22%, #000 78%, transparent)",
  } as const;

  // El fondo difuminado solo hace falta cuando la imagen no llena la tarjeta
  // (verticales y cuadradas). En las horizontales queda tapado por la propia
  // imagen, así que pintarlo sería un desenfoque a pantalla completa por frame:
  // eso era lo que hundía los FPS en equipos sin aceleración gráfica.
  const showBackdrop = layout === "fit";
  const backdrop = video ? (
    <div
      aria-hidden="true"
      className="absolute inset-0"
      style={{ background: "linear-gradient(120deg, #0B142E, #121A38 60%, #0B142E)" }}
    />
  ) : (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      decoding="async"
      className="absolute inset-0 h-full w-full scale-105 object-cover opacity-55 blur-xl saturate-125"
    />
  );

  return (
    <div
      className="absolute inset-0 overflow-hidden"
      data-testid="profile-banner"
      data-layout={layout}
      data-motion={paused ? "paused" : motion}
      data-media={video ? "video" : "image"}
    >
      {showBackdrop && backdrop}
      <div className="absolute inset-0 bg-[#0B142E]/35" />

      <div className="absolute inset-0">
        <div
          className={spec.kenBurns ? "pl-kenburns absolute inset-0" : "absolute inset-0"}
          style={
            spec.kenBurns
              ? ({
                  "--pl-kb-scale": String(spec.scale),
                  "--pl-kb-duration": `${spec.durationSeconds}s`,
                } as React.CSSProperties)
              : undefined
          }
        >
          {layout === "fit" ? (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="relative h-full" style={{ aspectRatio: String(imageRatio || 1) }}>
                {video ? (
                  <video
                    ref={imageRef as React.RefObject<HTMLVideoElement>}
                    src={src}
                    aria-hidden="true"
                    muted
                    loop
                    autoPlay
                    playsInline
                    preload="metadata"
                    onLoadedMetadata={(event) => measure(event.currentTarget)}
                    style={fitMask}
                    className={`h-full w-full object-cover transition-opacity duration-300 ease-out ${ready ? "opacity-100" : "opacity-0"}`}
                    data-testid="profile-banner-video"
                  />
                ) : (
                  <img
                    ref={imageRef as React.RefObject<HTMLImageElement>}
                    src={src}
                    alt=""
                    aria-hidden="true"
                    decoding="async"
                    onLoad={(event) => measure(event.currentTarget)}
                    onError={() => setReady(true)}
                    style={fitMask}
                    className={`h-full w-full object-cover transition-opacity duration-300 ease-out ${ready ? "opacity-100" : "opacity-0"}`}
                    data-testid="profile-banner-image"
                  />
                )}
              </div>
            </div>
          ) : video ? (
            <video
              ref={imageRef as React.RefObject<HTMLVideoElement>}
              src={src}
              aria-hidden="true"
              muted
              loop
              autoPlay
              playsInline
              preload="metadata"
              onLoadedMetadata={(event) => measure(event.currentTarget)}
              className={`h-full w-full object-cover transition-opacity duration-300 ease-out ${ready ? "opacity-100" : "opacity-0"}`}
              data-testid="profile-banner-video"
            />
          ) : (
            <img
              ref={imageRef as React.RefObject<HTMLImageElement>}
              src={src}
              alt=""
              aria-hidden="true"
              decoding="async"
              onLoad={(event) => measure(event.currentTarget)}
              onError={() => setReady(true)}
              style={objectPosition}
              className={`h-full w-full object-cover transition-opacity duration-300 ease-out ${ready ? "opacity-100" : "opacity-0"}`}
              data-testid="profile-banner-image"
            />
          )}
        </div>
      </div>

      {spec.sweep && (
        <div
          aria-hidden="true"
          className="pl-sweep pointer-events-none absolute -top-1/4 left-0 h-[150%] w-1/2 bg-gradient-to-r from-transparent via-white/[0.075] to-transparent"
          style={{ "--pl-sweep-duration": `${spec.sweepSeconds}s` } as React.CSSProperties}
        />
      )}

      {layout === "fit" && ready && (
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B142E]/80 via-transparent to-[#0B142E]/80" />
      )}

      {video && (
        <button
          type="button"
          onClick={(event) => {
            const element = event.currentTarget.parentElement?.querySelector("video[data-testid='profile-banner-video']");
            if (!(element instanceof HTMLVideoElement)) return;
            if (element.paused) {
              void element.play();
              setPlaying(true);
            } else {
              element.pause();
              setPlaying(false);
            }
          }}
          aria-label={playing ? "Pausar el vídeo del banner" : "Reproducir el vídeo del banner"}
          className="absolute left-3 top-3 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-[#080F2A]/70 text-[#D9E2FF] backdrop-blur transition-colors hover:bg-[#080F2A] hover:text-white"
        >
          {playing ? (
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
              <rect x="6" y="5" width="4" height="14" rx="1" />
              <rect x="14" y="5" width="4" height="14" rx="1" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
              <path d="M8 5.5v13l11-6.5z" />
            </svg>
          )}
        </button>
      )}
    </div>
  );
}
