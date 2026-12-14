import type { CSSProperties, ElementType, MouseEvent, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Tarjeta del hub. Reúne las tres técnicas que copiamos de goodui y Magic UI
 * sin duplicar la capa `.surface` que ya usa todo el sitio:
 *
 * - `spotlight`: un foco de luz sigue al ratón (variables `--mx` / `--my`).
 * - `beam`: un borde cónico gira alrededor del panel. Solo corre con el ratón
 *   encima o con `beam="always"`; quieto no gasta nada.
 * - `tilt`: el panel se inclina un poco hacia el puntero.
 *
 * El relleno sale de `--ui-pad`, así que se ajusta en un solo sitio.
 */

type CardPad = "none" | "sm" | "md" | "lg";

const padClass: Record<CardPad, string> = {
  none: "",
  sm: "p-[calc(var(--ui-pad)*0.65)]",
  md: "p-[var(--ui-pad)]",
  lg: "p-[calc(var(--ui-pad)*1.45)]",
};

export type CardProps = {
  as?: "div" | "article" | "section" | "li" | "aside";
  children?: ReactNode;
  className?: string;
  /** Color del aura en HSL sin `hsl()`: `"265 85% 62%"`. */
  glow?: string;
  /** Color inicial del borde giratorio. */
  beamColor?: string;
  /** Color final del borde giratorio. */
  beamColorTo?: string;
  spotlight?: boolean;
  /** `true` solo al pasar el ratón; `"always"` lo deja girando. */
  beam?: boolean | "always";
  tilt?: boolean;
  lift?: boolean;
  pad?: CardPad;
  variant?: "surface" | "quiet";
  style?: CSSProperties;
  [key: string]: unknown;
};

export function Card({
  as: Tag = "div",
  children,
  className,
  glow,
  beamColor,
  beamColorTo,
  spotlight = false,
  beam = false,
  tilt = false,
  lift = false,
  pad = "none",
  variant = "surface",
  style,
  ...rest
}: CardProps) {
  const interactive = spotlight || tilt;

  function handleMove(event: MouseEvent<HTMLElement>) {
    const node = event.currentTarget;
    const rect = node.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    node.style.setProperty("--mx", `${px * 100}%`);
    node.style.setProperty("--my", `${py * 100}%`);
    if (tilt) {
      // Como mucho ±6°: se nota el volumen sin marear.
      node.style.setProperty("--ry", `${(px - 0.5) * 12}deg`);
      node.style.setProperty("--rx", `${(0.5 - py) * 10}deg`);
    }
  }

  function handleLeave(event: MouseEvent<HTMLElement>) {
    if (!tilt) return;
    const node = event.currentTarget;
    node.style.setProperty("--rx", "0deg");
    node.style.setProperty("--ry", "0deg");
  }

  const Component = Tag as ElementType;

  return (
    <Component
      onMouseMove={interactive ? handleMove : undefined}
      onMouseLeave={interactive ? handleLeave : undefined}
      data-beam={beam === "always" ? "always" : undefined}
      className={cn(
        "card",
        variant === "surface" ? "surface" : "surface-quiet",
        glow && "surface-glow",
        beam && "card-beam",
        tilt ? "card-tilt" : lift && "lift",
        spotlight && "card-has-spot",
        padClass[pad],
        className
      )}
      style={
        {
          ...(glow ? { "--glow": glow } : {}),
          ...(beamColor ? { "--beam": beamColor } : {}),
          ...(beamColorTo ? { "--beam2": beamColorTo } : {}),
          ...style,
        } as CSSProperties
      }
      {...rest}
    >
      {spotlight && <span className="card-spot" aria-hidden="true" />}
      {children}
      {beam && <span className="card-beam__ring" aria-hidden="true" />}
    </Component>
  );
}
