import { describe, expect, it } from "vitest";
import { bracketChampion, buildBracket, nextPowerOfTwo, normalizeTeams, roundLabel, validateTournament } from "./tournaments";

describe("cuadro de torneo", () => {
  it("redondea a la potencia de dos siguiente", () => {
    expect(nextPowerOfTwo(1)).toBe(1);
    expect(nextPowerOfTwo(3)).toBe(4);
    expect(nextPowerOfTwo(5)).toBe(8);
    expect(nextPowerOfTwo(8)).toBe(8);
  });

  it("etiqueta las rondas", () => {
    expect(roundLabel(1)).toBe("Final");
    expect(roundLabel(2)).toBe("Semifinales");
    expect(roundLabel(4)).toBe("Cuartos");
    expect(roundLabel(8)).toBe("Octavos");
  });

  it("con 8 equipos crea 3 rondas de 4, 2 y 1 partidos", () => {
    const rounds = buildBracket(Array.from({ length: 8 }, (_, i) => `Equipo ${i + 1}`));
    expect(rounds.map((round) => round.matches.length)).toEqual([4, 2, 1]);
    expect(rounds[0].matches[0].a).toBe("Equipo 1");
    expect(rounds[0].matches[0].b).toBe("Equipo 2");
  });

  it("los huecos del cuadro pasan solos a la ronda siguiente", () => {
    const rounds = buildBracket(["Solo"]);
    expect(rounds).toEqual([]);

    const three = buildBracket(["A", "B", "C"]);
    expect(three[0].matches).toHaveLength(2);
    expect(three[0].matches[1].winner).toBe("C");
  });

  it("propaga los ganadores guardados hasta la final", () => {
    const equipos = ["A", "B", "C", "D"];
    const first = buildBracket(equipos);
    const resultados = {
      r0m0: "A",
      r0m1: "D",
    };
    const second = buildBracket(equipos, resultados);
    expect(second[0].matches[0].winner).toBe("A");
    expect(second[1].matches[0].a).toBe("A");
    expect(second[1].matches[0].b).toBe("D");

    const final = buildBracket(equipos, { ...resultados, r1m0: "D" });
    expect(bracketChampion(final)).toBe("D");
  });

  it("ignora resultados de equipos que no juegan ese partido", () => {
    const rounds = buildBracket(["A", "B", "C", "D"], { r0m0: "C" });
    expect(rounds[0].matches[0].winner).toBeNull();
  });

  it("normaliza equipos: recorta, quita vacíos y duplicados", () => {
    expect(normalizeTeams("  Alpha \n\nbeta\nalpha\nBeta 2")).toEqual(["Alpha", "beta", "Beta 2"]);
  });

  it("valida la creación de torneos", () => {
    expect(validateTournament("Copa WR", ["A", "B"])).toBeNull();
    expect(validateTournament("X", ["A", "B"])).not.toBeNull();
    expect(validateTournament("Copa WR", ["A"])).not.toBeNull();
  });
});
