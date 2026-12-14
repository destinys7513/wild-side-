import type { CSSProperties, ReactNode } from "react";
import { withAlpha, type ProfileFrameId, type ProfileShape } from "@/lib/profileStyle";

type ProfileFrameProps = {
  frame: ProfileFrameId;
  shape: ProfileShape;
  accent: string;
  children: ReactNode;
  className?: string;
  /** Sin animaciones: para miniaturas y rejillas con muchos marcos. */
  still?: boolean;
};

const RADIUS: Record<ProfileShape, string> = {
  squircle: "26%",
  circle: "9999px",
  hexagon: "50%",
};

const HEX_CLIP = "polygon(50% 0%, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%)";

/**
 * 1 unidad = 1 % del ancho del marco (`cqw`).
 *
 * Los bordes, halos y desenfoques iban en píxeles fijos: 2 px se veían gruesos
 * en la rejilla de la tienda (56 px) y finos en el perfil (112 px). Con `cqw`
 * el marco se ve igual en cualquier tamaño. El contenedor es el propio marco
 * (`containerType: "size"`).
 */
const u = (n: number) => `${n}cqw`;

/**
 * Grosor del anillo en porcentaje del ancho del avatar.
 *
 * Antes iba en píxeles fijos: 3 px se veían en la rejilla de la tienda (56 px)
 * y desaparecían en el perfil (112 px), así que el marco parecía plano. En
 * porcentaje el marco crece con el avatar.
 */
const RING_WIDTH: Record<ProfileFrameId, number> = {
  none: 1.5,
  aura: 4,
  gradient: 6,
  oraculo: 5,
  duo: 0,
  corners: 0,
  rings: 4,
  shards: 6,
  flare: 6,
  orbit: 6,
  circuit: 6,
  crown: 4.5,
  prism: 6,
  eclipse: 7,
  nebula: 7,
  halo: 4.5,
  spark: 4.5,
  comet: 5,
  tide: 6,
  vault: 6,
  royal: 7,
  nova: 4.5,
  relic: 6,
  void: 8,
  chroma: 7,
  forge: 6,
  solar: 6,
  witness: 7,
};

/** Relleno del anillo: degradados y arcos hechos con gradientes cónicos. */
function framePaint(frame: ProfileFrameId, accent: string): string | null {
  switch (frame) {
    case "none":
      return "rgba(255, 255, 255, 0.16)";
    case "aura":
      return `linear-gradient(170deg, ${withAlpha(accent, 0.95)}, ${withAlpha(accent, 0.25)})`;
    case "gradient":
      return `linear-gradient(150deg, ${accent}, #7C5CFF 55%, #22D3EE)`;
    case "oraculo":
      return `conic-gradient(from 25deg, #FDE68A 0deg 40deg, ${withAlpha(accent, 0.9)} 70deg 150deg, #7C5CFF 185deg 250deg, ${withAlpha(accent, 0.5)} 290deg 334deg, transparent 334deg 360deg)`;
    case "shards":
      return `conic-gradient(from 14deg, ${accent} 0deg 58deg, transparent 58deg 104deg, #22D3EE 104deg 158deg, transparent 158deg 208deg, ${accent} 208deg 264deg, transparent 264deg 360deg)`;
    case "rings":
      return "rgba(255, 255, 255, 0.1)";
    case "flare":
      return `conic-gradient(from 205deg, transparent 0deg 96deg, ${withAlpha(accent, 0.35)} 118deg, ${accent} 134deg, #FFFFFF 141deg, ${accent} 148deg, ${withAlpha(accent, 0.35)} 164deg, transparent 186deg 360deg)`;
    case "crown":
      return `linear-gradient(180deg, ${withAlpha(accent, 0.85)}, ${withAlpha(accent, 0.2)})`;
    case "orbit":
      return `conic-gradient(from 0deg, transparent 0deg 40deg, ${accent} 40deg 180deg, ${withAlpha(accent, 0.15)} 180deg 300deg, transparent 300deg 360deg)`;
    case "circuit":
      return `repeating-conic-gradient(from 0deg, ${accent} 0deg 5deg, transparent 5deg 13deg)`;
    case "eclipse":
      return `conic-gradient(from 80deg, ${accent} 0deg, ${withAlpha(accent, 0.05)} 90deg, transparent 190deg, ${withAlpha(accent, 0.4)} 300deg, ${accent} 360deg)`;
    case "nebula":
      return `conic-gradient(from 20deg, #8B6BE8, #22D3EE 80deg, transparent 150deg, #F472B6 220deg, transparent 300deg, #8B6BE8 360deg)`;
    case "halo":
      return "rgba(255, 255, 255, 0.12)";
    case "prism":
      return "conic-gradient(from 0deg, #8B6BE8, #22D3EE, #34D399, #FBBF24, #F472B6, #8B6BE8)";
    case "spark":
      return `linear-gradient(160deg, ${withAlpha(accent, 0.6)}, ${withAlpha(accent, 0.12)})`;
    case "comet":
      return "rgba(255, 255, 255, 0.1)";
    case "tide":
      return "rgba(255, 255, 255, 0.08)";
    case "vault":
      return `conic-gradient(from 0deg, ${accent} 0deg 28deg, transparent 28deg 92deg, ${withAlpha(accent, 0.45)} 92deg 108deg, transparent 108deg 246deg, ${accent} 246deg 296deg, transparent 296deg 360deg)`;
    case "royal":
      return `conic-gradient(from 210deg, ${accent} 0deg, ${withAlpha(accent, 0.18)} 70deg, transparent 150deg, ${withAlpha(accent, 0.55)} 262deg, ${accent} 360deg)`;
    case "nova":
      return "rgba(255, 255, 255, 0.12)";
    case "relic":
      return "linear-gradient(160deg, #FDE68A, #B45309)";
    case "void":
      return "#05070E";
    case "chroma":
      return "conic-gradient(from 0deg, #FF6B8A, #FFD24D, #45E6A6, #36C7FF, #A96BFF, #FF6B8A)";
    case "forge":
      return `conic-gradient(from 200deg, ${withAlpha(accent, 0.85)} 0deg 46deg, #F97316 90deg, transparent 190deg 250deg, ${withAlpha(accent, 0.6)} 320deg 360deg)`;
    case "solar":
      return "linear-gradient(170deg, #FFE08A, #F59E0B)";
    case "witness":
      return "conic-gradient(from 45deg, #FDE68A, #FFFFFF 25%, #B45309 50%, #FFFFFF 75%, #FDE68A)";
    default:
      return null;
  }
}

