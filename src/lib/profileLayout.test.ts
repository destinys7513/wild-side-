import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_PROFILE_LAYOUT,
  mergeProfileLayout,
  moveProfileModule,
  readLocalLayout,
  reorderProfileLayout,
  resolveProfileLayout,
  resolveProfileLayoutState,
  serializeProfileLayout,
  toggleModuleHidden,
  writeLocalLayout,
} from "./profileLayout";

function fakeStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
    clear: () => data.clear(),
    key: (index: number) => [...data.keys()][index] ?? null,
    get length() {
      return data.size;
    },
  } as Storage;
}

describe("orden del perfil", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("empieza con el orden por defecto y todo visible", () => {
    expect(resolveProfileLayout(null)).toEqual(DEFAULT_PROFILE_LAYOUT);
    expect(resolveProfileLayout("no es json")).toEqual(DEFAULT_PROFILE_LAYOUT);
    expect(resolveProfileLayoutState(undefined)).toEqual({
      order: DEFAULT_PROFILE_LAYOUT,
      hidden: [],
    });
  });

  it("limpia ids desconocidos, repetidos y añade los que falten", () => {
    expect(resolveProfileLayout(["cuenta", "cuenta", "inventado"])).toEqual([
      "cuenta",
      "stats",
      "rendimiento",
    ]);
    // La columna llega como texto desde Supabase.
    expect(resolveProfileLayout('["rendimiento","stats"]')).toEqual([
      "rendimiento",
      "stats",
      "cuenta",
    ]);
  });

  it("mueve una sección y no se sale de los límites", () => {
    const base = resolveProfileLayout(null);
    expect(moveProfileModule(base, "cuenta", -1)).toEqual(["stats", "cuenta", "rendimiento"]);
    expect(moveProfileModule(base, "stats", 1)).toEqual(["rendimiento", "stats", "cuenta"]);
    expect(moveProfileModule(base, "stats", -1)).toEqual(base);
    expect(moveProfileModule(base, "cuenta", 1)).toEqual(base);
  });

  it("coloca la sección arrastrada en su nueva posición", () => {
    const base = resolveProfileLayout(null);
    expect(reorderProfileLayout(base, 0, 2)).toEqual(["rendimiento", "cuenta", "stats"]);
    expect(reorderProfileLayout(base, 2, 0)).toEqual(["cuenta", "stats", "rendimiento"]);
    // Fuera de rango o sin movimiento: el orden no cambia.
    expect(reorderProfileLayout(base, 1, 1)).toEqual(base);
    expect(reorderProfileLayout(base, 0, 5)).toEqual(base);
  });

  it("prefiere el orden del servidor y si no hay usa el local", () => {
    expect(mergeProfileLayout('["cuenta","stats","rendimiento"]', ["rendimiento"])).toEqual({
      order: ["cuenta", "stats", "rendimiento"],
      hidden: [],
    });
    expect(mergeProfileLayout(null, ["rendimiento", "cuenta", "stats"])).toEqual({
      order: ["rendimiento", "cuenta", "stats"],
      hidden: [],
    });
    expect(mergeProfileLayout(undefined, null)).toEqual({
      order: DEFAULT_PROFILE_LAYOUT,
      hidden: [],
    });
  });

  it("guarda y lee la copia local por usuario", () => {
    vi.stubGlobal("window", { localStorage: fakeStorage() });
    writeLocalLayout("u1", { order: ["cuenta", "stats", "rendimiento"], hidden: ["rendimiento"] });
    expect(readLocalLayout("u1")).toEqual({
      order: ["cuenta", "stats", "rendimiento"],
      hidden: ["rendimiento"],
    });
    expect(readLocalLayout("u2")).toBeNull();
  });

  it("oculta secciones pero nunca todas", () => {
    const base = resolveProfileLayoutState(null);
    const withoutStats = toggleModuleHidden(base, "stats");
    expect(withoutStats.hidden).toEqual(["stats"]);
    const twoHidden = toggleModuleHidden(withoutStats, "rendimiento");
    expect(twoHidden.hidden).toEqual(["stats", "rendimiento"]);
    // La última visible (cuenta) no se puede ocultar.
    expect(toggleModuleHidden(twoHidden, "cuenta")).toEqual(twoHidden);
    // Volver a mostrarla la quita de la lista.
    expect(toggleModuleHidden(withoutStats, "stats").hidden).toEqual([]);
    // Un archivo con todas ocultas se corrige al leerlo.
    expect(resolveProfileLayoutState('{"order":["stats","rendimiento","cuenta"],"hidden":["stats","rendimiento","cuenta"]}').hidden).toEqual([
      "stats",
      "rendimiento",
    ]);
  });

  it("solo guarda objeto cuando hay secciones ocultas", () => {
    const base = resolveProfileLayoutState(['cuenta', 'stats']);
    expect(serializeProfileLayout(base)).toBe('["cuenta","stats","rendimiento"]');
    expect(serializeProfileLayout(toggleModuleHidden(base, "stats"))).toBe(
      '{"order":["cuenta","stats","rendimiento"],"hidden":["stats"]}'
    );
    // Ida y vuelta conservando ocultas.
    const hiddenState = resolveProfileLayoutState(serializeProfileLayout(toggleModuleHidden(base, "stats")));
    expect(hiddenState).toEqual({ order: ["cuenta", "stats", "rendimiento"], hidden: ["stats"] });
  });
});
