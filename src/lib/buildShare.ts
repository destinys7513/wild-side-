/**
 * Enlaces de builds: convierten una build en un texto corto que cabe en la URL
 * para que otra persona la abra y la copie a sus builds.
 */
import { ITEMS_PER_BUILD, MAX_NOTE_LENGTH, ROLES } from "./userBuilds";

export const SHARE_PREFIX = "1.";
const ITEMS_PATTERN = /^[\w\s'.,:;!?¡¿áéíóúÁÉÍÓÚñÑüÜ()\-%/]+$/;
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

export interface SharedBuild {
  champion: string;
  role: string;
  items: string[];
  runes: string[];
  note: string;
}

export type DecodeResult =
  | { ok: true; build: SharedBuild }
  | { ok: false; error: string };

function toBase64Url(bytes: Uint8Array): string {
  let out = "";
  for (let index = 0; index < bytes.length; index += 3) {
    const b0 = bytes[index];
    const b1 = bytes[index + 1];
    const b2 = bytes[index + 2];

    out += ALPHABET[b0 >> 2];
    out += ALPHABET[((b0 & 3) << 4) | ((b1 ?? 0) >> 4)];
    if (b1 === undefined) break;
    out += ALPHABET[((b1 & 15) << 2) | ((b2 ?? 0) >> 6)];
    if (b2 === undefined) break;
    out += ALPHABET[b2 & 63];
  }
  return out;
}

function fromBase64Url(value: string): Uint8Array | null {
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;

  for (const char of value) {
    const index = ALPHABET.indexOf(char);
    if (index < 0) return null;
    buffer = (buffer << 6) | index;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 0xff);
    }
  }

  return new Uint8Array(bytes);
}

export function encodeBuild(build: SharedBuild): string {
  const payload = {
    c: build.champion.trim(),
    r: build.role,
    i: build.items.map((item) => item.trim()),
    u: build.runes.map((rune) => rune.trim()),
    n: build.note.trim().slice(0, MAX_NOTE_LENGTH),
  };
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  return `${SHARE_PREFIX}${toBase64Url(bytes)}`;
}

export function decodeBuild(token: string): DecodeResult {
  const clean = token.trim();
  if (!clean.startsWith(SHARE_PREFIX)) {
    return { ok: false, error: "El enlace de la build no es válido." };
  }

  const bytes = fromBase64Url(clean.slice(SHARE_PREFIX.length));
  if (!bytes || bytes.length === 0) {
    return { ok: false, error: "El enlace de la build está incompleto." };
  }

  let raw: unknown;
  try {
    raw = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return { ok: false, error: "El enlace de la build está dañado." };
  }

  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "El enlace de la build está dañado." };
  }

  const payload = raw as { c?: unknown; r?: unknown; i?: unknown; u?: unknown; n?: unknown };
  const champion = typeof payload.c === "string" ? payload.c.trim() : "";
  const role = typeof payload.r === "string" ? payload.r : "";
  const items = Array.isArray(payload.i) ? payload.i.filter((item): item is string => typeof item === "string") : [];
  const runes = Array.isArray(payload.u) ? payload.u.filter((rune): rune is string => typeof rune === "string") : [];
  const note = typeof payload.n === "string" ? payload.n.slice(0, MAX_NOTE_LENGTH) : "";

  if (!champion || champion.length > 40) {
    return { ok: false, error: "La build compartida no trae un campeón válido." };
  }
  if (!ROLES.includes(role as (typeof ROLES)[number])) {
    return { ok: false, error: "La build compartida no trae un rol válido." };
  }
  const cleanItems = items.map((item) => item.trim()).filter(Boolean);
  if (cleanItems.length !== ITEMS_PER_BUILD) {
    return { ok: false, error: `La build compartida debe traer ${ITEMS_PER_BUILD} objetos.` };
  }
  if (cleanItems.some((item) => item.length > 40 || !ITEMS_PATTERN.test(item))) {
    return { ok: false, error: "La build compartida trae un objeto no válido." };
  }
  if (new Set(cleanItems.map((item) => item.toLowerCase())).size !== cleanItems.length) {
    return { ok: false, error: "La build compartida repite objetos." };
  }
  if (runes.length > 3 || runes.some((rune) => rune.length > 40)) {
    return { ok: false, error: "La build compartida trae runas no válidas." };
  }

  return {
    ok: true,
    build: { champion, role, items: cleanItems, runes: runes.map((rune) => rune.trim()).filter(Boolean), note },
  };
}

/** URL completa y absoluta para compartir una build. */
export function buildShareUrl(origin: string, basePath: string, build: SharedBuild): string {
  const base = `${origin}${basePath.replace(/\/$/, "")}`;
  return `${base}/meta/comparar?build=${encodeBuild(build)}`;
}
