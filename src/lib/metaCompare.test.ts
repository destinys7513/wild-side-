import { describe, expect, it } from "vitest";
import { compareChampions, compareItems, compareRunes, suggestCounters } from "./metaCompare";
import type { Champion, Item, Rune } from "./storage";

function champ(overrides: Partial<Champion> & { id: number; name: string }): Champion {
  return {
    role: "Mid",
    tier: "A",
    winrate: 50,
    pickrate: 5,
    banrate: 2,
    icon: "AA",
    image_url: null,
    ...overrides,
  };
}

function item(overrides: Partial<Item> & { id: number; name: string }): Item {
  return {
    role: "Mid",
    tier: "A",
    winrate: 50,
    usage: 10,
    type: "legendary",
    color: "#8B9CD6",
    cost: 3000,
    ...overrides,
  };
}

function rune(overrides: Partial<Rune> & { id: number; name: string }): Rune {
  return {
    path: "Dominación",
    path_en: "Domination",
    slot: 1,
    description: "",
    ...overrides,
  };
}

describe("comparar campeones", () => {
  it("marca el ganador por más criterios", () => {
    const a = champ({ id: 1, name: "Jinx", tier: "S+", winrate: 54, pickrate: 12, banrate: 20 });
    const b = champ({ id: 2, name: "Ashe", tier: "B", winrate: 49, pickrate: 4, banrate: 5 });
    const result = compareChampions(a, b);
    expect(result.winner).toBe("a");
    expect(result.metrics).toHaveLength(4);
    expect(result.verdict).toContain("Jinx");
  });

  it("empata cuando los datos son iguales", () => {
    const a = champ({ id: 1, name: "Ahri" });
    const b = champ({ id: 2, name: "Lux" });
    const result = compareChampions(a, b);
    expect(result.winner).toBe("tie");
    expect(result.verdict).toContain("empatan");
  });

  it("el banrate alto no cuenta como ventaja", () => {
    const a = champ({ id: 1, name: "Yasuo", banrate: 40 });
    const b = champ({ id: 2, name: "Annie", banrate: 2 });
    const metric = compareChampions(a, b).metrics.find((row) => row.key === "banrate");
    expect(metric?.winner).toBe("b");
  });
});

describe("sugerencias de counters", () => {
  it("prioriza el mismo rol y el tier más alto", () => {
    const target = champ({ id: 1, name: "Akali", role: "Mid", tier: "B", winrate: 49 });
    const champions = [
      target,
      champ({ id: 2, name: "Ahri", role: "Mid", tier: "S+", winrate: 53, pickrate: 12 }),
      champ({ id: 3, name: "Nunu", role: "Jungla", tier: "S", winrate: 52, pickrate: 9 }),
      champ({ id: 4, name: "Annie", role: "Mid", tier: "C", winrate: 47 }),
    ];

    const result = suggestCounters(target, champions, 2);
    expect(result).toHaveLength(2);
    expect(result[0].champion.name).toBe("Ahri");
    expect(result[0].sameRole).toBe(true);
    expect(result[0].reasons.join(" ")).toContain("Medio");
    expect(result.map((entry) => entry.champion.name)).not.toContain("Akali");
  });

  it("devuelve una razón aunque los datos sean parecidos", () => {
    const target = champ({ id: 1, name: "Akali", tier: "A", winrate: 50 });
    const rival = champ({ id: 2, name: "Lux", role: "Support", tier: "A", winrate: 50, pickrate: 5 });
    const [first] = suggestCounters(target, [target, rival]);
    expect(first.reasons).toHaveLength(1);
    expect(first.reasons[0]).toContain("parecidos");
  });
});

describe("comparar objetos", () => {
  it("marca el coste menor como ventaja", () => {
    const a = item({ id: 1, name: "Filo infinito", cost: 3400 });
    const b = item({ id: 2, name: "Bailarín espectral", cost: 2900 });
    const result = compareItems(a, b);
    const cost = result.metrics.find((row) => row.key === "cost");
    expect(cost?.winner).toBe("b");
    expect(result.verdict).toContain("500 de oro menos");
  });

  it("no usa el coste desconocido en el veredicto", () => {
    const a = item({ id: 1, name: "Propio", cost: 0, winrate: 0, usage: 0, tier: "B" });
    const b = item({ id: 2, name: "Sombrío", tier: "S" });
    const result = compareItems(a, b);
    expect(result.winner).toBe("b");
    expect(result.verdict).toContain("sin datos");
  });
});

describe("comparar runas", () => {
  it("dos piedras angulares no se combinan", () => {
    const a = rune({ id: 1, name: "Cosecha oscura", path: "Piedra angular", path_en: "Keystone", slot: undefined });
    const b = rune({ id: 2, name: "Electrocutar", path: "Piedra angular", path_en: "Keystone", slot: undefined });
    const result = compareRunes(a, b);
    expect(result.compatible).toBe(false);
    expect(result.verdict).toContain("piedra angular");
  });

  it("sendas distintas sí se combinan", () => {
    const a = rune({ id: 1, name: "Cosecha oscura", path: "Piedra angular", path_en: "Keystone", slot: undefined });
    const b = rune({ id: 2, name: "Segundo aliento", path: "Determinación", path_en: "Resolve", slot: 2 });
    expect(compareRunes(a, b).compatible).toBe(true);
  });

  it("misma senda y ranura no se combinan", () => {
    const a = rune({ id: 1, name: "Golpe brutal" });
    const b = rune({ id: 2, name: "Cazador voraz" });
    expect(compareRunes(a, b).compatible).toBe(false);
  });

  it("la misma runa no se compara consigo misma", () => {
    const a = rune({ id: 1, name: "Golpe brutal" });
    expect(compareRunes(a, a).verdict).toContain("misma runa");
  });
});
