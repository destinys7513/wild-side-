/**
 * Comparaciones del meta con los datos publicados del parche: campeón contra
 * campeón, objeto contra objeto y compatibilidad de runas. Todo es cálculo
 * local, sin inventar enfrentamientos que el hub no tiene.
 */
import type { Champion, Item, Rune } from "./storage";
import { roleName, type Lang } from "./gameTerms";

export const TIER_WEIGHT: Record<string, number> = {
  "S+": 6,
  S: 5,
  A: 4,
  B: 3,
  C: 2,
  D: 1,
};

export const COUNTER_DISCLAIMER =
  "Sugerencias calculadas con el nivel, las victorias y la elección del parche. No son enfrentamientos reales.";

export type Winner = "a" | "b" | "tie" | "none";
export type MetricKey = "tier" | "winrate" | "pickrate" | "banrate" | "cost" | "usage";

export interface MetricRow {
  /** Clave estable para dar formato; la etiqueta visible cambia con el idioma. */
  key: MetricKey;
  label: string;
  a: number | null;
  b: number | null;
  suffix: string;
  winner: Winner;
  lowerIsBetter?: boolean;
}

export interface ChampionComparison {
  metrics: MetricRow[];
  winner: Winner;
  winsA: number;
  winsB: number;
  verdict: string;
}

export interface CounterSuggestion {
  champion: Champion;
  score: number;
  sameRole: boolean;
  reasons: string[];
}

/** Frases de los veredictos en el idioma activo. */
const TEXT = {
  es: {
    championTie: (a: string, b: string) => `${a} y ${b} empatan en los datos del parche.`,
    championWin: (name: string, wins: number, total: number) =>
      `${name} gana en ${wins} de ${total} criterios del parche.`,
    itemTie: (a: string, b: string) => `${a} y ${b} empatan en los criterios con datos.`,
    itemWin: (name: string, wins: number, total: number) =>
      `${name} gana en ${wins} de ${total} criterios.`,
    cheaper: (name: string, diff: number) => `${name} cuesta ${diff} de oro menos.`,
    unknown: (count: number) => `${count} criterio(s) sin datos para comparar.`,
    sameRune: "Es la misma runa.",
    bothKeystone: "Solo se elige una piedra angular por página.",
    sameSlot: "Dos runas de la misma senda y ranura no se combinan.",
    combinable: "Se pueden combinar en la misma página de runas.",
    sameRole: (role: string) => `Juega en ${role}`,
    tierGap: (tier: string, other: string) => `Nivel ${tier} frente a ${other}`,
    winrateGap: (a: number, b: number) => `Victorias ${a}% frente a ${b}%`,
    similar: "Datos del parche parecidos",
    gold: " de oro",
    keystone: "Piedra angular",
    slot: (n: number) => `Ranura ${n}`,
    secondary: "Secundaria",
  },
  en: {
    championTie: (a: string, b: string) => `${a} and ${b} tie on patch data.`,
    championWin: (name: string, wins: number, total: number) =>
      `${name} wins ${wins} of ${total} patch criteria.`,
    itemTie: (a: string, b: string) => `${a} and ${b} tie on the metrics with data.`,
    itemWin: (name: string, wins: number, total: number) =>
      `${name} wins ${wins} of ${total} criteria.`,
    cheaper: (name: string, diff: number) => `${name} costs ${diff} gold less.`,
    unknown: (count: number) => `${count} metric(s) without data to compare.`,
    sameRune: "It is the same rune.",
    bothKeystone: "Only one keystone per page.",
    sameSlot: "Two runes from the same path and slot do not combine.",
    combinable: "They combine on the same rune page.",
    sameRole: (role: string) => `Plays in ${role}`,
    tierGap: (tier: string, other: string) => `Tier ${tier} against ${other}`,
    winrateGap: (a: number, b: number) => `Winrate ${a}% against ${b}%`,
    similar: "Similar patch data",
    gold: " gold",
    keystone: "Keystone",
    slot: (n: number) => `Slot ${n}`,
    secondary: "Secondary",
  },
} as const;

