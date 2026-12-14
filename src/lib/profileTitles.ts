/**
 * Títulos del perfil y línea de estado.
 *
 * Los títulos son recompensas: cada uno se desbloquea al cumplir un hito que ya
 * mide el hub (puntos, victorias, partidas, antigüedad o ser administrador). Se
 * elige uno a la vez y se guarda como id corto en `profiles.profile_title`.
 */

import { resolveProfileMoodId, type ProfileMoodId } from "./profileMood";

export type ProfileTitleId =
  | "miembro"
  | "constante"
  | "duelista"
  | "estratega"
  | "veterano"
  | "leyenda"
  | "fundador";

export type ProfileTitle = {
  id: ProfileTitleId;
  label: string;
  /** Texto en inglés; si falta, se usa el español. */
  labelEn?: string;
  /** Qué hace falta para usarlo, en palabras. */
  requirement: string;
  requirementEn?: string;
};

/** Datos que ya existen en el perfil y deciden qué títulos están abiertos. */
export type ProfileTitleContext = {
  points: number;
  wins: number;
  games: number;
  /** Fecha de alta en el hub (ISO); `null` si no se conoce. */
  memberSince: string | null;
  isAdmin: boolean;
};

export const PROFILE_TITLES: readonly ProfileTitle[] = [
  { id: "miembro", label: "Miembro", labelEn: "Member", requirement: "Cualquier cuenta", requirementEn: "Any account" },
  { id: "constante", label: "Constante", labelEn: "Steady", requirement: "500 puntos", requirementEn: "500 points" },
  { id: "duelista", label: "Duelista", labelEn: "Duelist", requirement: "25 victorias", requirementEn: "25 wins" },
  { id: "estratega", label: "Estratega", labelEn: "Strategist", requirement: "100 partidas", requirementEn: "100 games" },
  { id: "veterano", label: "Veterano", labelEn: "Veteran", requirement: "6 meses en el hub", requirementEn: "6 months in the hub" },
  { id: "leyenda", label: "Leyenda", labelEn: "Legend", requirement: "5.000 puntos", requirementEn: "5,000 points" },
  { id: "fundador", label: "Fundador", labelEn: "Founder", requirement: "Administrador", requirementEn: "Admin" },
];

export const VETERAN_DAYS = 180;

const TITLE_IDS = PROFILE_TITLES.map((title) => title.id);

export function isProfileTitleId(value: unknown): value is ProfileTitleId {
  return typeof value === "string" && (TITLE_IDS as readonly string[]).includes(value);
}

/** Id guardado → id válido o `null` (sin título). */
export function resolveProfileTitleId(raw: unknown): ProfileTitleId | null {
  return isProfileTitleId(raw) ? raw : null;
}

export function profileTitleLabel(id: ProfileTitleId | null | undefined, lang: "es" | "en" = "es"): string | null {
  if (!id) return null;
  const title = PROFILE_TITLES.find((entry) => entry.id === id);
  if (!title) return null;
  return lang === "en" ? title.labelEn ?? title.label : title.label;
}

/** Nombre y requisito del título en el idioma activo. */
export function titleText(
  title: ProfileTitle,
  lang: "es" | "en" = "es"
): { label: string; requirement: string } {
  return {
    label: lang === "en" ? title.labelEn ?? title.label : title.label,
    requirement: lang === "en" ? title.requirementEn ?? title.requirement : title.requirement,
  };
}

function daysSince(date: string | null): number {
  if (!date) return 0;
  const time = Date.parse(date);
  if (Number.isNaN(time)) return 0;
  return Math.floor((Date.now() - time) / 86_400_000);
}

/** ¿Cumple el hito? Los títulos desconocidos nunca están abiertos. */
export function titleUnlocked(id: ProfileTitleId, context: ProfileTitleContext): boolean {
  switch (id) {
    case "miembro":
      return true;
    case "constante":
      return context.points >= 500;
    case "duelista":
      return context.wins >= 25;
    case "estratega":
      return context.games >= 100;
    case "veterano":
      return daysSince(context.memberSince) >= VETERAN_DAYS;
    case "leyenda":
      return context.points >= 5000;
    case "fundador":
      return context.isAdmin;
    default:
      return false;
  }
}

/** Títulos disponibles para esta persona, en el orden del catálogo. */
export function unlockedTitles(context: ProfileTitleContext): ProfileTitle[] {
  return PROFILE_TITLES.filter((title) => titleUnlocked(title.id, context));
}

/**
 * El título guardado solo se pinta si sigue desbloqueado: si alguien pierde el
 * acceso de administrador, su título de Fundador deja de verse.
 */
export function effectiveProfileTitle(
  id: ProfileTitleId | null,
  context: ProfileTitleContext
): ProfileTitleId | null {
  if (!id) return null;
  return titleUnlocked(id, context) ? id : null;
}

export const STATUS_MAX_LENGTH = 60;

/** Una sola línea, sin espacios de sobra y con el límite del campo. */
export function normalizeStatus(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/\s+/g, " ").trim().slice(0, STATUS_MAX_LENGTH);
}

export type ProfileIdentity = {
  title: ProfileTitleId | null;
  status: string;
  mood: ProfileMoodId | null;
};

const IDENTITY_PREFIX = "wr-profile-identity:v1";

function storage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

/** Copia local por si la base de datos todavía no tiene las columnas nuevas. */
export function readLocalIdentity(userId: string): ProfileIdentity | null {
  const store = storage();
  if (!store || !userId) return null;
  try {
    const raw = store.getItem(`${IDENTITY_PREFIX}:${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { title?: unknown; status?: unknown; mood?: unknown };
    return {
      title: resolveProfileTitleId(parsed.title),
      status: normalizeStatus(parsed.status),
      mood: resolveProfileMoodId(parsed.mood),
    };
  } catch {
    return null;
  }
}

export function writeLocalIdentity(userId: string, identity: ProfileIdentity): void {
  const store = storage();
  if (!store || !userId) return;
  try {
    store.setItem(
      `${IDENTITY_PREFIX}:${userId}`,
      JSON.stringify({
        title: identity.title,
        status: normalizeStatus(identity.status),
        mood: resolveProfileMoodId(identity.mood),
      })
    );
  } catch {
    /* almacenamiento lleno o bloqueado: se ignora */
  }
}

/** El servidor manda; la copia local solo rellena lo que aún no existe allí. */
export function mergeProfileIdentity(
  server: { title?: unknown; status?: string | null; mood?: unknown },
  local: ProfileIdentity | null
): ProfileIdentity {
  const serverTitle = resolveProfileTitleId(server.title);
  const serverStatus = normalizeStatus(server.status);
  return {
    title: serverTitle ?? local?.title ?? null,
    status: serverStatus || local?.status || "",
    mood: resolveProfileMoodId(server.mood) ?? local?.mood ?? null,
  };
}
