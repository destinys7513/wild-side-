/**
 * Contacto de Discord del perfil.
 *
 * El campo acepta el enlace al perfil (https://discord.com/users/123…) o el
 * nombre de usuario (@nombre, nombre o nombre#1234). El enlace abre el perfil
 * directamente; el nombre se copia, porque Discord no abre un perfil solo con
 * el nombre.
 */

export const DISCORD_MAX_LENGTH = 120;

export type DiscordContact =
  | { kind: "link"; url: string }
  | { kind: "handle"; handle: string };

const PROFILE_LINK = /^(?:https?:\/\/)?(?:www\.)?(?:discord\.com|discordapp\.com)\/users\/(\d{15,25})\/?$/i;
const HANDLE = /^@?([a-z0-9._]{2,32})$/i;
const LEGACY_HANDLE = /^(.{2,32})#(\d{4})$/;

/** Texto limpio que se guarda en el perfil. */
export function normalizeDiscord(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").slice(0, DISCORD_MAX_LENGTH);
}

/** Forma de contacto entendible, o `null` si no parece un Discord válido. */
export function parseDiscord(raw: string | null | undefined): DiscordContact | null {
  const value = normalizeDiscord(raw ?? "");
  if (!value) return null;

  const link = value.match(PROFILE_LINK);
  if (link) return { kind: "link", url: `https://discord.com/users/${link[1]}` };

  const legacy = value.match(LEGACY_HANDLE);
  if (legacy) return { kind: "handle", handle: `${legacy[1]}#${legacy[2]}` };

  const handle = value.match(HANDLE);
  if (handle) return { kind: "handle", handle: handle[1] };

  return null;
}

const STORAGE_PREFIX = "wr-profile-discord:v1";

/**
 * Copia en este navegador: si la columna `discord` todavía no existe en la base
 * de datos, el dueño sigue entrando a Busco equipo y el aviso del perfil le
 * recuerda ejecutar el SQL.
 */
export function readLocalDiscord(userId: string): string | null {
  try {
    if (typeof window === "undefined" || !userId) return null;
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}:${userId}`);
    return raw && raw.trim() ? raw : null;
  } catch {
    return null;
  }
}

export function writeLocalDiscord(userId: string, value: string | null): void {
  try {
    if (typeof window === "undefined" || !userId) return;
    const key = `${STORAGE_PREFIX}:${userId}`;
    if (value) window.localStorage.setItem(key, value);
    else window.localStorage.removeItem(key);
  } catch {
    /* almacenamiento bloqueado: se ignora */
  }
}
