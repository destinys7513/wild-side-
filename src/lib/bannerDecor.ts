/**
 * Decoraciones del banner.
 *
 * Discord pinta sus adornos como capas PNG animadas encima del avatar. Aquí no
 * hay imágenes: cada decoración es una receta de capas CSS (degradados, puntos y
 * líneas) que se pinta encima del banner. Pesa cero, escala a cualquier tamaño y
 * se puede crear una propia combinando forma, color, velocidad y cantidad.
 *
 * Se guarda como un texto corto: `forma|color|velocidad|cantidad`. Una columna
 * de texto, sin archivos ni subidas.
 */

export type DecorPattern =
  | "aurora"
  | "stars"
  | "grid"
  | "scan"
  | "rain"
  | "embers"
  | "bokeh"
  | "circuit"
  | "waves"
  | "hexes"
  | "glitch";

export type DecorSpeed = 1 | 2 | 3;
export type DecorDensity = 1 | 2 | 3;

export type BannerDecorSpec = {
  pattern: DecorPattern;
  /** `null` usa el color de acento del perfil. */
  color: string | null;
  speed: DecorSpeed;
  density: DecorDensity;
};

export type BannerDecorOption = {
  id: string;
  label: string;
  labelEn?: string;
  hint: string;
  hintEn?: string;
  minPoints: number;
  /** `null` = sin decoración. */
  spec: BannerDecorSpec | null;
};

export const DECOR_PATTERNS: readonly { id: DecorPattern; label: string; labelEn?: string }[] = [
  { id: "aurora", label: "Aurora", labelEn: "Aurora" },
  { id: "stars", label: "Estrellas", labelEn: "Stars" },
  { id: "grid", label: "Rejilla", labelEn: "Grid" },
  { id: "scan", label: "Escáner", labelEn: "Scanner" },
  { id: "rain", label: "Lluvia", labelEn: "Rain" },
  { id: "embers", label: "Brasas", labelEn: "Embers" },
  { id: "bokeh", label: "Bokeh", labelEn: "Bokeh" },
  { id: "circuit", label: "Circuito", labelEn: "Circuit" },
  { id: "waves", label: "Ondas", labelEn: "Waves" },
  { id: "hexes", label: "Hexágonos", labelEn: "Hexagons" },
  { id: "glitch", label: "Fallo", labelEn: "Glitch" },
];

export const DECOR_SPEEDS: readonly { id: DecorSpeed; label: string; labelEn?: string }[] = [
  { id: 1, label: "Lenta", labelEn: "Slow" },
  { id: 2, label: "Media", labelEn: "Medium" },
  { id: 3, label: "Rápida", labelEn: "Fast" },
];

export const DECOR_DENSITIES: readonly { id: DecorDensity; label: string; labelEn?: string }[] = [
  { id: 1, label: "Poca", labelEn: "Few" },
  { id: 2, label: "Media", labelEn: "Medium" },
  { id: 3, label: "Mucha", labelEn: "Many" },
];

/**
 * Catálogo de decoraciones. Las primeras son gratis y las últimas se abren con
 * puntos, igual que los marcos.
 */
