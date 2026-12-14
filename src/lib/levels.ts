/**
 * Rangos del hub: nombres, rareza, colores y efectos del distintivo.
 *
 * Los nombres antiguos (Bronce, Plata, Oro, Platino) se sustituyen por rangos
 * de comunidad. Cada rango tiene una rareza, y la rareza decide el efecto:
 * plano, brillo, halo, pulso, conjuro negro o arcoíris.
 */

export type RankRarityId = "comun" | "poco-comun" | "raro" | "epico" | "legendario" | "mitico" | "divino";

export type RankRarity = {
  id: RankRarityId;
  label: string;
  labelEn: string;
};

export const RARITIES: Record<RankRarityId, RankRarity> = {
  comun: { id: "comun", label: "Común", labelEn: "Common" },
  "poco-comun": { id: "poco-comun", label: "Poco común", labelEn: "Uncommon" },
  raro: { id: "raro", label: "Raro", labelEn: "Rare" },
  epico: { id: "epico", label: "Épico", labelEn: "Epic" },
  legendario: { id: "legendario", label: "Legendario", labelEn: "Legendary" },
  mitico: { id: "mitico", label: "Mítico", labelEn: "Mythic" },
  divino: { id: "divino", label: "Divino", labelEn: "Divine" },
};

export type RankOption = {
  /** Identificador corto y estable; no se traduce. */
  id: string;
  name: string;
  nameEn: string;
  min: number;
  max: number;
  rarity: RankRarityId;
  /** Tono principal del rango. */
  color: string;
  /** Segundo tono del degradado. */
  color2: string;
  /** Qué representa el rango, en una línea. */
  motto: string;
  mottoEn: string;
};

/**
 * Escalera de rangos, de menos a más. Los tramos son contiguos: el mínimo de
 * cada rango es el máximo del anterior.
 *
 * Los siete nombres de la comunidad (Recluta a Leyenda) llevan dos añadidos
 * para la parte alta: Eclipse (conjuro negro) y Aurora (arcoíris).
 */
export const NIVELES: readonly RankOption[] = [
  {
    id: "recluta",
    name: "Recluta",
    nameEn: "Recruit",
    min: 0,
    max: 250,
    rarity: "comun",
    color: "#AEC3E8",
    color2: "#6F87B4",
    motto: "Acabas de llegar al hub.",
    mottoEn: "You have just arrived at the hub.",
  },
  {
    id: "integrante",
    name: "Integrante",
    nameEn: "Member",
    min: 250,
    max: 700,
    rarity: "comun",
    color: "#62D9FF",
    color2: "#1E9FEF",
    motto: "Ya formas parte del grupo.",
    mottoEn: "You are part of the group now.",
  },
  {
    id: "colaborador",
    name: "Colaborador",
    nameEn: "Contributor",
    min: 700,
    max: 1500,
    rarity: "poco-comun",
    color: "#45E6A6",
    color2: "#0BBE80",
    motto: "Aportas al hub.",
    mottoEn: "You give to the hub.",
  },
  {
    id: "veterano",
    name: "Veterano",
    nameEn: "Veteran",
    min: 1500,
    max: 2500,
    rarity: "raro",
    color: "#8E9DFF",
    color2: "#5464F7",
    motto: "Tienes recorrido.",
    mottoEn: "You have a track record.",
  },
  {
    id: "pilar",
    name: "Pilar",
    nameEn: "Pillar",
    min: 2500,
    max: 4000,
    rarity: "raro",
    color: "#CB7BFF",
    color2: "#8B2CF0",
    motto: "Sostienes la comunidad.",
    mottoEn: "You hold the community up.",
  },
  {
    id: "guardian",
    name: "Guardián",
    nameEn: "Guardian",
    min: 4000,
    max: 6000,
    rarity: "epico",
    color: "#FFD24D",
    color2: "#F39C0B",
    motto: "Cuidas del hub.",
    mottoEn: "You look after the hub.",
  },
  {
    id: "leyenda",
    name: "Leyenda",
    nameEn: "Legend",
    min: 6000,
    max: 9000,
    rarity: "legendario",
    color: "#FF7BB8",
    color2: "#FF3D7F",
    motto: "Tu nombre ya suena.",
    mottoEn: "Your name carries.",
  },
  {
    id: "eclipse",
    name: "Eclipse",
    nameEn: "Eclipse",
    min: 9000,
    max: 13000,
    rarity: "mitico",
    color: "#A96BFF",
    color2: "#E7D2FF",
    motto: "Fuera de lo común.",
    mottoEn: "Beyond the norm.",
  },
  {
    id: "aurora",
    name: "Aurora",
    nameEn: "Aurora",
    min: 13000,
    max: Number.POSITIVE_INFINITY,
    rarity: "divino",
    color: "#FF6F91",
    color2: "#36C7FF",
    motto: "El techo del hub.",
    mottoEn: "The top of the hub.",
  },
] as const;

/** Nombre del rango en el idioma activo. */
export function nivelName(nivel: string, lang: "es" | "en" = "es"): string {
  const rank = NIVELES.find((entry) => entry.name === nivel || entry.id === nivel);
  if (!rank) return nivel;
  return lang === "en" ? rank.nameEn : rank.name;
}

/** Rango al que pertenecen unos puntos. */
export function rankAt(puntos: number): RankOption {
  const total = Number.isNaN(puntos) ? 0 : Math.max(0, puntos);
  const index = NIVELES.findIndex((rank) => total < rank.max);
  return NIVELES[index === -1 ? NIVELES.length - 1 : index];
}

export function rankRarity(rank: RankOption): RankRarity {
  return RARITIES[rank.rarity];
}

export function rankRarityLabel(rank: RankOption, lang: "es" | "en" = "es"): string {
  const rarity = rankRarity(rank);
  return lang === "en" ? rarity.labelEn : rarity.label;
}

export type NivelInfo = {
  nivel: string;
  nivelMin: number;
  siguienteNivel: string | null;
  siguienteNivelMin: number | null;
  progreso: number;
  puntosParaSiguiente: number;
};

/** Nivel actual, progreso hacia el siguiente y puntos que faltan. */
export function calcularNivel(puntos: number): NivelInfo {
  // NaN se trata como 0; Infinity cae directamente en el nivel máximo.
  const total = Number.isNaN(puntos) ? 0 : Math.max(0, puntos);

  let index = NIVELES.findIndex((nivel) => total < nivel.max);
  if (index === -1) index = NIVELES.length - 1;

  const actual = NIVELES[index];
  const siguiente = NIVELES[index + 1] ?? null;

  return {
    nivel: actual.name,
    nivelMin: actual.min,
    siguienteNivel: siguiente?.name ?? null,
    siguienteNivelMin: siguiente?.min ?? null,
    progreso: siguiente
      ? Math.min(100, Math.round(((total - actual.min) / (siguiente.min - actual.min)) * 100))
      : 100,
    puntosParaSiguiente: siguiente ? Math.max(0, siguiente.min - total) : 0,
  };
}