function compareValues(a: number | null, b: number | null, lowerIsBetter = false): Winner {
  if (a === null || b === null) return "none";
  if (a === b) return "tie";
  const aWins = lowerIsBetter ? a < b : a > b;
  return aWins ? "a" : "b";
}

function tierWeight(tier: string): number {
  return TIER_WEIGHT[tier] ?? 0;
}

function tierValue(tier: string): number | null {
  return TIER_WEIGHT[tier] ?? null;
}

/** Puntuación transparente: más alto es mejor pick para el parche. */
export function championScore(champion: Champion): number {
  return round1(
    tierWeight(champion.tier) * 10 +
      champion.winrate * 0.5 +
      champion.pickrate * 0.2 -
      champion.banrate * 0.15
  );
}

export function compareChampions(a: Champion, b: Champion, lang: Lang = "es"): ChampionComparison {
  const text = TEXT[lang];
  const metrics: MetricRow[] = [
    {
      key: "tier",
      label: "Nivel",
      a: tierValue(a.tier),
      b: tierValue(b.tier),
      suffix: "",
      winner: compareValues(tierValue(a.tier), tierValue(b.tier)),
    },
    {
      key: "winrate",
      label: "Victorias",
      a: a.winrate,
      b: b.winrate,
      suffix: "%",
      winner: compareValues(a.winrate, b.winrate),
    },
    {
      key: "pickrate",
      label: "Elección",
      a: a.pickrate,
      b: b.pickrate,
      suffix: "%",
      winner: compareValues(a.pickrate, b.pickrate),
    },
    {
      key: "banrate",
      label: "Bloqueo",
      a: a.banrate,
      b: b.banrate,
      suffix: "%",
      winner: compareValues(a.banrate, b.banrate, true),
      lowerIsBetter: true,
    },
  ];

  const winsA = metrics.filter((metric) => metric.winner === "a").length;
  const winsB = metrics.filter((metric) => metric.winner === "b").length;
  const winner: Winner = winsA === winsB ? "tie" : winsA > winsB ? "a" : "b";

  const verdict =
    winner === "tie"
      ? text.championTie(a.name, b.name)
      : text.championWin(winner === "a" ? a.name : b.name, Math.max(winsA, winsB), metrics.length);

  return { metrics, winner, winsA, winsB, verdict };
}

/** Candidatos buenos contra un campeón: mismo rol, tier alto y buen winrate. */
export function suggestCounters(
  target: Champion,
  champions: Champion[],
  limit = 4,
  lang: Lang = "es"
): CounterSuggestion[] {
  const text = TEXT[lang];
  const targetTier = tierWeight(target.tier);

  const suggestions = champions
    .filter((candidate) => candidate.id !== target.id)
    .map((candidate) => {
      const sameRole = candidate.role === target.role;
      const tierGap = tierWeight(candidate.tier) - targetTier;
      const winrateGap = round1(candidate.winrate - target.winrate);
      const reasons: string[] = [];

      if (sameRole) reasons.push(text.sameRole(roleName(target.role, lang)));
      if (tierGap > 0) reasons.push(text.tierGap(candidate.tier, target.tier));
      if (winrateGap >= 0.5) reasons.push(text.winrateGap(candidate.winrate, target.winrate));
      if (reasons.length === 0) reasons.push(text.similar);

      const score = round1(
        (sameRole ? 6 : 0) + tierGap * 4 + winrateGap + candidate.pickrate * 0.25 - candidate.banrate * 0.2
      );

      return { champion: candidate, score, sameRole, reasons };
    })
    .sort((left, right) => right.score - left.score);

  return suggestions.slice(0, Math.max(1, limit));
}

export interface ItemComparison {
  metrics: MetricRow[];
  winner: Winner;
  winsA: number;
  winsB: number;
  verdict: string;
}

