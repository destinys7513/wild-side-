/** Paleta única de tiers: un color por tier para franjas, anillos y auras. */
export const tierHex: Record<string, string> = {
  "S+": "#EAB308",
  S: "#A855F7",
  A: "#3B82F6",
  B: "#22C55E",
  C: "#94A3B8",
  D: "#EF4444",
};

/** Mismo color en HSL sin `hsl()` para usarlo en `--glow`. */
export const tierGlow: Record<string, string> = {
  "S+": "45 93% 52%",
  S: "270 70% 60%",
  A: "217 90% 62%",
  B: "142 70% 48%",
  C: "215 15% 62%",
  D: "0 75% 60%",
};

export function tierColor(tier: string, fallback = "#8B9CD6") {
  return tierHex[tier] ?? fallback;
}

export function tierAura(tier: string, fallback = "263 62% 55%") {
  return tierGlow[tier] ?? fallback;
}
