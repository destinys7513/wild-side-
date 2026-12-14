/**
 * Colores por autor del hub.
 *
 * Todos los tonos están pensados para texto sobre las superficies oscuras del
 * hub (`#171D37`): el contraste mínimo de la paleta es 5.5:1, por encima del
 * 4.5:1 que exige WCAG AA. El color identifica al autor, no decora la tarjeta,
 * para que el nombre siga siendo fácil de leer.
 */
export const AUTHOR_COLORS = [
  "#38BDF8", // azul cielo
  "#34D399", // esmeralda
  "#FBBF24", // ámbar
  "#E879F9", // fucsia
  "#818CF8", // índigo
  "#FB923C", // naranja
  "#2DD4BF", // turquesa
  "#F472B6", // rosa
  "#A3E635", // lima
  "#C084FC", // violeta
  "#FCA5A5", // coral
  "#FDE68A", // arena
] as const;

/** Color neutro cuando todavía no hay nombre. */
export const AUTHOR_FALLBACK_COLOR = "#C7D3F5";

/**
 * Hash FNV-1a: mismo nombre ⇒ mismo color siempre, en cualquier dispositivo.
 * Se normaliza a minúsculas para que "Kai" y "kai" compartan identidad visual.
 */
export function nameHash(name: string): number {
  let hash = 0x811c9dc5;
  const normalized = name.trim().toLowerCase();
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Color de texto legible para el nombre de un autor. */
export function authorColor(name?: string | null): string {
  const clean = (name ?? "").trim();
  if (!clean) return AUTHOR_FALLBACK_COLOR;
  return AUTHOR_COLORS[nameHash(clean) % AUTHOR_COLORS.length];
}

/** Fondo tenue a juego con el color del autor, para el avatar. */
export function authorTint(name: string, alpha = 0.16): string {
  const hex = authorColor(name);
  const value = parseInt(hex.slice(1), 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
