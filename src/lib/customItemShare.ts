/**
 * Enlaces para compartir un objeto propio. El objeto viaja en la URL, así que no
 * hace falta cuenta ni base de datos. Formato: base64url con prefijo "ci1.".
 */
export interface SharedItem {
  name: string;
  role: string;
  tier: string;
  type: string;
  cost: number;
  color: string;
}

const PREFIX = "ci1.";
const ROLES = ["Mid", "Cazador", "Baron", "Support", "Jungla"];
const TIERS = ["S+", "S", "A", "B", "C"];
const TYPES = ["legendary", "epic", "basic"];

function toBase64Url(text: string): string {
  return btoa(unescape(encodeURIComponent(text)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function fromBase64Url(token: string): string {
  const padded = token.replace(/-/g, "+").replace(/_/g, "/");
  return decodeURIComponent(escape(atob(padded + "=".repeat((4 - (padded.length % 4)) % 4))));
}

export function encodeItem(item: SharedItem): string {
  const payload = {
    n: item.name.slice(0, 40),
    r: item.role,
    t: item.tier,
    y: item.type,
    c: Math.max(0, Math.round(item.cost)),
    k: item.color,
  };
  return `${PREFIX}${toBase64Url(JSON.stringify(payload))}`;
}

export type DecodeItemResult = { ok: true; item: SharedItem } | { ok: false; error: string };

export function decodeItem(token: string): DecodeItemResult {
  if (!token || !token.startsWith(PREFIX)) {
    return { ok: false, error: "El enlace del objeto no es válido." };
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(fromBase64Url(token.slice(PREFIX.length))) as Record<string, unknown>;
  } catch {
    return { ok: false, error: "No se pudo leer el objeto del enlace." };
  }

  const name = typeof parsed.n === "string" ? parsed.n.trim() : "";
  if (name.length < 2 || name.length > 40) {
    return { ok: false, error: "El objeto del enlace no tiene un nombre válido." };
  }

  const role = typeof parsed.r === "string" && ROLES.includes(parsed.r) ? parsed.r : "Mid";
  const tier = typeof parsed.t === "string" && TIERS.includes(parsed.t) ? parsed.t : "A";
  const type = typeof parsed.y === "string" && TYPES.includes(parsed.y) ? parsed.y : "legendary";
  const cost = typeof parsed.c === "number" && Number.isFinite(parsed.c) && parsed.c > 0 ? Math.round(parsed.c) : 0;
  const color = typeof parsed.k === "string" && /^#[0-9A-Fa-f]{6}$/.test(parsed.k) ? parsed.k : "#8B9CD6";

  return { ok: true, item: { name, role, tier, type, cost, color } };
}

export function itemShareUrl(origin: string, baseUrl: string, item: SharedItem): string {
  const base = baseUrl.replace(/\/$/, "");
  return `${origin}${base}/meta/items?item=${encodeItem(item)}`;
}
