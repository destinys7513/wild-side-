/**
 * Utilidades del calendario: fechas, horas y el próximo evento del hub.
 * No dependen de la librería de UI para poder probarlas.
 */

export interface CalendarEventLike {
  id: number;
  title: string;
  date: string;
  time?: string | null;
  endTime?: string | null;
  location?: string | null;
  description?: string;
}

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidTime(value: string | null | undefined): boolean {
  return typeof value === "string" && TIME_PATTERN.test(value);
}

/** "20:00" → "20:00"; sin hora → "Todo el día". */
export function formatEventTime(time?: string | null, lang: "es" | "en" = "es"): string {
  if (!isValidTime(time)) return lang === "en" ? "All day" : "Todo el día";
  return time as string;
}

/** Fecha+hora local del evento. Sin hora se toma el inicio del día. */
export function eventDate(event: CalendarEventLike): Date | null {
  const time = isValidTime(event.time) ? `${event.time}:00` : "00:00:00";
  const date = new Date(`${event.date}T${time}`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function eventEndDate(event: CalendarEventLike): Date | null {
  const start = eventDate(event);
  if (!start) return null;
  if (isValidTime(event.endTime)) {
    const end = new Date(`${event.date}T${event.endTime}:00`);
    return Number.isNaN(end.getTime()) ? start : end;
  }
  return start;
}

/** ¿El evento ya terminó? Los eventos sin hora cuentan todo su día. */
export function isPastEvent(event: CalendarEventLike, now = new Date()): boolean {
  const end = eventEndDate(event);
  if (!end) return false;
  if (!isValidTime(event.time)) {
    const endOfDay = new Date(`${event.date}T23:59:59`);
    return endOfDay.getTime() < now.getTime();
  }
  return end.getTime() < now.getTime();
}

export function nextUpcoming<T extends CalendarEventLike>(events: T[], now = new Date()): T | null {
  const upcoming = events
    .filter((event) => !isPastEvent(event, now))
    .sort((a, b) => (eventDate(a)?.getTime() ?? Infinity) - (eventDate(b)?.getTime() ?? Infinity));

  return upcoming[0] ?? null;
}

export function sortByDate<T extends CalendarEventLike>(events: T[]): T[] {
  return [...events].sort((a, b) => (eventDate(a)?.getTime() ?? Infinity) - (eventDate(b)?.getTime() ?? Infinity));
}

/** Días naturales que faltan (0 = hoy, negativo = pasado). */
export function daysUntil(date: string, now = new Date()): number {
  const target = new Date(`${date}T00:00:00`);
  if (Number.isNaN(target.getTime())) return 0;
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
}

/** "Faltan 3 días", "Es hoy", "Mañana". */
export function countdownLabel(date: string, now = new Date(), lang: "es" | "en" = "es"): string {
  const days = daysUntil(date, now);
  if (lang === "en") {
    if (days === 0) return "Today";
    if (days === 1) return "Tomorrow";
    if (days > 1) return `${days} days left`;
    return "Already passed";
  }
  if (days === 0) return "Es hoy";
  if (days === 1) return "Mañana";
  if (days > 1) return `Faltan ${days} días`;
  return "Ya pasó";
}

/** "Vie 18 nov · 20:00" en el idioma activo. */
export function formatEventLong(
  date: string,
  time?: string | null,
  lang: "es" | "en" = "es"
): string {
  const parsed = new Date(`${date}T${isValidTime(time) ? `${time}:00` : "00:00:00"}`);
  if (Number.isNaN(parsed.getTime())) return date;

  const day = parsed.toLocaleDateString(lang === "en" ? "en-GB" : "es-ES", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  return isValidTime(time) ? `${day} · ${time}` : day;
}

// ─── Agenda mezclada ──────────────────────────────────────────────────────────
// El calendario suma tres fuentes: los eventos escritos a mano, los parches
// oficiales y los torneos del hub. Los parches y los torneos no se copian: se
// leen de su tabla y se marcan con su estado.

export type AgendaSource = "event" | "patch" | "tournament";

/** publicado = el parche ya salió; anunciado = fecha oficial, aún no salió. */
export type AgendaStatus =
  | "publicado"
  | "anunciado"
  | "inscripcion"
  | "en_curso"
  | "finalizado";

export interface AgendaEventLike extends CalendarEventLike {
  type: string;
  color?: string;
}

export interface AgendaItem extends AgendaEventLike {
  /** Único entre las tres fuentes; sirve de clave de React. */
  key: string;
  source: AgendaSource;
  status: AgendaStatus | null;
  href: string | null;
  version: string | null;
  teams: number | null;
  champion: string | null;
}

export interface TournamentLike {
  id: number;
  titulo: string;
  fecha: string | null;
  estado: string;
  equipos: string[];
  campeon: string | null;
}

export interface PatchLike {
  id: number;
  title: string;
  version: string;
  date: string;
  type: string;
  summary?: string;
}

function plain(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Un torneo sin fecha no se puede agendar. */
export function tournamentAgendaItem(tournament: TournamentLike): AgendaItem | null {
  if (!tournament.fecha) return null;
  const status: AgendaStatus =
    tournament.estado === "finalizado"
      ? "finalizado"
      : tournament.estado === "en_curso"
        ? "en_curso"
        : "inscripcion";

  return {
    key: `torneo-${tournament.id}`,
    id: tournament.id,
    title: tournament.titulo,
    date: tournament.fecha,
    type: "Torneo",
    description: "",
    source: "tournament",
    status,
    href: `/torneos?torneo=${tournament.id}`,
    version: null,
    teams: tournament.equipos.length,
    champion: tournament.campeon,
  };
}

/** Un parche pasado queda "publicado"; una fecha futura, "anunciado". */
export function patchAgendaItem(patch: PatchLike, now = new Date()): AgendaItem {
  const start = eventDate({ id: patch.id, title: patch.title, date: patch.date });
  const released = !!start && start.getTime() <= now.getTime();

  return {
    key: `parche-${patch.id}`,
    id: patch.id,
    title: patch.title,
    date: patch.date,
    type: patch.type || "Parche",
    description: patch.summary ?? "",
    source: "patch",
    status: released ? "publicado" : "anunciado",
    href: "/actualizaciones",
    version: patch.version || null,
    teams: null,
    champion: null,
  };
}

/**
 * Mezcla eventos, parches y torneos en una sola lista ordenada.
 * Si el admin ya escribió a mano el mismo parche o el mismo torneo, no se repite.
 */
export function buildAgenda(
  input: { events?: AgendaEventLike[]; patches?: PatchLike[]; tournaments?: TournamentLike[] },
  now = new Date()
): AgendaItem[] {
  const events = input.events ?? [];
  const items: AgendaItem[] = events.map((event) => ({
    ...event,
    key: `evento-${event.id}`,
    source: "event",
    status: null,
    href: null,
    version: null,
    teams: null,
    champion: null,
  }));

  const patchEvents = events.filter((event) =>
    ["parche", "preview", "avance"].includes(plain(event.type ?? ""))
  );
  const tournamentEvents = events.filter((event) => plain(event.type ?? "") === "torneo");

  for (const patch of input.patches ?? []) {
    const repeated = patchEvents.some(
      (event) => event.date === patch.date && plain(event.title).includes(plain(patch.version))
    );
    if (!repeated) items.push(patchAgendaItem(patch, now));
  }

  for (const tournament of input.tournaments ?? []) {
    const item = tournamentAgendaItem(tournament);
    if (!item) continue;
    const repeated = tournamentEvents.some(
      (event) => event.date === item.date && plain(event.title) === plain(item.title)
    );
    if (!repeated) items.push(item);
  }

  return sortByDate(items);
}

/** Clave estable para guardar el RSVP aunque la fila de contenido cambie de id. */
export function eventKey(event: CalendarEventLike): string {
  const slug = event.title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${event.date}:${slug || event.id}`;
}
