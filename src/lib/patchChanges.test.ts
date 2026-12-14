import { describe, expect, it } from "vitest";
import { changeLabel, changesForChampion, parsePatchChanges } from "./patchChanges";

describe("cambios de parche", () => {
  it("separa los cambios por línea y guarda el objetivo", () => {
    const changes = parsePatchChanges("Jinx: sube 5 de daño\nAhri: reduce su curación");
    expect(changes).toHaveLength(2);
    expect(changes[0]).toMatchObject({ target: "Jinx", kind: "buff" });
    expect(changes[1]).toMatchObject({ target: "Ahri", kind: "nerf" });
  });

  it("marca novedades y correcciones", () => {
    const changes = parsePatchChanges("Nuevo campeón: Zeri llega a la Grieta\nArreglado el fallo de la torre");
    expect(changes[0].kind).toBe("new");
    expect(changes[1].kind).toBe("fix");
  });

  it("usa ajuste cuando la línea no dice nada claro", () => {
    const changes = parsePatchChanges("Cambios generales en el mapa\nOtros retoques menores");
    expect(changes[0].kind).toBe("adjust");
    expect(changes[0].target).toBe("");
  });

  it("no trata un párrafo suelto como lista de cambios", () => {
    expect(parsePatchChanges("Las mejoras de campeones encabezan esta ronda de ajustes")) .toEqual([]);
    expect(parsePatchChanges("Jinx: sube 5 de daño")).toHaveLength(1);
  });

  it("ignora un resumen sin líneas útiles", () => {
    expect(parsePatchChanges("")).toEqual([]);
    expect(parsePatchChanges("ok")).toEqual([]);
  });

  it("encuentra los cambios de un campeón", () => {
    const changes = parsePatchChanges("Jinx: sube daño\nAhri: reduce curación");
    expect(changesForChampion(changes, "jinx")).toHaveLength(1);
    expect(changesForChampion(changes, "Lux")).toHaveLength(0);
  });

  it("traduce la etiqueta del tipo de cambio", () => {
    expect(changeLabel("buff")).toBe("Mejora");
    expect(changeLabel("nerf", "en")).toBe("Nerf");
  });
});
