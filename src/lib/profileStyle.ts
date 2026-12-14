/**
 * Estilo del perfil: marco del avatar, forma, tema de la tarjeta, color de
 * acento, movimiento y decoración del banner.
 *
 * Todo se guarda como texto corto (ids y un hex), nunca como imágenes, para que
 * el perfil siga siendo ligero. Los marcos caros son recompensas: se desbloquean
 * con los puntos que ya reparte el hub.
 */

import { parseBannerDecor, serializeBannerDecor } from "./bannerDecor";

export type ProfileFrameId =
  | "none"
  | "aura"
  | "gradient"
  | "oraculo"
  | "duo"
  | "corners"
  | "rings"
  | "shards"
  | "flare"
  | "orbit"
  | "circuit"
  | "crown"
  | "prism"
  | "eclipse"
  | "nebula"
  | "halo"
  | "spark"
  | "comet"
  | "tide"
  | "vault"
  | "royal"
  | "nova"
  | "relic"
  | "void"
  | "chroma"
  | "forge"
  | "solar"
  | "witness";

export type ProfileShape = "squircle" | "circle" | "hexagon";
export type ProfileTheme = "glass" | "neon" | "minimal";
export type BannerMotion = "off" | "soft" | "intense";

export type ProfileStyle = {
  frame: ProfileFrameId;
  shape: ProfileShape;
  theme: ProfileTheme;
  /** Color propio; `null` deja el que se deriva del nombre. */
  accent: string | null;
  motion: BannerMotion;
  /** Decoración del banner en texto corto; `""` = sin decoración. */
  bannerDecor: string;
};

export const DEFAULT_PROFILE_STYLE: ProfileStyle = {
  frame: "aura",
  shape: "squircle",
  theme: "glass",
  accent: null,
  motion: "soft",
  bannerDecor: "",
};

export type FrameOption = {
  id: ProfileFrameId;
  label: string;
  hint: string;
  /** Etiqueta y pista en inglés; si falta, se usa la española. */
  labelEn?: string;
  hintEn?: string;
  /** Puntos necesarios para usarlo. */
  minPoints: number;
  /**
   * Recompensa que no se compra con puntos: solo se abre con el logro que
   * marca aquí. Hoy el único logro es ganar una predicción de torneo.
   */
  requires?: "prediccion";
};

/**
 * Marcos disponibles, de menos a más puntos. Los escalones siguen el ritmo de
 * los rangos del hub (Integrante a los 250, Veterano a los 1500, Pilar a los
 * 2500) y siguen subiendo para quien acumula puntos sin techo.
 */
