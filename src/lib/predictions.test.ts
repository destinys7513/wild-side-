import { describe, expect, it } from "vitest";
import {
  DAILY_PICK_LIMIT,
  DAILY_TOURNAMENT_LIMIT,
  EMPTY_PREDICTION_STATUS,
  canPickToday,
  parsePredictionStatus,
  picksLeft,
  tournamentsLeft,
} from "./predictions";

describe("predicciones: cupos diarios", () => {
  it("empieza con los cupos completos", () => {
    expect(picksLeft(EMPTY_PREDICTION_STATUS)).toBe(DAILY_PICK_LIMIT);
    expect(tournamentsLeft(EMPTY_PREDICTION_STATUS)).toBe(DAILY_TOURNAMENT_LIMIT);
  });

  it("cierra la predicción al llegar a 5 al día", () => {
    const four = { ...EMPTY_PREDICTION_STATUS, picksToday: 4 };
    expect(picksLeft(four)).toBe(1);
    expect(canPickToday(four, false)).toBe(true);

    const five = { ...EMPTY_PREDICTION_STATUS, picksToday: 5 };
    expect(picksLeft(five)).toBe(0);
    expect(canPickToday(five, false)).toBe(false);
    // Ya votó ese torneo: cambiar el equipo no gasta cupo.
    expect(canPickToday(five, true)).toBe(true);
  });

  it("cierra la creación al llegar a 3 torneos al día", () => {
    expect(tournamentsLeft({ ...EMPTY_PREDICTION_STATUS, tournamentsToday: 2 })).toBe(1);
    expect(tournamentsLeft({ ...EMPTY_PREDICTION_STATUS, tournamentsToday: 3 })).toBe(0);
    expect(tournamentsLeft({ ...EMPTY_PREDICTION_STATUS, tournamentsToday: 99 })).toBe(0);
  });

  it("limpia la respuesta del servidor", () => {
    expect(parsePredictionStatus(null)).toEqual(EMPTY_PREDICTION_STATUS);
    expect(
      parsePredictionStatus({
        predicciones_hoy: 2,
        torneos_hoy: "3",
        aciertos: 1.8,
        marco: true,
      })
    ).toEqual({ picksToday: 2, tournamentsToday: 0, hits: 1, hasFrame: true });
  });
});
