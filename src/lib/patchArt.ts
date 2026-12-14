/**
 * Portada de un parche: el arte del campeón del que trata y, si el parche no
 * habla de un campeón concreto, un arte de campeón al azar pero estable.
 */
import type { Champion, Patch } from "./storage";
import { mentionsChampion, normalizeText, slugify } from "./text";
import { CHAMPION_KEYS } from "./championKeys";

export interface PatchCover {
  url: string;
  /** Solo cuando el parche trata de ese campeón; los banners al azar no lo llevan. */
  championName?: string;
  championSlug?: string;
}

const SPLASH_BASE = "https://ddragon.leagueoflegends.com/cdn/img/champion/splash";

/** Artes de campeón que quedan bien como banner ancho. */
const FALLBACK_KEYS = [
  "Ahri",
  "Akali",
  "Jinx",
  "Lux",
  "Yasuo",
  "Ezreal",
  "Riven",
  "Irelia",
  "Camille",
  "Senna",
  "Yone",
  "Sylas",
  "Gwen",
  "Aurora",
];

/** ".../champion/Kaisa.png" → "Kaisa". La clave es el nombre del archivo. */
function keyFromImage(imageUrl?: string | null): string | null {
  const match = imageUrl?.match(/\/champion\/(?:splash\/)?([A-Za-z0-9]+?)(?:_\d+)?\.(?:png|jpe?g)/i);
  return match ? match[1] : null;
}

function splash(key: string): string {
  return `${SPLASH_BASE}/${key}_0.jpg`;
}

/** Número estable a partir del texto, para que el banner al azar no cambie. */
function hash(value: string): number {
  let result = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 0x01000193);
  }
  // Mezcla final: versiones casi iguales tienen que caer lejos.
  result ^= result >>> 16;
  result = Math.imul(result, 0x21f0aaad);
  result ^= result >>> 15;
  result = Math.imul(result, 0x735a2d97);
  result ^= result >>> 15;
  return result >>> 0;
}

/** Los campeones del hub traen el retrato de Riot, no la clave de Data Dragon. */
function keyOf(champion: Champion): string | null {
  return keyFromImage(champion.image_url) ?? CHAMPION_KEYS[normalizeText(champion.name).replace(/[^a-z0-9]/g, "")] ?? null;
}

function coverFor(champion: Champion): PatchCover | null {
  const key = keyOf(champion);
  if (!key) return null;
  return {
    url: splash(key),
    championName: champion.name,
    championSlug: slugify(champion.name),
  };
}

/**
 * Un solo campeón nombrado en el parche manda la portada. Si el parche habla de
 * ajustes generales o de varios campeones, se elige un arte al azar.
 */
export function patchCover(patch: Patch, champions: Champion[]): PatchCover {
  // El catálogo puede repetir campeones (una fila por skin): se cuenta una vez.
  const seen = new Set<string>();
  const named = champions
    .map((champion) => ({ champion, cover: coverFor(champion) }))
    .filter((entry): entry is { champion: Champion; cover: PatchCover } => entry.cover !== null)
    .filter((entry) => {
      const slug = slugify(entry.champion.name);
      if (seen.has(slug)) return false;
      seen.add(slug);
      return true;
    })
    .filter((entry) => mentionsChampion(`${patch.title} ${patch.summary}`, entry.champion.name));

  if (named.length === 1) return named[0].cover;

  const ratio = hash(`${patch.version}|${patch.title}`) / 0x100000000;
  return { url: splash(FALLBACK_KEYS[Math.floor(ratio * FALLBACK_KEYS.length)]) };
}
