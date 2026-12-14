import { describe, expect, it } from "vitest";
import { itemName, localizeText, metricLabel, pathName, roleName, typeName } from "./gameTerms";

describe("gameTerms", () => {
  it("traduce los roles al español", () => {
    expect(roleName("Mid")).toBe("Medio");
    expect(roleName("Support")).toBe("Apoyo");
    expect(roleName("Cazador")).toBe("Tirador");
  });

  it("vuelve al inglés cuando la página está en inglés", () => {
    expect(roleName("Cazador", "en")).toBe("Marksman");
    expect(roleName("Medio", "en")).toBe("Mid");
  });

  it("traduce el rol de relleno y deja los desconocidos tal cual", () => {
    expect(roleName("Relleno", "en")).toBe("Fill");
    expect(roleName("Jungla", "en")).toBe("Jungle");
    expect(roleName("Aventurero", "en")).toBe("Aventurero");
  });

  it("traduce objetos habituales y respeta el resto", () => {
    expect(itemName("Infinity Edge")).toBe("Filo Infinito");
    expect(itemName("infinity edge")).toBe("Filo Infinito");
    expect(itemName("Objeto inventado")).toBe("Objeto inventado");
    expect(itemName("Infinity Edge", "en")).toBe("Infinity Edge");
  });

  it("traduce tipos de objeto y sendas de runas", () => {
    expect(typeName("legendary")).toBe("Legendario");
    expect(typeName("Épico", "en")).toBe("Epic");
    expect(pathName("Keystone")).toBe("Piedra angular");
    expect(pathName("Piedra angular", "en")).toBe("Keystone");
  });

  it("localiza frases de parches", () => {
    expect(localizeText("Patch 7.1 – Rune Overhaul")).toBe("Parche 7.1 – Reforma de runas");
    expect(localizeText("Patch 7.2 Preview")).toBe("Parche 7.2 Avance");
    expect(localizeText("Patch 7.1", "en")).toBe("Patch 7.1");
  });

  it("traduce las etiquetas del comparador", () => {
    expect(metricLabel("Tier")).toBe("Nivel");
    expect(metricLabel("Winrate")).toBe("Victorias");
    expect(metricLabel("Banrate")).toBe("Bloqueo");
    expect(metricLabel("Nivel", "en")).toBe("Tier");
    expect(metricLabel("Balance")).toBe("Balance");
  });
});
