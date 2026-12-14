import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_PROFILE_STYLE,
  PROFILE_FRAMES,
  frameProgress,
  frameUnlocked,
  framesBetween,
  hexToHslTriplet,
  mergeProfileStyle,
  motionSpec,
  normalizeHexColor,
  resolveAccent,
  pointsToUnlock,
  resolveProfileStyle,
  setEarnedFrames,
  takeFrameUnlocks,
  unlockedFrame,
  withAlpha,
} from "./profileStyle";

describe("estilo del perfil", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("normaliza los colores y rechaza lo que no es hex", () => {
    expect(normalizeHexColor("#abc")).toBe("#AABBCC");
    expect(normalizeHexColor(" #8b6be8 ")).toBe("#8B6BE8");
    expect(normalizeHexColor("red")).toBeNull();
    expect(normalizeHexColor("#12345")).toBeNull();
    expect(normalizeHexColor(42)).toBeNull();
    expect(normalizeHexColor(null)).toBeNull();
  });

  it("compone colores con transparencia", () => {
    expect(withAlpha("#8B6BE8", 0.5)).toBe("rgba(139, 107, 232, 0.5)");
    expect(withAlpha("#FFFFFF", 0)).toBe("rgba(255, 255, 255, 0)");
    expect(withAlpha("nope", 0.2)).toBe("rgba(255, 255, 255, 0.2)");
  });

  it("convierte el acento al triplete HSL que usa el hub", () => {
    expect(hexToHslTriplet("#8B6BE8")).toMatch(/^\d+ \d+% \d+%$/);
    expect(hexToHslTriplet("#FFFFFF")).toBe("0 0% 100%");
    expect(hexToHslTriplet("#000000")).toBe("0 0% 0%");
    expect(hexToHslTriplet("nope")).toBe("263 62% 55%");
  });

  it("usa el acento elegido y cae al del nombre si falta", () => {
    expect(resolveAccent("#34D399", "#8B6BE8")).toBe("#34D399");
    expect(resolveAccent(null, "#8B6BE8")).toBe("#8B6BE8");
    expect(resolveAccent("verde", "tampoco")).toBe("#8B6BE8");
  });

  it("desbloquea los marcos por puntos", () => {
    expect(frameUnlocked("none", 0)).toBe(true);
    expect(frameUnlocked("duo", 249)).toBe(false);
    expect(frameUnlocked("duo", 250)).toBe(true);
    expect(frameUnlocked("prism", 3499)).toBe(false);
    expect(frameUnlocked("prism", 3500)).toBe(true);
    expect(unlockedFrame("prism", 10)).toBe("aura");
    expect(unlockedFrame("prism", 4000)).toBe("prism");
  });

  it("reparte los marcos nuevos en escalones de puntos", () => {
    expect(frameUnlocked("rings", 749)).toBe(false);
    expect(frameUnlocked("rings", 750)).toBe(true);
    expect(frameUnlocked("flare", 1249)).toBe(false);
    expect(frameUnlocked("flare", 1250)).toBe(true);
    expect(frameUnlocked("circuit", 1999)).toBe(false);
    expect(frameUnlocked("circuit", 2000)).toBe(true);
    expect(frameUnlocked("crown", 2499)).toBe(false);
    expect(frameUnlocked("crown", 2500)).toBe(true);
    expect(frameUnlocked("eclipse", 4499)).toBe(false);
    expect(frameUnlocked("eclipse", 4500)).toBe(true);
    expect(frameUnlocked("nebula", 6499)).toBe(false);
    expect(frameUnlocked("nebula", 6500)).toBe(true);
    expect(frameUnlocked("halo", 8999)).toBe(false);
    expect(frameUnlocked("halo", 9000)).toBe(true);
  });

  it("calcula el progreso y lo que falta para cada marco", () => {
    expect(frameProgress(125, 250)).toBe(50);
    expect(frameProgress(0, 250)).toBe(0);
    expect(frameProgress(500, 250)).toBe(100);
    expect(frameProgress(0, 0)).toBe(100);
    expect(pointsToUnlock("halo", 0)).toBe(9000);
    expect(pointsToUnlock("halo", 8999)).toBe(1);
    expect(pointsToUnlock("halo", 9000)).toBe(0);
  });

  it("lista solo los marcos abiertos en el tramo de puntos", () => {
    expect(framesBetween(0, 0)).toEqual([]);
    expect(framesBetween(0, 600).map((frame) => frame.id)).toEqual(["duo", "spark", "corners"]);
    expect(framesBetween(250, 1000).map((frame) => frame.id)).toEqual([
      "spark",
      "corners",
      "rings",
      "comet",
      "shards",
    ]);
    expect(framesBetween(9000, 12000).map((frame) => frame.id)).toEqual(["relic", "void"]);
  });

  it("avisa una sola vez de los marcos nuevos", () => {
    const values = new Map<string, string>();
    const fake = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => void values.set(key, value),
      removeItem: (key: string) => void values.delete(key),
      clear: () => values.clear(),
      key: () => null,
      length: 0,
    } as unknown as Storage;

    vi.stubGlobal("window", { localStorage: fake });

    // Primera visita: solo se guarda la referencia, sin avisos.
    expect(takeFrameUnlocks("u1", 700)).toEqual([]);
    expect(takeFrameUnlocks("u1", 1300).map((frame) => frame.id)).toEqual([
      "rings",
      "comet",
      "shards",
      "flare",
    ]);
    expect(takeFrameUnlocks("u1", 1300)).toEqual([]);
    expect(takeFrameUnlocks("u1", 2000).map((frame) => frame.id)).toEqual(["orbit", "tide", "circuit"]);

    vi.unstubAllGlobals();
  });

  it("el marco Oráculo solo se abre con una predicción ganada", () => {
    setEarnedFrames([]);
    expect(frameUnlocked("oraculo", 30000)).toBe(false);
    expect(unlockedFrame("oraculo", 30000)).toBe("aura");

    setEarnedFrames(["oraculo"]);
    expect(frameUnlocked("oraculo", 0)).toBe(true);
    expect(unlockedFrame("oraculo", 0)).toBe("oraculo");

    setEarnedFrames([]);
  });

  it("mantiene la lista de marcos ordenada y sin repetidos", () => {
    const ids = PROFILE_FRAMES.map((frame) => frame.id);
    expect(new Set(ids).size).toBe(ids.length);
    const thresholds = PROFILE_FRAMES.map((frame) => frame.minPoints);
    expect([...thresholds].sort((a, b) => a - b)).toEqual(thresholds);
    expect(PROFILE_FRAMES.length).toBeGreaterThanOrEqual(15);
  });

  it("sanea un estilo corrupto sin reventar", () => {
    const style = resolveProfileStyle({
      frame: "inventado",
      shape: "circle",
      theme: 7,
      accent: "#abc",
      motion: "intense",
    });

    expect(style.frame).toBe(DEFAULT_PROFILE_STYLE.frame);
    expect(style.shape).toBe("circle");
    expect(style.theme).toBe(DEFAULT_PROFILE_STYLE.theme);
    expect(style.accent).toBe("#AABBCC");
    expect(style.motion).toBe("intense");
    expect(resolveProfileStyle(null)).toEqual(DEFAULT_PROFILE_STYLE);
  });

  it("no deja que una columna vacía borre el estilo local", () => {
    const local = { frame: "orbit" as const, accent: "#F472B6", motion: "intense" as const };
    const same = mergeProfileStyle({ frame: null, accent: null }, local);
    expect(same.frame).toBe("orbit");
    expect(same.accent).toBe("#F472B6");
    expect(same.motion).toBe("intense");

    const remote = mergeProfileStyle({ frame: "prism", shape: "hexagon", motion: "off" }, local);
    expect(remote.frame).toBe("prism");
    expect(remote.shape).toBe("hexagon");
    expect(remote.motion).toBe("off");
    expect(remote.accent).toBe("#F472B6");
  });

  it("el movimiento crece de quieto a intenso", () => {
    const off = motionSpec("off");
    const soft = motionSpec("soft");
    const intense = motionSpec("intense");

    expect(off.kenBurns).toBe(false);
    expect(soft.kenBurns).toBe(true);
    expect(intense.scale).toBeGreaterThan(soft.scale);
    expect(intense.durationSeconds).toBeLessThan(soft.durationSeconds);
    expect(intense.sweepSeconds).toBeLessThan(soft.sweepSeconds);
  });
});