/** Anillo que gira: cubre la banda justo fuera del avatar. */
const BAND_FRAMES: ProfileFrameId[] = [
  "orbit",
  "prism",
  "circuit",
  "eclipse",
  "nebula",
  "tide",
  "vault",
  "royal",
  "chroma",
  "solar",
  "witness",
  "oraculo",
];

/**
 * Marco del avatar.
 *
 * Todo se mide en porcentaje del avatar: el anillo, los adornos y los puntos.
 * Así el mismo marco se ve igual de grueso en la rejilla de la tienda (56 px)
 * que en el perfil (112 px). Las capas decorativas van por fuera del aro, que
 * es la única zona que no tapa la foto.
 */
export default function ProfileFrame({ frame, shape, accent, children, className = "", still = false }: ProfileFrameProps) {
  const radius = RADIUS[shape];
  const clipPath = shape === "hexagon" ? HEX_CLIP : undefined;
  const ringWidth = RING_WIDTH[frame];
  const paint = framePaint(frame, accent);
  const band = BAND_FRAMES.includes(frame);
  const glowing =
    frame === "aura" ||
    frame === "prism" ||
    frame === "orbit" ||
    frame === "nebula" ||
    frame === "eclipse" ||
    frame === "royal" ||
    frame === "nova" ||
    frame === "chroma" ||
    frame === "oraculo" ||
    frame === "void";

  const wrapperStyle: CSSProperties = {
    borderRadius: radius,
    clipPath,
    padding: `${ringWidth}%`,
    background: paint ?? "transparent",
    boxShadow:
      frame === "duo"
        ? `0 0 0 ${u(1.8)} ${withAlpha(accent, 0.95)}, 0 0 0 ${u(3.6)} #0B142E, 0 0 0 ${u(4.5)} ${withAlpha(accent, 0.45)}`
        : frame === "aura"
          ? `0 16px 38px -22px ${accent}`
          : `0 14px 32px -22px rgba(0, 0, 0, 0.9)`,
  };

  /** Punto brillante colocado por ángulo y radio, en % del marco. */
  const dot = (
    key: string | number,
    angle: number,
    radiusPct: number,
    sizePct: number,
    color: string,
    glow: string,
    delay?: string,
  ) => {
    const rad = (angle * Math.PI) / 180;
    return (
      <span
        key={key}
        className={`pl-frame-twinkle absolute rounded-full`}
        style={{
          left: `${50 + radiusPct * Math.sin(rad)}%`,
          top: `${50 - radiusPct * Math.cos(rad)}%`,
          width: `${sizePct}%`,
          aspectRatio: "1",
          marginLeft: `-${sizePct / 2}%`,
          marginTop: `-${sizePct / 2}%`,
          background: color,
          // `box-shadow` no acepta porcentajes: con `%` el navegador tiraba la
          // regla y los puntos no tenían brillo.
          boxShadow: `0 0 ${u(sizePct * 1.2)} ${glow}`,
          animationDelay: delay,
        }}
      />
    );
  };

  return (
    // El marco es su propio contenedor: los bordes, halos y puntos de dentro
    // miden en `cqw` y escalan con él.
    <div
      className={`relative flex-none ${still ? "pl-frame-still" : ""} ${className}`}
      data-testid="profile-frame"
      data-frame={frame}
      data-shape={shape}
      style={{ containerType: "size" }}
    >
      {/* Glow estático: animar un desenfoque se come frames en equipos sin GPU. */}
      {glowing && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute rounded-[inherit]"
          style={{
            inset: "-8%",
            background: withAlpha(accent, frame === "aura" ? 0.35 : frame === "nebula" ? 0.6 : 0.5),
            filter: `blur(${u(20)})`,
          }}
        />
      )}

      {band && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute"
          style={{ inset: "-4.5%", borderRadius: radius, clipPath }}
        >
          <span
            className={
              frame === "orbit" || frame === "solar"
                ? "pl-frame-spin absolute inset-0"
                : frame === "nebula"
                  ? "pl-frame-spin-slow absolute inset-0"
                  : "pl-frame-spin absolute inset-0"
            }
            style={{
              borderRadius: radius,
              clipPath,
              background: paint ?? undefined,
              maskImage: "radial-gradient(circle, transparent 0 66%, #000 72% 100%)",
              WebkitMaskImage: "radial-gradient(circle, transparent 0 66%, #000 72% 100%)",
              opacity: 0.95,
            }}
          />
        </span>
      )}

      {frame === "rings" && (
        <span aria-hidden="true" className="pointer-events-none absolute inset-0">
          <span
            className="absolute rounded-full border"
            style={{ inset: "-5%", borderColor: withAlpha(accent, 0.55), borderWidth: u(0.9) }}
          />
          <span
            className="absolute rounded-full border"
            style={{ inset: "-10%", borderColor: withAlpha(accent, 0.22), borderWidth: u(0.9) }}
          />
          <span className="pl-frame-spin absolute inset-0">
            {dot("r1", 0, 56, 7, accent, withAlpha(accent, 0.9))}
          </span>
          <span className="pl-frame-spin-reverse absolute inset-0">
            {dot("r2", 180, 56, 5, "#22D3EE", "rgba(34, 211, 238, 0.9)")}
          </span>
        </span>
      )}

      {frame === "flare" && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute"
          style={{
            right: "-2%",
            top: "-2%",
            width: "14%",
            aspectRatio: "1",
            background: accent,
            clipPath: "polygon(50% 0%, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0% 50%, 38% 38%)",
            filter: `drop-shadow(0 0 ${u(5)} ${accent})`,
          }}
        />
      )}

      {frame === "crown" && (
        <span aria-hidden="true" className="pointer-events-none absolute inset-0">
          {[-60, -40, -20, 0, 20, 40, 60].map((angle) => (
            <span key={angle} className="absolute inset-0" style={{ transform: `rotate(${angle}deg)` }}>
              <span
                className="absolute left-1/2 top-0"
                style={{
                  width: "9%",
                  height: "12%",
                  transform: "translate(-50%, -95%)",
                  background: `linear-gradient(180deg, ${accent}, ${withAlpha(accent, 0.35)})`,
                  clipPath: "polygon(50% 0%, 100% 100%, 0% 100%)",
                  filter: `drop-shadow(0 0 ${u(3.5)} ${withAlpha(accent, 0.85)})`,
                }}
              />
            </span>
          ))}
        </span>
      )}

      {frame === "eclipse" && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute rounded-full"
          style={{ inset: "-6%", boxShadow: `0 0 ${u(21)} ${u(1.8)} ${withAlpha(accent, 0.4)}` }}
        />
      )}

      {frame === "oraculo" && (
        <span aria-hidden="true" className="pointer-events-none absolute inset-0">
          <span
            className="pl-frame-spin absolute inset-0"
            style={{
              inset: "-7%",
              background:
                "conic-gradient(from 0deg, transparent 0deg 250deg, rgba(253, 230, 138, 0.9) 300deg, #FDE68A 320deg, transparent 348deg 360deg)",
              maskImage: "radial-gradient(circle, transparent 0 70%, #000 76% 100%)",
              WebkitMaskImage: "radial-gradient(circle, transparent 0 70%, #000 76% 100%)",
            }}
          />
          {dot("o1", 330, 58, 6, "#FDE68A", "rgba(253, 230, 138, 0.9)")}
          {dot("o2", 150, 58, 4, accent, withAlpha(accent, 0.9), "0.7s")}
        </span>
      )}

      {frame === "halo" && (
        <span aria-hidden="true" className="pointer-events-none absolute inset-0">
          <span
            className="absolute rounded-full border"
            style={{ inset: "-6%", borderColor: "rgba(34, 211, 238, 0.5)", borderWidth: u(0.9) }}
          />
          <span
            className="absolute rounded-full border"
            style={{ inset: "-6%", borderColor: withAlpha(accent, 0.32), borderWidth: u(0.9), transform: "scale(0.94)" }}
          />
          <span className="pl-frame-spin absolute inset-0">{dot("h1", 0, 56, 7, accent, withAlpha(accent, 0.9))}</span>
          <span className="pl-frame-spin-reverse absolute inset-0">
            {dot("h2", 180, 56, 7, "#22D3EE", "rgba(34, 211, 238, 0.9)")}
          </span>
          <span className="pl-frame-spin-slow absolute inset-0">
            {dot("h3", 90, 56, 5, "#F472B6", "rgba(244, 114, 182, 0.9)")}
          </span>
        </span>
      )}

      {frame === "corners" && (
        <span aria-hidden="true" className="pointer-events-none absolute" style={{ inset: "-4%" }}>
          {[
            { pos: "left-0 top-0", radius: "22% 0 0 0", top: true, left: true },
            { pos: "right-0 top-0", radius: "0 22% 0 0", top: true, left: false },
            { pos: "bottom-0 left-0", radius: "0 0 0 22%", top: false, left: true },
            { pos: "bottom-0 right-0", radius: "0 0 22% 0", top: false, left: false },
          ].map((corner) => (
            <span
              key={corner.pos}
              className={`absolute ${corner.pos}`}
              style={{
                width: "22%",
                aspectRatio: "1",
                borderColor: accent,
                borderStyle: "solid",
                borderTopWidth: corner.top ? u(1.8) : 0,
                borderBottomWidth: corner.top ? 0 : u(1.8),
                borderLeftWidth: corner.left ? u(1.8) : 0,
                borderRightWidth: corner.left ? 0 : u(1.8),
                borderRadius: corner.radius,
                filter: `drop-shadow(0 0 ${u(4.5)} ${withAlpha(accent, 0.85)})`,
              }}
            />
          ))}
        </span>
      )}

      {frame === "spark" && (
        <span aria-hidden="true" className="pointer-events-none absolute inset-0">
          {Array.from({ length: 10 }, (_, i) =>
            dot(
              `s${i}`,
              (i * 360) / 10,
              54,
              5,
              i % 3 === 0 ? "#FFFFFF" : accent,
              withAlpha(accent, 0.9),
              `${(i * 0.26).toFixed(2)}s`,
            ),
          )}
        </span>
      )}

      {frame === "nova" && (
        <span aria-hidden="true" className="pointer-events-none absolute" style={{ inset: "-2%" }}>
          {[0, 1].map((wave) => (
            <span
              key={wave}
              className="pl-frame-wave absolute inset-0 rounded-full"
              style={{
                borderColor: withAlpha(accent, 0.75),
                borderStyle: "solid",
                borderWidth: u(1.8),
                animationDelay: `${wave * 1.5}s`,
              }}
            />
          ))}
        </span>
      )}

      {frame === "relic" && (
        <span aria-hidden="true" className="pointer-events-none absolute inset-0">
          <span className="absolute" style={{ inset: "-4%" }}>
            {[
              { pos: "left-0 top-0", radius: "24% 0 0 0", top: true, left: true },
              { pos: "right-0 top-0", radius: "0 24% 0 0", top: true, left: false },
              { pos: "bottom-0 left-0", radius: "0 0 0 24%", top: false, left: true },
              { pos: "bottom-0 right-0", radius: "0 0 24% 0", top: false, left: false },
            ].map((corner) => (
              <span
                key={corner.pos}
                className={`absolute ${corner.pos}`}
                style={{
                  width: "24%",
                  aspectRatio: "1",
                  borderColor: "#FDE68A",
                  borderStyle: "solid",
                  borderTopWidth: corner.top ? u(1.8) : 0,
                  borderBottomWidth: corner.top ? 0 : u(1.8),
                  borderLeftWidth: corner.left ? u(1.8) : 0,
                  borderRightWidth: corner.left ? 0 : u(1.8),
                  borderRadius: corner.radius,
                  filter: `drop-shadow(0 0 ${u(4)} rgba(253, 230, 138, 0.85))`,
                }}
              />
            ))}
          </span>
          <span
            className="pl-frame-breathe absolute rounded-[inherit]"
            style={{ inset: "-6%", boxShadow: `0 0 ${u(19)} ${u(1.8)} rgba(253, 230, 138, 0.4)` }}
          />
        </span>
      )}

      {frame === "void" && (
        <span aria-hidden="true" className="pointer-events-none absolute inset-0">
          <span
            className="absolute rounded-full"
            style={{ inset: "-5%", borderStyle: "solid", borderWidth: u(0.9), borderColor: "rgba(255, 255, 255, 0.55)" }}
          />
          <span
            className="pl-frame-spin absolute"
            style={{
              inset: "-6%",
              borderRadius: "9999px",
              background:
                "conic-gradient(from 0deg, transparent 0deg 300deg, rgba(255, 255, 255, 0.95) 330deg, transparent 352deg 360deg)",
              maskImage: "radial-gradient(circle, transparent 0 70%, #000 76% 100%)",
              WebkitMaskImage: "radial-gradient(circle, transparent 0 70%, #000 76% 100%)",
            }}
          />
        </span>
      )}

      {frame === "forge" && (
        <span aria-hidden="true" className="pointer-events-none absolute inset-0">
          {[210, 240, 270, 300, 330].map((angle, i) =>
            dot(
              `f${angle}`,
              angle,
              54,
              i % 2 === 0 ? 6 : 4,
              i % 2 === 0 ? "#FDE68A" : "#FB923C",
              "rgba(251, 146, 60, 0.9)",
              `${(i * 0.35).toFixed(2)}s`,
            ),
          )}
        </span>
      )}

      {frame === "solar" && (
        <span aria-hidden="true" className="pointer-events-none absolute" style={{ inset: "-9%" }}>
          <span className="pl-frame-spin-slow absolute inset-0">
            {Array.from({ length: 12 }, (_, i) => (
              <span key={i} className="absolute inset-0" style={{ transform: `rotate(${i * 30}deg)` }}>
                <span
                  className="absolute left-1/2 top-0"
                  style={{
                    width: u(0.9),
                    height: "14%",
                    transform: "translateX(-50%)",
                    background: "linear-gradient(180deg, rgba(255, 224, 138, 0.95), transparent)",
                  }}
                />
              </span>
            ))}
          </span>
        </span>
      )}

      {frame === "witness" && (
        <span aria-hidden="true" className="pointer-events-none absolute inset-0">
          {[0, 90, 180, 270].map((angle) => (
            <span key={angle} className="absolute inset-0" style={{ transform: `rotate(${angle}deg)` }}>
              <span
                className="absolute left-1/2 top-0"
                style={{
                  width: "6%",
                  height: "5%",
                  transform: "translate(-50%, -60%)",
                  background: "#FDE68A",
                  clipPath: "polygon(50% 0%, 100% 100%, 0% 100%)",
                }}
              />
            </span>
          ))}
          <span
            className="pl-frame-breathe absolute rounded-full"
            style={{ inset: "-6%", boxShadow: `0 0 ${u(16)} ${u(0.9)} rgba(253, 230, 138, 0.35)` }}
          />
        </span>
      )}

      <div className="relative h-full w-full" style={wrapperStyle}>
        <div
          className="relative h-full w-full overflow-hidden"
          style={{
            // El recorte interior sigue la forma: sin esto un avatar circular
            // se veía como un cuadrado con el anillo detrás.
            borderRadius: radius,
            clipPath,
            background: "#0B142E",
            boxShadow: `inset 0 0 0 1px ${withAlpha(accent, 0.22)}`,
          }}
        >
          {children}
        </div>
      </div>

      {/* El cometa va encima del aro: si fuera detrás, el avatar lo tapaba. */}
      {frame === "comet" && (
        <span aria-hidden="true" className="pointer-events-none absolute" style={{ inset: "-1%" }}>
          <svg viewBox="0 0 100 100" className="h-full w-full">
            <circle cx="50" cy="50" r="47" fill="none" stroke={withAlpha(accent, 0.18)} strokeWidth="3" />
            <circle
              className="pl-frame-dash"
              cx="50"
              cy="50"
              r="47"
              fill="none"
              stroke={accent}
              strokeWidth="5"
              strokeLinecap="round"
              pathLength={100}
              strokeDasharray="24 76"
              style={{ filter: `drop-shadow(0 0 ${u(4.5)} ${accent})` }}
            />
          </svg>
        </span>
      )}
    </div>
  );
}
