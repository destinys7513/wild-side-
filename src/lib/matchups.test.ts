import { describe, expect, it } from "vitest";
import { counterList, findMatchup, parseMatchup, type Matchup } from "./matchups";
import type { Champion } from "./storage";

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

describe("matchups", () => {
  it("lee una fila válida de contenido", () => {
    const result = parseMatchup({
      id: 4,
      data: {
        champion: "Akali",
        patch: "7.2",
        counters: [{ champion: "Ahri", reason: "Rango y presión temprana", source: "equipo" }],
      },
    });

    expect(result?.champion).toBe("Akali");
    expect(result?.counters).toHaveLength(1);
    expect(result?.counters[0].source).toBe("equipo");
  });

  it("descarta filas sin campeón o con datos raros", () => {
    expect(parseMatchup({ id: 1, data: { counters: [] } })).toBeNull();
    expect(parseMatchup({ id: 2, data: null })).toBeNull();
    expect(parseMatchup({ id: 3, data: { champion: "Akali", counters: "no" } })?.counters).toEqual([]);
  });

  it("busca el enfrentamiento sin distinguir mayúsculas", () => {
    const list: Matchup[] = [
      { id: 1, champion: "Akali", counters: [{ champion: "Ahri", reason: "" }] },
    ];
    expect(findMatchup("akali", list)?.id).toBe(1);
    expect(findMatchup("Lux", list)).toBeNull();
  });

  it("pone primero los enfrentamientos publicados", () => {
    const target = champ({ id: 1, name: "Akali", tier: "B", winrate: 48 });
    const champions = [
      target,
      champ({ id: 2, name: "Ahri", tier: "S+", winrate: 54, pickrate: 12 }),
      champ({ id: 3, name: "Lux", role: "Support", tier: "S", winrate: 53 }),
    ];
    const matchups: Matchup[] = [
      { id: 7, champion: "Akali", counters: [{ champion: "Lux", reason: "Publicado por el equipo" }] },
    ];

    const result = counterList(target, champions, matchups, 2);
    expect(result[0].champion.name).toBe("Lux");
    expect(result[0].origin).toBe("publicado");
    expect(result[0].reasons[0]).toContain("Publicado");
    expect(result[1].champion.name).toBe("Ahri");
    expect(result[1].origin).toBe("calculado");
  });

  it("sin enfrentamientos publicados usa solo el cálculo", () => {
    const target = champ({ id: 1, name: "Akali", tier: "C", winrate: 45 });
    const champions = [target, champ({ id: 2, name: "Ahri", tier: "S+", winrate: 55, pickrate: 10 })];
    const result = counterList(target, champions, [], 3);
    expect(result).toHaveLength(1);
    expect(result[0].origin).toBe("calculado");
  });

  it("no repite un campeón publicado y calculado", () => {
    const target = champ({ id: 1, name: "Akali", tier: "C", winrate: 45 });
    const champions = [target, champ({ id: 2, name: "Ahri", tier: "S+", winrate: 55, pickrate: 10 })];
    const matchups: Matchup[] = [
      { id: 1, champion: "Akali", counters: [{ champion: "Ahri", reason: "Publicado" }] },
    ];
    const result = counterList(target, champions, matchups, 3);
    expect(result.filter((entry) => entry.champion.name === "Ahri")).toHaveLength(1);
  });
});
