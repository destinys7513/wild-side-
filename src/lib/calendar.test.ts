import { describe, expect, it } from "vitest";
import {
  buildAgenda,
  countdownLabel,
  daysUntil,
  eventDate,
  eventKey,
  formatEventLong,
  formatEventTime,
  isPastEvent,
  isValidTime,
  nextUpcoming,
  sortByDate,
} from "./calendar";

const base = new Date("2026-12-06T12:00:00");

const future = { id: 1, title: "Torneo de fin de semana", date: "2026-12-12", time: "20:00" };
const today = { id: 2, title: "Scrim interno", date: "2026-12-06", time: "21:00" };
const past = { id: 3, title: "Parche 7.1", date: "2026-12-01" };

describe("calendario", () => {
  it("valida horas de 00:00 a 23:59", () => {
    expect(isValidTime("00:00")).toBe(true);
    expect(isValidTime("23:59")).toBe(true);
    expect(isValidTime("24:00")).toBe(false);
    expect(isValidTime("9:00")).toBe(false);
    expect(isValidTime(null)).toBe(false);
    expect(formatEventTime("20:00")).toBe("20:00");
    expect(formatEventTime(null)).toBe("Todo el día");
  });

  it("construye la fecha con y sin hora", () => {
    expect(eventDate({ ...future }).getHours()).toBe(20);
    expect(eventDate({ ...past, time: null })?.getHours()).toBe(0);
  });

  it("los eventos sin hora duran todo el día", () => {
    expect(isPastEvent({ ...past }, base)).toBe(true);
    expect(isPastEvent({ id: 4, title: "Hoy", date: "2026-12-06" }, base)).toBe(false);
  });

  it("elige el próximo evento, no el más lejano", () => {
    const next = nextUpcoming([future, today, past], base);
    expect(next?.id).toBe(2);
  });

  it("un evento de hoy que ya terminó no es el próximo", () => {
    const next = nextUpcoming([today, future], new Date("2026-12-06T23:30:00"));
    expect(next?.id).toBe(1);
  });

  it("ordena por fecha real", () => {
    const ids = sortByDate([future, today, past]).map((event) => event.id);
    expect(ids).toEqual([3, 2, 1]);
  });

  it("calcula la cuenta atrás en días naturales", () => {
    expect(daysUntil("2026-12-06", base)).toBe(0);
    expect(daysUntil("2026-12-07", base)).toBe(1);
    expect(countdownLabel("2026-12-06", base)).toBe("Es hoy");
    expect(countdownLabel("2026-12-07", base)).toBe("Mañana");
    expect(countdownLabel("2026-12-12", base)).toBe("Faltan 6 días");
  });

  it("genera una clave estable por fecha y título", () => {
    expect(eventKey({ id: 9, title: "Patch 7.2 – Preview", date: "2027-01-05" })).toBe(
      "2027-01-05:patch-7-2-preview"
    );
  });

  it("formatea fecha larga con hora", () => {
    expect(formatEventLong("2026-12-12", "20:00")).toContain("20:00");
    expect(formatEventLong("2026-12-12", null)).not.toContain("00:00");
  });

  it("mezcla eventos, parches y torneos con su estado", () => {
    const agenda = buildAgenda(
      {
        events: [{ id: 1, title: "Rotación de tienda", date: "2026-12-10", type: "Rotación" }],
        patches: [
          { id: 5, title: "Parche 7.3", version: "7.3", date: "2026-12-20", type: "Parche" },
          { id: 4, title: "Parche 7.2", version: "7.2", date: "2026-12-01", type: "Parche" },
        ],
        tournaments: [
          {
            id: 8, titulo: "Copa interna", fecha: "2026-12-15", estado: "inscripcion",
            equipos: ["A", "B", "C", "D"], campeon: null,
          },
          { id: 9, titulo: "Sin fecha", fecha: null, estado: "en_curso", equipos: ["A", "B"], campeon: null },
        ],
      },
      base
    );

    expect(agenda).toHaveLength(4);
    expect(agenda.map((item) => item.date)).toEqual([
      "2026-12-01", "2026-12-10", "2026-12-15", "2026-12-20",
    ]);

    const patch = agenda.find((item) => item.source === "patch" && item.version === "7.3");
    expect(patch?.status).toBe("anunciado");
    expect(agenda.find((item) => item.source === "patch" && item.version === "7.2")?.status).toBe(
      "publicado"
    );

    const cup = agenda.find((item) => item.source === "tournament");
    expect(cup?.status).toBe("inscripcion");
    expect(cup?.teams).toBe(4);
    expect(cup?.href).toBe("/torneos?torneo=8");
    expect(cup?.key).not.toBe("torneo-9");
  });

  it("no repite un parche o un torneo ya escrito a mano", () => {
    const agenda = buildAgenda({
      events: [
        { id: 1, title: "Lanzamiento del parche 7.2", date: "2026-12-01", type: "Parche" },
        { id: 2, title: "Copa interna", date: "2026-12-15", type: "Torneo" },
      ],
      patches: [{ id: 4, title: "Parche 7.2", version: "7.2", date: "2026-12-01", type: "Parche" }],
      tournaments: [
        {
          id: 8, titulo: "Copa interna", fecha: "2026-12-15", estado: "inscripcion",
          equipos: ["A", "B"], campeon: null,
        },
      ],
    });

    expect(agenda).toHaveLength(2);
    expect(agenda.every((item) => item.source === "event")).toBe(true);
  });
});