export const BANNER_DECORS: readonly BannerDecorOption[] = [
  {
    id: "none",
    label: "Sin decoración",
    labelEn: "No decoration",
    hint: "Solo tu banner.",
    hintEn: "Just your banner.",
    minPoints: 0,
    spec: null,
  },
  {
    id: "aurora",
    label: "Aurora",
    hint: "Manchas de luz que se mueven despacio.",
    hintEn: "Slow-moving patches of light.",
    minPoints: 0,
    spec: { pattern: "aurora", color: null, speed: 2, density: 2 },
  },
  {
    id: "stars",
    label: "Estrellas",
    hint: "Puntos que se encienden y se apagan.",
    hintEn: "Dots that light up and fade.",
    minPoints: 0,
    spec: { pattern: "stars", color: null, speed: 2, density: 2 },
  },
  {
    id: "grid",
    label: "Rejilla",
    hint: "Cuadrícula que se desliza bajo el texto.",
    hintEn: "Grid sliding under the text.",
    minPoints: 0,
    spec: { pattern: "grid", color: null, speed: 2, density: 2 },
  },
  {
    id: "scan",
    label: "Escáner",
    hint: "Líneas finas y una banda de luz que baja.",
    hintEn: "Thin lines and a band of light going down.",
    minPoints: 500,
    spec: { pattern: "scan", color: null, speed: 2, density: 2 },
  },
  {
    id: "rain",
    label: "Lluvia",
    hint: "Gotas de luz que caen en diagonal.",
    hintEn: "Drops of light falling down.",
    minPoints: 800,
    spec: { pattern: "rain", color: null, speed: 2, density: 2 },
  },
  {
    id: "embers",
    label: "Brasas",
    hint: "Chispas cálidas que suben.",
    hintEn: "Warm sparks rising.",
    minPoints: 1200,
    spec: { pattern: "embers", color: null, speed: 2, density: 2 },
  },
  {
    id: "bokeh",
    label: "Bokeh",
    hint: "Círculos suaves que flotan.",
    hintEn: "Soft circles floating.",
    minPoints: 1600,
    spec: { pattern: "bokeh", color: null, speed: 2, density: 2 },
  },
  {
    id: "circuit",
    label: "Circuito",
    hint: "Rejilla con nodos que laten.",
    hintEn: "Grid with pulsing nodes.",
    minPoints: 2200,
    spec: { pattern: "circuit", color: null, speed: 2, density: 2 },
  },
  {
    id: "waves",
    label: "Ondas",
    hint: "Aros que se abren desde abajo.",
    hintEn: "Rings opening from below.",
    minPoints: 3000,
    spec: { pattern: "waves", color: null, speed: 2, density: 2 },
  },
  {
    id: "hexes",
    label: "Hexágonos",
    hint: "Trama hexagonal que respira.",
    hintEn: "Hexagonal mesh that breathes.",
    minPoints: 4000,
    spec: { pattern: "hexes", color: null, speed: 2, density: 2 },
  },
  {
    id: "glitch",
    label: "Fallo",
    hint: "Bandas de color que saltan.",
    hintEn: "Colour bands that jump.",
    minPoints: 5200,
    spec: { pattern: "glitch", color: null, speed: 2, density: 2 },
  },
];

const SEP = "|";
const PATTERN_IDS = DECOR_PATTERNS.map((pattern) => pattern.id);

function isPattern(value: unknown): value is DecorPattern {
  return typeof value === "string" && (PATTERN_IDS as readonly string[]).includes(value);
}

/** `#abc` o `#aabbcc` → `#AABBCC`; si no, `null`. */
function cleanHex(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const clean = value.trim();
  if (!/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(clean)) return null;
  if (clean.length === 4) {
    const [, r, g, b] = clean;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return clean.toUpperCase();
}

/** Texto corto para guardar: `aurora|auto|2|2`. */
export function serializeBannerDecor(spec: BannerDecorSpec | null | undefined): string {
  if (!spec) return "";
  const color = cleanHex(spec.color);
  const speed = spec.speed === 1 || spec.speed === 3 ? spec.speed : 2;
  const density = spec.density === 1 || spec.density === 3 ? spec.density : 2;
  return [spec.pattern, color ?? "auto", speed, density].join(SEP);
}

/** Lee lo guardado sin confiar en nada; devuelve `null` si no es válido. */
export function parseBannerDecor(raw: unknown): BannerDecorSpec | null {
  if (typeof raw !== "string" || raw.length === 0) return null;
  const [pattern, color, speed, density] = raw.split(SEP);
  if (!isPattern(pattern)) return null;
  const speedValue = Number(speed);
  const densityValue = Number(density);
  return {
    pattern,
    color: color && color !== "auto" ? cleanHex(color) : null,
    speed: speedValue === 1 || speedValue === 3 ? (speedValue as DecorSpeed) : 2,
    density: densityValue === 1 || densityValue === 3 ? (densityValue as DecorDensity) : 2,
  };
}

export function decorUnlocked(minPoints: number, points: number): boolean {
  return Math.max(0, points) >= minPoints;
}
