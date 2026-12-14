import { describe, expect, it } from "vitest";
import { buildClasificacion, type ClasificacionProfile } from "./points";

function profile(overrides: Partial<ClasificacionProfile> = {}): ClasificacionProfile {
  return {
    username: "kai",
    avatarUrl: "https://cdn.test/kai.png",
    accentColor: "#38BDF8",
    moodId: "jugando",
    titleId: "miembro",
    victorias: 0,
    partidas: 0,
    createdAt: "2025-01-01T00:00:00.000Z",
    role: "member",
    ...overrides,
  };
}

describe("buildClasificacion", () => {
  it("lleva foto, ánimo y título del perfil a la fila", () => {
    const [entry] = buildClasificacion(
      [{ username: "Kai", puntos_mensuales: 120, puntos_totales: 1200 }],
      [profile()]
    );

    expect(entry).toMatchObject({
      rank: 1,
      username: "Kai",
      puntosMensuales: 120,
      puntosTotales: 1200,
      nivel: "Colaborador",
      avatarUrl: "https://cdn.test/kai.png",
      accentColor: "#38BDF8",
      moodId: "jugando",
      title: "Miembro",
      role: "member",
    });
  });

  it("empareja el nombre sin distinguir mayúsculas", () => {
    const [entry] = buildClasificacion(
      [{ username: "KAI", puntos_mensuales: 10, puntos_totales: 10 }],
      [profile({ username: "Kai" })]
    );

    expect(entry.avatarUrl).toBe("https://cdn.test/kai.png");
    expect(entry.moodId).toBe("jugando");
  });

  it("deja la fila con nombre y puntos cuando no hay perfil legible", () => {
    const [entry] = buildClasificacion(
      [{ username: "fantasma", puntos_mensuales: 40, puntos_totales: 40 }],
      []
    );

    expect(entry).toMatchObject({
      rank: 1,
      username: "fantasma",
      avatarUrl: null,
      accentColor: null,
      moodId: null,
      title: null,
      role: null,
      nivel: "Recluta",
    });
  });

  it("oculta el título si el hito dejó de cumplirse", () => {
    const [entry] = buildClasificacion(
      [{ username: "kai", puntos_mensuales: 5, puntos_totales: 100 }],
      [profile({ titleId: "leyenda" })]
    );

    expect(entry.title).toBeNull();
  });

  it("mantiene el título de Fundador a los administradores", () => {
    const [entry] = buildClasificacion(
      [{ username: "admin", puntos_mensuales: 5, puntos_totales: 100 }],
      [profile({ username: "admin", role: "admin", titleId: "fundador" })]
    );

    expect(entry.title).toBe("Fundador");
    expect(entry.role).toBe("admin");
  });

  it("numera las filas en el orden recibido", () => {
    const entries = buildClasificacion(
      [
        { username: "a", puntos_mensuales: 30, puntos_totales: 3000 },
        { username: "b", puntos_mensuales: 20, puntos_totales: 2000 },
      ],
      []
    );

    expect(entries.map((entry) => entry.rank)).toEqual([1, 2]);
    expect(entries.map((entry) => entry.nivel)).toEqual(["Pilar", "Veterano"]);
  });
});
