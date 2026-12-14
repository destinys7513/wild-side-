import { describe, expect, it } from "vitest";
import {
  AUTHOR_COLORS,
  AUTHOR_FALLBACK_COLOR,
  authorColor,
  authorTint,
  nameHash,
} from "./authorColors";

/** Superficie real de las tarjetas del hub (#080F2A + blanco al 6 %). */
const HUB_SURFACE = "#171D37";

function luminance(hex: string): number {
  const value = parseInt(hex.slice(1), 16);
  const channel = (raw: number) => {
    const c = raw / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return (
    0.2126 * channel((value >> 16) & 255) +
    0.7152 * channel((value >> 8) & 255) +
    0.0722 * channel(value & 255)
  );
}

function contrast(a: string, b: string): number {
  const first = luminance(a);
  const second = luminance(b);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

describe("nameHash", () => {
  it("es determinista y estable", () => {
    expect(nameHash("Kai")).toBe(nameHash("Kai"));
    expect(nameHash("Kai")).toBe(nameHash("  kai  "));
  });

  it("distingue nombres distintos", () => {
    expect(nameHash("Kai")).not.toBe(nameHash("Lux"));
  });
});

describe("authorColor", () => {
  it("devuelve un color de la paleta", () => {
    expect(AUTHOR_COLORS).toContain(authorColor("Kai"));
  });

  it("el mismo nombre conserva el color aunque cambie de mayúsculas", () => {
    expect(authorColor("Kai")).toBe(authorColor("kai"));
  });

  it("usa el color neutro cuando no hay nombre", () => {
    expect(authorColor("")).toBe(AUTHOR_FALLBACK_COLOR);
    expect(authorColor(null)).toBe(AUTHOR_FALLBACK_COLOR);
  });

  it("reparte 200 nombres por al menos 8 colores distintos", () => {
    const used = new Set(
      Array.from({ length: 200 }, (_, index) => authorColor(`jugador-${index}`))
    );
    expect(used.size).toBeGreaterThanOrEqual(8);
  });
});

describe("legibilidad de la paleta", () => {
  it.each(AUTHOR_COLORS)("%s supera el contraste AA (4.5:1)", (color) => {
    expect(contrast(color, HUB_SURFACE)).toBeGreaterThanOrEqual(4.5);
  });

  it("no tiene colores duplicados", () => {
    expect(new Set(AUTHOR_COLORS).size).toBe(AUTHOR_COLORS.length);
  });
});

describe("authorTint", () => {
  it("devuelve el color del autor en rgba con la opacidad pedida", () => {
    const tint = authorTint("Kai", 0.2);
    expect(tint).toMatch(/^rgba\(\d+, \d+, \d+, 0\.2\)$/);
  });
});