export const PROFILE_FRAMES: readonly FrameOption[] = [
  { id: "none", label: "Clásico", labelEn: "Classic", hint: "El borde sobrio de siempre.", hintEn: "The sober border as always.", minPoints: 0 },
  { id: "aura", label: "Aura", hint: "Halo suave con el color de tu perfil.", hintEn: "Soft halo in your profile colour.", minPoints: 0 },
  { id: "gradient", label: "Degradado", labelEn: "Gradient", hint: "Anillo de tres tonos alrededor del avatar.", hintEn: "Three-tone ring around the avatar.", minPoints: 0 },
  { id: "oraculo", label: "Oráculo", labelEn: "Oracle", hint: "Exclusivo: acierta una predicción de torneo.", hintEn: "Exclusive: win a tournament prediction.", minPoints: 0, requires: "prediccion" },
  { id: "duo", label: "Doble", labelEn: "Double", hint: "Dos anillos concéntricos con hueco.", hintEn: "Two concentric rings with a gap.", minPoints: 250 },
  { id: "spark", label: "Chispa", labelEn: "Spark", hint: "Diez chispas en órbita que parpadean.", hintEn: "Ten orbiting sparks that blink.", minPoints: 400 },
  { id: "corners", label: "Esquinas", labelEn: "Corners", hint: "Cuatro esquinas estilo HUD.", hintEn: "Four HUD-style corners.", minPoints: 500 },
  { id: "rings", label: "Anillos", labelEn: "Rings", hint: "Dos órbitas finas con satélites.", hintEn: "Two thin orbits with satellites.", minPoints: 750 },
  { id: "comet", label: "Cometa", labelEn: "Comet", hint: "Una cola de luz recorre el aro.", hintEn: "A tail of light runs around the ring.", minPoints: 900 },
  { id: "shards", label: "Esquirlas", labelEn: "Shards", hint: "Arcos cortados que rodean el avatar.", hintEn: "Cut arcs around the avatar.", minPoints: 1000 },
  { id: "flare", label: "Destello", labelEn: "Flare", hint: "Arco de luz con una chispa.", hintEn: "Light arc with a spark.", minPoints: 1250 },
  { id: "orbit", label: "Órbita", labelEn: "Orbit", hint: "Anillo giratorio con un satélite.", hintEn: "Spinning ring with a satellite.", minPoints: 1500 },
  { id: "tide", label: "Marea", labelEn: "Tide", hint: "Dos ondas de luz girando al revés.", hintEn: "Two light waves turning opposite ways.", minPoints: 1800 },
  { id: "circuit", label: "Circuito", labelEn: "Circuit", hint: "Segmentos giratorios tipo chip.", hintEn: "Spinning chip-like segments.", minPoints: 2000 },
  { id: "crown", label: "Corona", labelEn: "Crown", hint: "Cinco púas sobre el avatar.", hintEn: "Five spikes over the avatar.", minPoints: 2500 },
  { id: "vault", label: "Bóveda", labelEn: "Vault", hint: "Arcos y marcas de caja fuerte.", hintEn: "Safe-door arcs and ticks.", minPoints: 3000 },
  { id: "prism", label: "Prisma", labelEn: "Prism", hint: "Anillo iridiscente en movimiento.", hintEn: "Shifting iridescent ring.", minPoints: 3500 },
  { id: "eclipse", label: "Eclipse", hint: "Media luna de luz que gira.", hintEn: "Crescent of light that turns.", minPoints: 4500 },
  { id: "royal", label: "Eclipse Real", labelEn: "Royal Eclipse", hint: "Media luna blanca que da vueltas.", hintEn: "White crescent going round.", minPoints: 5200 },
  { id: "nebula", label: "Nebulosa", labelEn: "Nebula", hint: "Arcos de color difuminados en órbita.", hintEn: "Blurred colour arcs in orbit.", minPoints: 6500 },
  { id: "nova", label: "Supernova", hint: "Ondas que se abren desde el borde.", hintEn: "Waves opening from the edge.", minPoints: 7500 },
  { id: "halo", label: "Halo", hint: "Doble anillo con tres satélites.", hintEn: "Double ring with three satellites.", minPoints: 9000 },
  { id: "relic", label: "Reliquia", labelEn: "Relic", hint: "Filigrana de oro y halo que respira.", hintEn: "Gold filigree and a breathing halo.", minPoints: 9500 },
  { id: "void", label: "Vacío", labelEn: "Void", hint: "Aro negro con un filo de luz.", hintEn: "Black ring with a blade of light.", minPoints: 12000 },
  { id: "chroma", label: "Prisma Real", labelEn: "Royal Prism", hint: "Iridiscencia que cambia de tono.", hintEn: "Iridescence that shifts hue.", minPoints: 15000 },
  { id: "forge", label: "Fragua", labelEn: "Forge", hint: "Brasas que brillan en el borde.", hintEn: "Embers glowing on the ring.", minPoints: 18000 },
  { id: "solar", label: "Corona Solar", labelEn: "Solar Crown", hint: "Rayos finos girando alrededor.", hintEn: "Thin rays turning around.", minPoints: 22000 },
  { id: "witness", label: "Testigo", labelEn: "Witness", hint: "Sello de campeón con muescas.", hintEn: "Champion seal with notches.", minPoints: 25000 },
];

