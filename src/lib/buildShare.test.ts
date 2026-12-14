import { describe, expect, it } from "vitest";
import { buildShareUrl, decodeBuild, encodeBuild, type SharedBuild } from "./buildShare";

const base: SharedBuild = {
  champion: "Jinx",
  role: "Cazador",
  items: ["Filo infinito", "Bailarín espectral", "Sombrío", "Fuerza de la naturaleza", "Botas mágicas"],
  runes: ["Cosecha oscura", "Golpe brutal"],
  note: "Contra equipos con mucha curación ¡ojo! ñandú",
};

describe("enlaces de builds", () => {
  it("codifica y recupera la build completa", () => {
    const result = decodeBuild(encodeBuild(base));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.build.champion).toBe("Jinx");
    expect(result.build.items).toHaveLength(5);
    expect(result.build.runes).toEqual(base.runes);
    expect(result.build.note).toContain("ñandú");
  });

  it("produce un token corto y seguro para URLs", () => {
    const token = encodeBuild(base);
    expect(token.startsWith("1.")).toBe(true);
    expect(token).toMatch(/^[A-Za-z0-9\-._]+$/);
    expect(token.length).toBeLessThan(400);
  });

  it("rechaza un token vacío o con otro prefijo", () => {
    expect(decodeBuild("").ok).toBe(false);
    expect(decodeBuild("abc").ok).toBe(false);
    expect(decodeBuild("2.abc").ok).toBe(false);
  });

  it("rechaza un token dañado", () => {
    expect(decodeBuild("1.@@@").ok).toBe(false);
  });

  it("rechaza builds con menos de cinco objetos", () => {
    const token = encodeBuild({ ...base, items: base.items.slice(0, 3) });
    const result = decodeBuild(token);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("5 objetos");
  });

  it("rechaza un rol desconocido", () => {
    const token = encodeBuild({ ...base, role: "Tanque" });
    expect(decodeBuild(token).ok).toBe(false);
  });

  it("arma una URL absoluta con el token", () => {
    const url = buildShareUrl("https://wr-hub.gg", "/", base);
    expect(url.startsWith("https://wr-hub.gg/meta/comparar?build=1.")).toBe(true);
  });
});
