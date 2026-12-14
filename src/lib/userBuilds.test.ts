import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildsForChampion, listBuilds, removeBuild, saveBuild } from "./userBuilds";
import {
  bannerHint, bannerLayout, dataUrlKilobytes, describeImageShape, fitDimensions, isSupportedImage,
} from "./profileMedia";

function createStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key: string) => data.get(key) ?? null,
    key: (index: number) => [...data.keys()][index] ?? null,
    removeItem: (key: string) => void data.delete(key),
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

const items = ["Filo infinito", "Fuerza de la naturaleza", "Bailarín espectral", "Sombrío", "Botas mágicas"];

describe("builds guardadas", () => {
  beforeEach(() => {
    vi.stubGlobal("window", { localStorage: createStorage() });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("guarda una build válida con cinco objetos", () => {
    const result = saveBuild({ champion: "Jinx", role: "Cazador", items, note: "Late game" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.build.champion).toBe("Jinx");
    expect(listBuilds()).toHaveLength(1);
  });

  it("rechaza builds sin cinco objetos", () => {
    const result = saveBuild({ champion: "Jinx", role: "Cazador", items: items.slice(0, 4) });
    expect(result.ok).toBe(false);
  });

  it("rechaza objetos repetidos", () => {
    const repeated = [items[0], items[0], items[1], items[2], items[3]];
    const result = saveBuild({ champion: "Jinx", role: "Cazador", items: repeated });
    expect(result.ok).toBe(false);
  });

  it("reemplaza la build del mismo campeón y rol", () => {
    saveBuild({ champion: "Jinx", role: "Cazador", items });
    saveBuild({ champion: "Jinx", role: "Cazador", items: [...items].reverse() });
    expect(listBuilds()).toHaveLength(1);
    expect(listBuilds()[0].items[0]).toBe(items[4]);
  });

  it("permite el mismo campeón en otro rol", () => {
    saveBuild({ champion: "Jinx", role: "Cazador", items });
    saveBuild({ champion: "Jinx", role: "Mid", items });
    expect(buildsForChampion("jinx")).toHaveLength(2);
  });

  it("borra solo la build indicada", () => {
    const first = saveBuild({ champion: "Jinx", role: "Cazador", items });
    saveBuild({ champion: "Ahri", role: "Mid", items });
    if (!first.ok) throw new Error("no se guardó");
    removeBuild(first.build.id);
    expect(listBuilds().map((build) => build.champion)).toEqual(["Ahri"]);
  });

  it("sin almacenamiento devuelve una lista vacía", () => {
    vi.unstubAllGlobals();
    expect(listBuilds()).toEqual([]);
  });
});

describe("imágenes de perfil", () => {
  it("acepta solo imágenes por debajo del límite", () => {
    expect(isSupportedImage({ type: "image/png", size: 1000 })).toBe(true);
    expect(isSupportedImage({ type: "application/pdf", size: 1000 })).toBe(false);
    expect(isSupportedImage({ type: "image/png", size: 9 * 1024 * 1024 })).toBe(false);
  });

  it("ajusta dimensiones sin ampliar ni deformar", () => {
    expect(fitDimensions(1200, 600, 256, 256)).toEqual({ width: 256, height: 128 });
    expect(fitDimensions(100, 100, 256, 256)).toEqual({ width: 100, height: 100 });
    expect(fitDimensions(0, 10, 256, 256)).toEqual({ width: 0, height: 0 });
  });

  it("estima el peso de un data URL", () => {
    const payload = "a".repeat(4096);
    expect(dataUrlKilobytes(`data:image/webp;base64,${payload}`)).toBe(3);
    expect(dataUrlKilobytes("")).toBe(0);
  });

  it("rellena el banner con horizontales y encaja el resto", () => {
    // Panorámicas y horizontales (de 4:3 en adelante) llenan el marco.
    expect(bannerLayout(4)).toBe("fill");
    expect(bannerLayout(16 / 9)).toBe("fill");
    expect(bannerLayout(3 / 2)).toBe("fill");
    expect(bannerLayout(4 / 3)).toBe("fill");
    // Cuadradas, verticales y apaisadas muy suaves se ven enteras.
    expect(bannerLayout(1)).toBe("fit");
    expect(bannerLayout(5 / 4)).toBe("fit");
    expect(bannerLayout(3 / 4)).toBe("fit");
    expect(bannerLayout(9 / 16)).toBe("fit");
    // Sin medida todavía se pinta como relleno para no parpadear.
    expect(bannerLayout(0)).toBe("fill");
  });

  it("describe la forma de la imagen y cómo se verá", () => {
    expect(describeImageShape(1200, 400)).toBe("panorámica");
    expect(describeImageShape(1200, 800)).toBe("horizontal");
    expect(describeImageShape(800, 800)).toBe("cuadrada");
    expect(describeImageShape(736, 1104)).toBe("vertical");
    expect(describeImageShape(0, 0)).toBe("imagen");
    expect(bannerHint(736, 1104)).toContain("fondo difuminado");
    expect(bannerHint(1600, 500)).toContain("llena el banner");
    expect(bannerHint(1000, 1000)).toContain("fondo difuminado");
  });
});
