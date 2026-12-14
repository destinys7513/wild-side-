import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readVotes, totalVotes, voteBuild } from "./buildVotes";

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

describe("votos de equipamientos", () => {
  beforeEach(() => {
    vi.stubGlobal("window", { localStorage: createStorage() });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("guarda un voto positivo", () => {
    expect(voteBuild(3, 1)).toBe(1);
    expect(readVotes()["3"]).toBe(1);
    expect(totalVotes(3, 10)).toBe(11);
  });

  it("quita el voto si se repite", () => {
    voteBuild(3, 1);
    expect(voteBuild(3, 1)).toBeNull();
    expect(totalVotes(3, 10)).toBe(10);
  });

  it("cambia de sentido sin duplicar", () => {
    voteBuild(5, 1);
    expect(voteBuild(5, -1)).toBe(-1);
    expect(totalVotes(5, 4)).toBe(3);
  });

  it("nunca baja de cero", () => {
    voteBuild(9, -1);
    expect(totalVotes(9, 0)).toBe(0);
  });

  it("sin almacenamiento no falla", () => {
    vi.unstubAllGlobals();
    expect(readVotes()).toEqual({});
    expect(totalVotes(1, 2)).toBe(2);
  });
});
