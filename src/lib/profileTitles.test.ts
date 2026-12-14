import { afterEach, describe, expect, it, vi } from "vitest";
import {
  STATUS_MAX_LENGTH,
  effectiveProfileTitle,
  mergeProfileIdentity,
  normalizeStatus,
  profileTitleLabel,
  readLocalIdentity,
  titleUnlocked,
  unlockedTitles,
  writeLocalIdentity,
  type ProfileTitleContext,
} from "./profileTitles";
import { profileMood, resolveProfileMoodId } from "./profileMood";

const base: ProfileTitleContext = {
  points: 0,
  wins: 0,
  games: 0,
  memberSince: null,
  isAdmin: false,
};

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

describe("títulos del perfil", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("solo abre los títulos que cumplen su hito", () => {
    expect(unlockedTitles(base).map((title) => title.id)).toEqual(["miembro"]);
    expect(titleUnlocked("constante", { ...base, points: 500 })).toBe(true);
    expect(titleUnlocked("constante", { ...base, points: 499 })).toBe(false);
    expect(titleUnlocked("duelista", { ...base, wins: 25 })).toBe(true);
    expect(titleUnlocked("estratega", { ...base, games: 100 })).toBe(true);
    expect(titleUnlocked("leyenda", { ...base, points: 5000 })).toBe(true);
    expect(titleUnlocked("fundador", { ...base, isAdmin: true })).toBe(true);
    expect(titleUnlocked("fundador", base)).toBe(false);
  });

  it("cuenta la antigüedad para el título de veterano", () => {
    const old = new Date(Date.now() - 200 * 86_400_000).toISOString();
    const recent = new Date(Date.now() - 10 * 86_400_000).toISOString();
    expect(titleUnlocked("veterano", { ...base, memberSince: old })).toBe(true);
    expect(titleUnlocked("veterano", { ...base, memberSince: recent })).toBe(false);
    expect(titleUnlocked("veterano", { ...base, memberSince: "no es fecha" })).toBe(false);
  });

  it("no pinta un título que ya no se merece", () => {
    expect(effectiveProfileTitle("fundador", base)).toBeNull();
    expect(effectiveProfileTitle("fundador", { ...base, isAdmin: true })).toBe("fundador");
    expect(effectiveProfileTitle(null, base)).toBeNull();
    expect(profileTitleLabel("leyenda")).toBe("Leyenda");
    expect(profileTitleLabel("inventado" as never)).toBeNull();
  });

  it("deja la línea de estado en una sola línea y con límite", () => {
    expect(normalizeStatus("  main   support \n por las noches  ")).toBe("main support por las noches");
    expect(normalizeStatus(null)).toBe("");
    expect(normalizeStatus("x".repeat(200))).toHaveLength(STATUS_MAX_LENGTH);
  });

  it("guarda la copia local y prefiere lo que llega del servidor", () => {
    vi.stubGlobal("window", { localStorage: fakeStorage() });
    writeLocalIdentity("u1", { title: "leyenda", status: "duo por las noches", mood: "hype" });
    expect(readLocalIdentity("u1")).toEqual({
      title: "leyenda",
      status: "duo por las noches",
      mood: "hype",
    });
    expect(readLocalIdentity("u2")).toBeNull();

    expect(
      mergeProfileIdentity({ title: "miembro", status: null, mood: null }, readLocalIdentity("u1"))
    ).toEqual({
      title: "miembro",
      status: "duo por las noches",
      mood: "hype",
    });
    expect(mergeProfileIdentity({ title: null, status: "" }, readLocalIdentity("u1"))).toEqual({
      title: "leyenda",
      status: "duo por las noches",
      mood: "hype",
    });

    // Un ánimo guardado en el servidor manda sobre la copia de este dispositivo.
    expect(
      mergeProfileIdentity({ mood: "relax" }, readLocalIdentity("u1"))?.mood
    ).toBe("relax");
  });

  it("solo acepta ánimos del catálogo", () => {
    expect(profileMood("hype")?.emoji).toBe("🔥");
    expect(profileMood(null)).toBeNull();
    expect(profileMood("inventado" as never)).toBeNull();
    expect(resolveProfileMoodId("relax")).toBe("relax");
    expect(resolveProfileMoodId("nada")).toBeNull();
  });
});
