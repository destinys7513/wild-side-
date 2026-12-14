import { getCurrentUser } from "./auth";
import { supabase } from "./supabase";

export interface LfgPost {
  id: number;
  username: string;
  servidor: string;
  rango: string | null;
  rol: string | null;
  horario: string | null;
  mensaje: string;
  estado: "abierto" | "cerrado";
  createdAt: string;
}

interface LfgRow {
  id: number;
  username: string;
  servidor: string;
  rango: string | null;
  rol: string | null;
  horario: string | null;
  mensaje: string;
  estado: string;
  created_at: string;
}

/** Foto y Discord de quien publica, para poder escribirle. */
export interface LfgContact {
  avatarUrl: string | null;
  discord: string | null;
}

interface ContactRow {
  username: string;
  avatar_url: string | null;
  discord?: string | null;
}

export interface LfgInput {
  servidor: string;
  rango: string;
  rol: string;
  horario: string;
  mensaje: string;
}

export const LFG_LIMITS = {
  servidor: 40,
  rango: 40,
  rol: 20,
  horario: 60,
  mensaje: 280,
  minMensaje: 10,
};

export const LFG_SERVIDORES = ["EUW", "EUNE", "NA", "LAS", "LAN", "BR", "SEA", "OCE", "KR", "JP"];
export const LFG_ROLES = ["Mid", "Jungla", "Baron", "Support", "Cazador", "Relleno"];

function toPost(row: LfgRow): LfgPost {
  return {
    id: row.id,
    username: row.username,
    servidor: row.servidor,
    rango: row.rango,
    rol: row.rol,
    horario: row.horario,
    mensaje: row.mensaje,
    estado: row.estado === "cerrado" ? "cerrado" : "abierto",
    createdAt: row.created_at,
  };
}

/**
 * Contacto de los autores del tablón, por nombre de usuario en minúsculas.
 *
 * La foto va en una consulta y el Discord en otra: si la columna `discord`
 * todavía no existe en la base de datos, las fotos se siguen viendo.
 */
export async function fetchLfgContacts(usernames: string[]): Promise<Map<string, LfgContact>> {
  const contacts = new Map<string, LfgContact>();
  if (!supabase) return contacts;

  const names = [...new Set(usernames.map((name) => name.trim()).filter(Boolean))];
  if (names.length === 0) return contacts;

  const [avatars, discords] = await Promise.all([
    supabase.from("profiles").select("username, avatar_url").in("username", names),
    supabase.from("profiles").select("username, discord").in("username", names),
  ]);

  for (const row of (avatars.data ?? []) as ContactRow[]) {
    contacts.set(row.username.toLowerCase(), { avatarUrl: row.avatar_url ?? null, discord: null });
  }
  for (const row of (discords.data ?? []) as ContactRow[]) {
    const key = row.username.toLowerCase();
    const current = contacts.get(key) ?? { avatarUrl: null, discord: null };
    contacts.set(key, { ...current, discord: row.discord ?? null });
  }

  return contacts;
}

/** Publicaciones abiertas de las últimas dos semanas. */
export async function fetchLfgPosts(): Promise<LfgPost[]> {
  if (!supabase) return [];

  const since = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from("lfg_posts")
    .select("id, username, servidor, rango, rol, horario, mensaje, estado, created_at")
    .eq("estado", "abierto")
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(60);

  if (error || !data) {
    if (error) console.error("[lfg] No se pudo cargar el tablón:", error.message);
    return [];
  }

  return (data as LfgRow[]).map(toPost);
}

export function validateLfgInput(input: LfgInput): string | null {
  if (!input.servidor.trim()) return "Indica tu servidor.";
  if (input.servidor.trim().length > LFG_LIMITS.servidor) return "El servidor es demasiado largo.";
  const mensaje = input.mensaje.trim();
  if (mensaje.length < LFG_LIMITS.minMensaje) return `Cuéntanos un poco más (mínimo ${LFG_LIMITS.minMensaje} caracteres).`;
  if (mensaje.length > LFG_LIMITS.mensaje) return `El mensaje no puede pasar de ${LFG_LIMITS.mensaje} caracteres.`;
  if (input.horario.trim().length > LFG_LIMITS.horario) return "El horario es demasiado largo.";
  return null;
}

export async function createLfgPost(input: LfgInput): Promise<LfgPost> {
  if (!supabase) throw new Error("Las cuentas no están configuradas.");
  const user = await getCurrentUser();
  if (!user) throw new Error("Inicia sesión para publicar en el tablón.");

  const problem = validateLfgInput(input);
  if (problem) throw new Error(problem);

  const { data, error } = await supabase
    .from("lfg_posts")
    .insert({
      user_id: user.id,
      servidor: input.servidor.trim(),
      rango: input.rango.trim() || null,
      rol: input.rol.trim() || null,
      horario: input.horario.trim() || null,
      mensaje: input.mensaje.trim(),
    })
    .select("id, username, servidor, rango, rol, horario, mensaje, estado, created_at")
    .single();

  if (error || !data) {
    if (error?.code === "23505") throw new Error("Ya tienes una publicación abierta. Ciérrala para crear otra.");
    throw new Error("No se pudo publicar. Prueba de nuevo.");
  }

  return toPost(data as LfgRow);
}

export async function closeLfgPost(id: number): Promise<void> {
  if (!supabase) throw new Error("Las cuentas no están configuradas.");

  const { error } = await supabase.from("lfg_posts").update({ estado: "cerrado" }).eq("id", id);
  if (error) throw new Error("No se pudo cerrar la publicación.");
}
