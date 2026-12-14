import type { CSSProperties, ReactNode } from "react";
import { withAlpha } from "@/lib/profileStyle";
import { parseBannerDecor, type DecorDensity, type DecorSpeed } from "@/lib/bannerDecor";

/** Multiplicador de duración: 1 = normal, 3 = casi la mitad de tiempo. */
const SPEED: Record<DecorSpeed, number> = { 1: 1.7, 2: 1, 3: 0.6 };
/** Cuántos puntos o líneas pinta cada nivel de cantidad. */
const COUNT: Record<DecorDensity, number> = { 1: 9, 2: 16, 3: 26 };

/** Número estable entre 0 y 1: la misma decoración se ve igual siempre. */
function rand(i: number, salt: number): number {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

type BannerDecorationProps = {
  /** Texto guardado (`forma|color|velocidad|cantidad`). Vacío = sin decoración. */
  decor: string;
  accent: string;
  /** Sin animación: para las miniaturas del selector. */
  still?: boolean;
};

/**
 * Decoración del banner.
 *
 * Discord usa capas PNG animadas. Aquí cada decoración son capas CSS: puntos,
 * líneas y degradados que solo mueven `transform`, `opacity` o
 * `background-position`. No hay imágenes ni desenfoques animados, así que se
 * pinta barato y se ve igual en el perfil propio y en el público.
 */
export default function BannerDecoration({ decor, accent, still = false }: BannerDecorationProps) {
  const spec = parseBannerDecor(decor);
  if (!spec) return null;

  const color = spec.color ?? accent;
  const factor = SPEED[spec.speed];
  const count = COUNT[spec.density];

  /** Estilo de animación de una capa. */
  const anim = (name: string, base: number, delay = 0, ease = "linear"): CSSProperties =>
    ({
      "--bd-name": name,
      "--bd-dur": `${(base * factor).toFixed(1)}s`,
      "--bd-ease": ease,
      animationDelay: `${delay}s`,
    }) as CSSProperties;

  const layers: ReactNode[] = [];

  switch (spec.pattern) {
    case "aurora": {
      const spots = [
        { left: -14, top: -34, width: 74, height: 130, alpha: 0.5 },
        { left: 42, top: -12, width: 58, height: 96, alpha: 0.42 },
        { left: 16, top: 38, width: 68, height: 108, alpha: 0.34 },
      ];
      spots.forEach((spot, i) => {
        layers.push(
          <span
            key={`a${i}`}
            className="bd-anim absolute rounded-full"
            style={{
              left: `${spot.left}%`,
              top: `${spot.top}%`,
              width: `${spot.width}%`,
              height: `${spot.height}%`,
              background: `radial-gradient(closest-side, ${withAlpha(color, spot.alpha)}, transparent 74%)`,
              mixBlendMode: "screen",
              ...anim("bd-drift", 20 + i * 5, -i * 4, "ease-in-out"),
            }}
          />,
        );
      });
      break;
    }

    case "stars": {
      for (let i = 0; i < count; i++) {
        const size = 0.5 + rand(i, 1) * 1.1;
        layers.push(
          <span
            key={`s${i}`}
            className="bd-anim absolute rounded-full"
            style={{
              left: `${rand(i, 2) * 100}%`,
              top: `${rand(i, 3) * 100}%`,
              width: `${size}%`,
              aspectRatio: "1",
              background: i % 4 === 0 ? "#FFFFFF" : color,
              boxShadow: `0 0 6px ${withAlpha(color, 0.8)}`,
              ...anim("bd-twinkle", 3 + rand(i, 4) * 3, -rand(i, 5) * 6, "ease-in-out"),
            }}
          />,
        );
      }
      break;
    }

    case "grid": {
      layers.push(
        <span
          key="grid"
          className="bd-anim absolute inset-0"
          style={{
            backgroundImage: `linear-gradient(${withAlpha(color, 0.32)} 1px, transparent 1px), linear-gradient(90deg, ${withAlpha(color, 0.32)} 1px, transparent 1px)`,
            backgroundSize: "42px 42px",
            maskImage: "radial-gradient(120% 100% at 50% 100%, #000 20%, transparent 78%)",
            WebkitMaskImage: "radial-gradient(120% 100% at 50% 100%, #000 20%, transparent 78%)",
            ...anim("bd-grid", 14),
          }}
        />,
      );
      break;
    }

    case "scan": {
      layers.push(
        <span
          key="lines"
          className="absolute inset-0"
          style={{
            backgroundImage: `repeating-linear-gradient(180deg, ${withAlpha(color, 0.16)} 0 1px, transparent 1px 4px)`,
            opacity: 0.7,
          }}
        />,
        <span
          key="band"
          className="bd-anim absolute inset-x-0 top-0"
          style={{
            height: "22%",
            background: `linear-gradient(180deg, transparent, ${withAlpha(color, 0.5)}, transparent)`,
            ...anim("bd-scan", 6, 0, "ease-in-out"),
          }}
        />,
      );
      break;
    }

    case "rain": {
      for (let i = 0; i < count; i++) {
        layers.push(
          <span
            key={`r${i}`}
            className="bd-anim absolute top-0"
            style={{
              left: `${rand(i, 6) * 100}%`,
              width: "1px",
              height: `${8 + rand(i, 7) * 16}%`,
              background: `linear-gradient(180deg, transparent, ${withAlpha(color, 0.7)})`,
              ...anim("bd-fall", 2.4 + rand(i, 8) * 2.4, -rand(i, 9) * 5),
            }}
          />,
        );
      }
      break;
    }

    case "embers": {
      for (let i = 0; i < count; i++) {
        const size = 0.6 + rand(i, 10) * 1.2;
        layers.push(
          <span
            key={`e${i}`}
            className="bd-anim absolute bottom-0 rounded-full"
            style={{
              left: `${rand(i, 11) * 100}%`,
              width: `${size}%`,
              aspectRatio: "1",
              background: i % 3 === 0 ? "#FDE68A" : "#FB923C",
              boxShadow: "0 0 8px rgba(251, 146, 60, 0.9)",
              ...anim("bd-rise", 5 + rand(i, 12) * 5, -rand(i, 13) * 8, "ease-in-out"),
            }}
          />,
        );
      }
      break;
    }

    case "bokeh": {
      for (let i = 0; i < count; i++) {
        const size = 3 + rand(i, 14) * 7;
        layers.push(
          <span
            key={`b${i}`}
            className="bd-anim absolute rounded-full"
            style={{
              left: `${rand(i, 15) * 92}%`,
              top: `${rand(i, 16) * 88}%`,
              width: `${size}%`,
              aspectRatio: "1",
              background: `radial-gradient(closest-side, ${withAlpha(color, 0.5)}, transparent 76%)`,
              ...anim("bd-float", 9 + rand(i, 17) * 7, -rand(i, 18) * 9, "ease-in-out"),
            }}
          />,
        );
      }
      break;
    }

    case "circuit": {
      layers.push(
        <span
          key="grid"
          className="absolute inset-0"
          style={{
            backgroundImage: `linear-gradient(${withAlpha(color, 0.2)} 1px, transparent 1px), linear-gradient(90deg, ${withAlpha(color, 0.2)} 1px, transparent 1px)`,
            backgroundSize: "30px 30px",
            maskImage: "radial-gradient(100% 100% at 50% 50%, #000 30%, transparent 82%)",
            WebkitMaskImage: "radial-gradient(100% 100% at 50% 50%, #000 30%, transparent 82%)",
          }}
        />,
      );
      for (let i = 0; i < count; i++) {
        layers.push(
          <span
            key={`n${i}`}
            className="bd-anim absolute rounded-full"
            style={{
              left: `${Math.round(rand(i, 19) * 10) * 10}%`,
              top: `${Math.round(rand(i, 20) * 10) * 10}%`,
              width: "0.9%",
              aspectRatio: "1",
              background: color,
              boxShadow: `0 0 10px ${withAlpha(color, 0.9)}`,
              ...anim("bd-pulse", 2.6, -rand(i, 21) * 3, "ease-in-out"),
            }}
          />,
        );
      }
      break;
    }

    case "waves": {
      for (let i = 0; i < 3; i++) {
        layers.push(
          <span
            key={`w${i}`}
            className="bd-anim absolute rounded-full"
            style={{
              left: "50%",
              bottom: "-40%",
              width: "90%",
              aspectRatio: "1",
              marginLeft: "-45%",
              border: `1px solid ${withAlpha(color, 0.5)}`,
              ...anim("bd-wave", 7, -i * 2.3, "ease-out"),
            }}
          />,
        );
      }
      break;
    }

    case "hexes": {
      layers.push(
        <span
          key="hex"
          className="bd-anim absolute inset-0"
          style={{
            backgroundImage: [
              `repeating-linear-gradient(60deg, ${withAlpha(color, 0.26)} 0 1px, transparent 1px 34px)`,
              `repeating-linear-gradient(-60deg, ${withAlpha(color, 0.26)} 0 1px, transparent 1px 34px)`,
              `repeating-linear-gradient(0deg, ${withAlpha(color, 0.16)} 0 1px, transparent 1px 34px)`,
            ].join(","),
            maskImage: "radial-gradient(100% 100% at 50% 50%, #000 30%, transparent 80%)",
            WebkitMaskImage: "radial-gradient(100% 100% at 50% 50%, #000 30%, transparent 80%)",
            ...anim("bd-breathe", 9, 0, "ease-in-out"),
          }}
        />,
      );
      break;
    }

    case "glitch": {
      const bands = [
        { top: 18, height: 6, tint: color },
        { top: 46, height: 3, tint: "#22D3EE" },
        { top: 72, height: 9, tint: color },
      ];
      bands.forEach((band, i) => {
        layers.push(
          <span
            key={`g${i}`}
            className="bd-anim absolute inset-x-0"
            style={{
              top: `${band.top}%`,
              height: `${band.height}%`,
              background: `linear-gradient(90deg, transparent, ${withAlpha(band.tint, 0.55)}, transparent)`,
              mixBlendMode: "screen",
              ...anim("bd-glitch", 4 + i, -i * 1.3, "steps(6, end)"),
            }}
          />,
        );
      });
      break;
    }
  }

  // `span` y no `div`: el selector de la tienda mete la vista previa dentro de
  // un botón, y un botón solo admite contenido en línea.
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 block overflow-hidden ${still ? "bd-still" : ""}`}
      data-testid="banner-decoration"
      data-decor={spec.pattern}
    >
      {layers}
    </span>
  );
}
