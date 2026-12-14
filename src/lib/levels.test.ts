import { describe, expect, it } from "vitest";
import { NIVELES, calcularNivel, rankAt } from "./levels";

describe("calcularNivel", () => {
  it("empieza en Recluta con 0 puntos", () => {
    expect(calcularNivel(0)).toEqual({
      nivel: "Recluta",
      nivelMin: 0,
      siguienteNivel: "Integrante",
      siguienteNivelMin: 250,
      progreso: 0,
      puntosParaSiguiente: 250,
    });
  });

  it("sube a Integrante justo en el umbral", () => {
    expect(calcularNivel(250)).toMatchObject({
      nivel: "Integrante",
      siguienteNivel: "Colaborador",
      progreso: 0,
      puntosParaSiguiente: 450,
    });
  });

  it("marca 100% de progreso al borde del siguiente rango", () => {
    expect(calcularNivel(249)).toMatchObject({ nivel: "Recluta", progreso: 100, puntosParaSiguiente: 1 });
    expect(calcularNivel(1499)).toMatchObject({ nivel: "Colaborador", progreso: 100, puntosParaSiguiente: 1 });
  });

  it("Colaborador se calcula sobre su propio tramo", () => {
    expect(calcularNivel(1100)).toMatchObject({
      nivel: "Colaborador",
      siguienteNivel: "Veterano",
      progreso: 50,
      puntosParaSiguiente: 400,
    });
  });

  it("Eclipse queda antes de Aurora", () => {
    expect(calcularNivel(9000)).toMatchObject({
      nivel: "Eclipse",
      siguienteNivel: "Aurora",
      progreso: 0,
      puntosParaSiguiente: 4000,
    });
  });

  it("Aurora es el rango máximo", () => {
    expect(calcularNivel(9000 + 4000)).toEqual({
      nivel: "Aurora",
      nivelMin: 13000,
      siguienteNivel: null,
      siguienteNivelMin: null,
      progreso: 100,
      puntosParaSiguiente: 0,
    });
  });

  it("aguanta valores raros sin romper", () => {
    expect(calcularNivel(-50).nivel).toBe("Recluta");
    expect(calcularNivel(Number.NaN).nivel).toBe("Recluta");
    expect(calcularNivel(Number.POSITIVE_INFINITY).nivel).toBe("Aurora");
  });

  it("los tramos son contiguos", () => {
    for (let i = 1; i < NIVELES.length; i += 1) {
      expect(NIVELES[i].min).toBe(NIVELES[i - 1].max);
    }
  });
});

describe("rankAt", () => {
  it("devuelve el rango con su rareza", () => {
    expect(rankAt(0).id).toBe("recluta");
    expect(rankAt(250).id).toBe("integrante");
    expect(rankAt(700).id).toBe("colaborador");
    expect(rankAt(1500).id).toBe("veterano");
    expect(rankAt(2500).id).toBe("pilar");
    expect(rankAt(4000).id).toBe("guardian");
    expect(rankAt(6000).id).toBe("leyenda");
    expect(rankAt(9000).id).toBe("eclipse");
    expect(rankAt(13000).id).toBe("aurora");
  });

  it("la rareza sube con el rango", () => {
    expect(rankAt(0).rarity).toBe("comun");
    expect(rankAt(4000).rarity).toBe("epico");
    expect(rankAt(6000).rarity).toBe("legendario");
    expect(rankAt(9000).rarity).toBe("mitico");
    expect(rankAt(99999).rarity).toBe("divino");
  });

  it("cada rango tiene nombre en los dos idiomas", () => {
    for (const rank of NIVELES) {
      expect(rank.name.length).toBeGreaterThan(0);
      expect(rank.nameEn.length).toBeGreaterThan(0);
    }
  });
});