export const PROFILE_SHAPES: readonly { id: ProfileShape; label: string; labelEn?: string; hint: string; hintEn?: string }[] = [
  { id: "squircle", label: "Squircle", hint: "Cuadrado de esquinas suaves.", hintEn: "Square with soft corners." },
  { id: "circle", label: "Círculo", labelEn: "Circle", hint: "El clásico redondo.", hintEn: "The classic round one." },
  { id: "hexagon", label: "Hexágono", labelEn: "Hexagon", hint: "Corte angular tipo insignia.", hintEn: "Badge-style angular cut." },
];

export const PROFILE_THEMES: readonly { id: ProfileTheme; label: string; labelEn?: string; hint: string; hintEn?: string }[] = [
  { id: "glass", label: "Cristal", labelEn: "Glass", hint: "Vidrio esmerilado con brillo superior.", hintEn: "Frosted glass with a top shine." },
  { id: "neon", label: "Neón", labelEn: "Neon", hint: "Fondo oscuro y borde luminoso.", hintEn: "Dark background and bright border." },
  { id: "minimal", label: "Minimal", hint: "Plano, sin brillos ni bordes llamativos.", hintEn: "Flat, no glare or loud borders." },
];

export const BANNER_MOTIONS: readonly { id: BannerMotion; label: string; labelEn?: string; hint: string; hintEn?: string }[] = [
  { id: "off", label: "Quieto", labelEn: "Still", hint: "La imagen no se mueve.", hintEn: "The image does not move." },
  { id: "soft", label: "Suave", labelEn: "Soft", hint: "Zoom lento y luz que barre la imagen.", hintEn: "Slow zoom and light sweeping the image." },
  { id: "intense", label: "Intenso", labelEn: "Intense", hint: "Más zoom, más recorrido y luz más marcada.", hintEn: "More zoom, more travel and stronger light." },
];

/** Paleta de acentos: los mismos tonos de autor, con el violeta del hub primero. */
export const ACCENT_SWATCHES = [
  "#8B6BE8",
  "#38BDF8",
  "#34D399",
  "#FBBF24",
  "#E879F9",
  "#FB923C",
  "#2DD4BF",
  "#F472B6",
  "#A3E635",
  "#C084FC",
  "#FCA5A5",
  "#FDE68A",
] as const;