function knownOrNull(value: number | undefined): number | null {
  return typeof value === "number" && value > 0 ? value : null;
}

export function compareItems(a: Item, b: Item, lang: Lang = "es"): ItemComparison {
  const text = TEXT[lang];
  const costA = knownOrNull(a.cost);
  const costB = knownOrNull(b.cost);
  const metrics: MetricRow[] = [
    {
      key: "cost",
      label: "Coste",
      a: costA,
      b: costB,
      suffix: text.gold,
      winner: compareValues(costA, costB, true),
      lowerIsBetter: true,
    },
    {
      key: "winrate",
      label: "Victorias",
      a: knownOrNull(a.winrate),
      b: knownOrNull(b.winrate),
      suffix: "%",
      winner: compareValues(knownOrNull(a.winrate), knownOrNull(b.winrate)),
    },
    {
      key: "usage",
      label: "Uso",
      a: knownOrNull(a.usage),
      b: knownOrNull(b.usage),
      suffix: "%",
      winner: compareValues(knownOrNull(a.usage), knownOrNull(b.usage)),
    },
    {
      key: "tier",
      label: "Nivel",
      a: tierValue(a.tier),
      b: tierValue(b.tier),
      suffix: "",
      winner: compareValues(tierValue(a.tier), tierValue(b.tier)),
    },
  ];

  const winsA = metrics.filter((metric) => metric.winner === "a").length;
  const winsB = metrics.filter((metric) => metric.winner === "b").length;
  const winner: Winner = winsA === winsB ? "tie" : winsA > winsB ? "a" : "b";

  const parts: string[] = [];
  if (winner === "tie") parts.push(text.itemTie(a.name, b.name));
  else parts.push(text.itemWin(winner === "a" ? a.name : b.name, Math.max(winsA, winsB), metrics.length));

  if (costA !== null && costB !== null && costA !== costB) {
    const cheaper = costA < costB ? a : b;
    parts.push(text.cheaper(cheaper.name, Math.abs(costA - costB)));
  }

  const unknown = metrics.filter((metric) => metric.winner === "none").length;
  if (unknown > 0) parts.push(text.unknown(unknown));

  return { metrics, winner, winsA, winsB, verdict: parts.join(" ") };
}

export type RuneRowKey = "path" | "slot" | "name" | "effect";

export interface RuneComparison {
  /** Cada fila lleva una clave: la página traduce la etiqueta. */
  rows: { key: RuneRowKey; a: string; b: string }[];
  compatible: boolean;
  verdict: string;
}

export function compareRunes(a: Rune, b: Rune, lang: Lang = "es"): RuneComparison {
  const text = TEXT[lang];
  const rows = [
    { key: "path" as const, a: a.path, b: b.path },
    { key: "slot" as const, a: runeSlotLabel(a, lang), b: runeSlotLabel(b, lang) },
    { key: "name" as const, a: a.name_en ?? "—", b: b.name_en ?? "—" },
    { key: "effect" as const, a: a.description || "—", b: b.description || "—" },
  ];

  if (a.id === b.id) {
    return { rows, compatible: false, verdict: text.sameRune };
  }

  const bothKeystone = a.path_en === "Keystone" && b.path_en === "Keystone";
  if (bothKeystone) {
    return { rows, compatible: false, verdict: text.bothKeystone };
  }

  const samePath = (a.path_en ?? a.path) === (b.path_en ?? b.path);
  const sameSlot = typeof a.slot === "number" && a.slot === b.slot;
  if (samePath && sameSlot) {
    return { rows, compatible: false, verdict: text.sameSlot };
  }

  return { rows, compatible: true, verdict: text.combinable };
}

export function runeSlotLabel(rune: Rune, lang: Lang = "es"): string {
  const text = TEXT[lang];
  if (rune.path_en === "Keystone") return text.keystone;
  return typeof rune.slot === "number" ? text.slot(rune.slot) : text.secondary;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}
