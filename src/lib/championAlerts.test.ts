import { describe, expect, it } from "vitest";
import { alertKey, appendSeenKeys, collectChampionAlerts, unseenChampionAlerts } from "./championAlerts";
import type { Champion, Patch } from "./storage";

const champions: Champion[] = [
  { id: 1, name: "Jinx", role: "Cazador", tier: "S", winrate: 53, pickrate: 12, banrate: 8, icon: "JI", image_url: null },
  { id: 2, name: "Ahri", role: "Mid", tier: "A", winrate: 51, pickrate: 9, banrate: 4, icon: "AH", image_url: null },
];

const patches: Patch[] = [
  { id: 10, title: "Parche 7.2", version: "7.2", summary: "Jinx sube su daño base.", date: "2026-05-12", type: "Parche", image: "", image_url: null },
  { id: 11, title: "Parche 7.1", version: "7.1", summary: "Cambios de objetos y runas.", date: "2026-04-10", type: "Parche", image: "", image_url: null },
];

describe("avisos de campeones seguidos", () => {
  it("solo avisa de parches que nombran al campeón seguido", () => {
    const alerts = collectChampionAlerts(patches, champions, ["jinx"]);
    expect(alerts).toHaveLength(1);
    expect(alerts[0].version).toBe("7.2");
    expect(alerts[0].key).toBe(alertKey(10, "jinx"));
    expect(alerts[0].href).toContain("campeon=jinx");
  });

  it("sin campeones seguidos no hay avisos", () => {
    expect(collectChampionAlerts(patches, champions, [])).toEqual([]);
  });

  it("ignora campeones que no existen en el contenido", () => {
    expect(collectChampionAlerts(patches, champions, ["kai-sa"])).toEqual([]);
  });

  it("ordena del parche más nuevo al más viejo", () => {
    const many: Patch[] = [
      patches[1],
      patches[0],
      { ...patches[0], id: 12, version: "7.3", date: "2026-06-01", summary: "Ajuste menor a Ahri." },
    ];
    const alerts = collectChampionAlerts(many, champions, ["jinx", "ahri"]);
    expect(alerts[0].version).toBe("7.3");
    expect(alerts[1].version).toBe("7.2");
  });

  it("oculta los avisos ya leídos", () => {
    const alerts = collectChampionAlerts(patches, champions, ["jinx"]);
    expect(unseenChampionAlerts(alerts, [alerts[0].key])).toEqual([]);
    expect(unseenChampionAlerts(alerts, [])).toHaveLength(1);
  });

  it("acumula claves leídas sin repetirlas", () => {
    expect(appendSeenKeys(["a:b"], ["a:b", "c:d"])).toEqual(["a:b", "c:d"]);
  });
});