const HEX_PATTERN = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/** Acepta `#abc` o `#aabbcc` y devuelve siempre `#AABBCC`; si no, `null`. */
export function normalizeHexColor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const clean = value.trim();
  if (!HEX_PATTERN.test(clean)) return null;
  if (clean.length === 4) {
    const [, r, g, b] = clean;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return clean.toUpperCase();
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const normalized = normalizeHexColor(hex);
  if (!normalized) return null;
  const value = parseInt(normalized.slice(1), 16);
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

/** Color con transparencia, para velos, anillos y sombras. */
export function withAlpha(hex: string, alpha: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return `rgba(255, 255, 255, ${alpha})`;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

/** Triplete HSL (`"263 62% 55%"`) para las variables CSS que ya usa el hub. */
export function hexToHslTriplet(hex: string): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return "263 62% 55%";

  const r = rgb.r / 255;
  const g = rgb.g / 255;
  const b = rgb.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  const delta = max - min;

  if (delta === 0) {
    return `0 0% ${Math.round(lightness * 100)}%`;
  }

  const saturation = delta / (1 - Math.abs(2 * lightness - 1));
  let hue: number;
  if (max === r) hue = ((g - b) / delta) % 6;
  else if (max === g) hue = (b - r) / delta + 2;
  else hue = (r - g) / delta + 4;

  hue *= 60;
  if (hue < 0) hue += 360;

  return `${Math.round(hue)} ${Math.round(saturation * 100)}% ${Math.round(lightness * 100)}%`;
}

/** El acento elegido manda; si no hay, se usa el color derivado del nombre. */
export function resolveAccent(accent: string | null | undefined, fallback: string): string {
  return normalizeHexColor(accent) ?? normalizeHexColor(fallback) ?? "#8B6BE8";
}

/**
 * Marcos ganados con un logro, no con puntos (`profile_unlocks`).
 *
 * Vive en el módulo porque la galería, el perfil y la tarjeta comparten el
 * mismo `frameUnlocked`: sin esta copia habría que pasar la lista por media
 * app. `loadEarnedFrames()` la rellena al iniciar sesión.
 */
let earnedFrames: readonly string[] = [];

export function setEarnedFrames(ids: readonly string[]): void {
  earnedFrames = Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : [];
}

export function earnedFrameIds(): readonly string[] {
  return earnedFrames;
}

export function hasEarnedFrame(frame: ProfileFrameId): boolean {
  return earnedFrames.includes(frame);
}

export function frameUnlocked(frame: ProfileFrameId, points: number): boolean {
  const option = PROFILE_FRAMES.find((item) => item.id === frame);
  if (!option) return false;
  if (option.requires) return hasEarnedFrame(frame);
  return Math.max(0, points) >= option.minPoints;
}

/** Marco válido más cercano que el usuario ya puede usar. */
export function unlockedFrame(frame: ProfileFrameId, points: number): ProfileFrameId {
  return frameUnlocked(frame, points) ? frame : "aura";
}

/** Progreso (0-100) hacia los puntos que pide un marco. */
export function frameProgress(points: number, minPoints: number): number {
  if (minPoints <= 0) return 100;
  const total = Math.max(0, points);
  return Math.max(0, Math.min(100, Math.round((total / minPoints) * 100)));
}

/** Puntos que faltan para un marco; 0 si ya está desbloqueado. */
export function pointsToUnlock(frame: ProfileFrameId, points: number): number {
  const option = PROFILE_FRAMES.find((item) => item.id === frame);
  if (!option) return 0;
  return Math.max(0, option.minPoints - Math.max(0, points));
}

/**
 * Marcos que se abrieron entre dos cantidades de puntos. Se excluyen los que ya
 * venían gratis para no avisar de nada en la primera visita.
 */
export function framesBetween(previousPoints: number, currentPoints: number): FrameOption[] {
  const from = Math.max(0, previousPoints);
  const to = Math.max(from, currentPoints);
  return PROFILE_FRAMES.filter((frame) => frame.minPoints > 0 && frame.minPoints > from && frame.minPoints <= to);
}

function oneOf<T extends string>(value: unknown, options: readonly T[], fallback: T): T {
  return typeof value === "string" && (options as readonly string[]).includes(value) ? (value as T) : fallback;
}

const FRAME_IDS = PROFILE_FRAMES.map((frame) => frame.id);
const SHAPE_IDS = PROFILE_SHAPES.map((shape) => shape.id);
const THEME_IDS = PROFILE_THEMES.map((theme) => theme.id);
const MOTION_IDS = BANNER_MOTIONS.map((motion) => motion.id);

/** Limpia lo que llega del servidor o de `localStorage` sin confiar en nada. */
export function resolveProfileStyle(raw: Partial<Record<keyof ProfileStyle, unknown>> | null | undefined): ProfileStyle {
  if (!raw) return { ...DEFAULT_PROFILE_STYLE };
  return {
    frame: oneOf(raw.frame, FRAME_IDS, DEFAULT_PROFILE_STYLE.frame),
    shape: oneOf(raw.shape, SHAPE_IDS, DEFAULT_PROFILE_STYLE.shape),
    theme: oneOf(raw.theme, THEME_IDS, DEFAULT_PROFILE_STYLE.theme),
    accent: normalizeHexColor(raw.accent),
    motion: oneOf(raw.motion, MOTION_IDS, DEFAULT_PROFILE_STYLE.motion),
    bannerDecor: serializeBannerDecor(parseBannerDecor(raw.bannerDecor)),
  };
}

export type MotionSpec = {
  kenBurns: boolean;
  scale: number;
  durationSeconds: number;
  sweep: boolean;
  sweepSeconds: number;
};

export const MOTION_SPECS: Record<BannerMotion, MotionSpec> = {
  off: { kenBurns: false, scale: 1, durationSeconds: 0, sweep: false, sweepSeconds: 0 },
  soft: { kenBurns: true, scale: 1.09, durationSeconds: 22, sweep: true, sweepSeconds: 13 },
  intense: { kenBurns: true, scale: 1.16, durationSeconds: 14, sweep: true, sweepSeconds: 7 },
};

export function motionSpec(motion: BannerMotion): MotionSpec {
  return MOTION_SPECS[motion] ?? MOTION_SPECS.soft;
}

const STYLE_PREFIX = "wr-profile-style:v1";
const FRAMES_SEEN_PREFIX = "wr-frames-seen:v1";

function storage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

function styleKey(userId: string): string {
  return `${STYLE_PREFIX}:${userId}`;
}

export function readLocalStyle(userId: string): Partial<ProfileStyle> {
  const store = storage();
  if (!store || !userId) return {};
  try {
    const raw = store.getItem(styleKey(userId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<Record<keyof ProfileStyle, unknown>>;
    return resolveProfileStyle(parsed);
  } catch {
    return {};
  }
}

/**
 * Devuelve los marcos recién desbloqueados desde la última vez que este usuario
 * abrió el perfil o la página de puntos, y guarda la marca actual. La primera
 * visita solo toma la referencia: no avisa de los marcos que ya tenía.
 */
export function takeFrameUnlocks(userId: string, points: number): FrameOption[] {
  const store = storage();
  if (!store || !userId) return [];

  const key = `${FRAMES_SEEN_PREFIX}:${userId}`;
  const total = Number.isNaN(points) ? 0 : Math.max(0, points);

  try {
    const raw = store.getItem(key);
    if (raw === null) {
      store.setItem(key, String(total));
      return [];
    }

    const seen = Number(raw);
    if (!Number.isFinite(seen)) {
      store.setItem(key, String(total));
      return [];
    }
    if (total <= seen) return [];

    const unlocked = framesBetween(seen, total);
    store.setItem(key, String(total));
    return unlocked;
  } catch {
    return [];
  }
}

export function writeLocalStyle(userId: string, style: ProfileStyle): void {
  const store = storage();
  if (!store || !userId) return;
  try {
    store.setItem(styleKey(userId), JSON.stringify(resolveProfileStyle(style)));
  } catch {
    /* almacenamiento lleno o bloqueado: se ignora */
  }
}

/**
 * El servidor manda, pero una columna que aún no existe (o vacía) no pisa la
 * copia local: así el estilo se ve igual antes y después de ejecutar el SQL.
 */
export function mergeProfileStyle(
  server: Partial<Record<keyof ProfileStyle, unknown>> | null | undefined,
  local: Partial<ProfileStyle> | null | undefined
): ProfileStyle {
  const localStyle = resolveProfileStyle(local as ProfileStyle);
  if (!server) return localStyle;

  return resolveProfileStyle({
    frame: oneOf(server.frame, FRAME_IDS, localStyle.frame),
    shape: oneOf(server.shape, SHAPE_IDS, localStyle.shape),
    theme: oneOf(server.theme, THEME_IDS, localStyle.theme),
    accent: normalizeHexColor(server.accent) ?? localStyle.accent,
    motion: oneOf(server.motion, MOTION_IDS, localStyle.motion),
    // Una columna vacía o desconocida no borra la decoración de este navegador.
    bannerDecor: parseBannerDecor(server.bannerDecor)
      ? serializeBannerDecor(parseBannerDecor(server.bannerDecor))
      : localStyle.bannerDecor,
  });
}
