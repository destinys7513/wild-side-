import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addCustomItem, listCustomItems, removeCustomItem } from "./customItems";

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

const input = { name: "Filo del vacío", role: "Mid", tier: "S", type: "legendary", cost: 3200, color: "#F472B6" };

describe("objetos propios", () => {
  beforeEach(() => {
    vi.stubGlobal("window", { localStorage: createStorage() });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("guarda un objeto válido", () => {
    const result = addCustomItem(input);
    expect(result.ok).toBe(true);
    expect(listCustomItems()).toHaveLength(1);
    if (result.ok) expect(result.item.name).toBe("Filo del vacío");
  });

  it("rechaza nombres repetidos sin importar mayúsculas", () => {
    addCustomItem(input);
    expect(addCustomItem({ ...input, name: "filo del vacío" }).ok).toBe(false);
  });

  it("rechaza nombres demasiado cortos", () => {
    expect(addCustomItem({ ...input, name: "a" }).ok).toBe(false);
  });

  it("rechaza un rol que no existe", () => {
    expect(addCustomItem({ ...input, role: "Tanque" }).ok).toBe(false);
  });

  it("borra solo el objeto indicado", () => {
    const first = addCustomItem(input);
    addCustomItem({ ...input, name: "Escudo propio" });
    if (!first.ok) throw new Error("no se guardó");
    const next = removeCustomItem(first.item.id);
    expect(next.map((item) => item.name)).toEqual(["Escudo propio"]);
  });

  it("sin almacenamiento devuelve una lista vacía", () => {
    vi.unstubAllGlobals();
    expect(listCustomItems()).toEqual([]);
  });
});
