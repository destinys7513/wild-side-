import { getCurrentUser, getProfile, listProfiles, updateProfile, type Profile } from "./auth";
// Una sola tabla de rangos para todo el hub: Puntos, perfil y clasificación.
import { calcularNivel } from "./levels";
import { effectiveProfileTitle, profileTitleLabel, type ProfileTitleId } from "./profileTitles";
import type { ProfileMoodId } from "./profileMood";
import { supabase } from "./supabase";

export interface UsuarioPuntos {
  puntosTotales: number;
  puntosMensuales: number;
  username: string | null;
  tagWildRift: string | null;
  nivel: string;
  nivelMin: number;
  siguienteNivel: string | null;
  siguienteNivelMin: number | null;
  progreso: number;
  puntosParaSiguiente: number;
  servidor: string | null;
  rango: string | null;
  partidas: number | null;
  kda: string | null;
  winrate: string | null;
  victorias: number | null;
  derrotas: number | null;
}

export interface Recompensa {
  id: number;
  titulo: string;
  descripcion: string;
  costoPuntos: number;
  imagenUrl: string | null;
  activa: boolean;
  createdAt?: string;
}

export interface Reto {
  id: number;
  titulo: string;
  descripcion: string;
  puntosRecompensa: number;
  tipo: string;
}

export interface ClasificacionEntry {
  rank: number;
  username: string | null;
  puntosMensuales: number;
  puntosTotales: number;
  nivel: string;
  /** Foto del perfil, para que la fila no sea solo un nombre. */
  avatarUrl: string | null;
  /** Acento elegido en el perfil; `null` deja el color derivado del nombre. */
  accentColor: string | null;
  moodId: ProfileMoodId | null;
  /** Título ya resuelto; solo aparece si el hito sigue cumplido. */
  title: string | null;
  role: "admin" | "member" | null;
}

/** Datos del perfil que se necesitan para personalizar una fila. */
export type ClasificacionProfile = {
  username: string;
  avatarUrl: string | null;
  accentColor: string | null;
  moodId: ProfileMoodId | null;
  titleId: ProfileTitleId | null;
  victorias: number | null;
  partidas: number | null;
  createdAt: string;
  role: string;
};

type LeaderboardRow = {
  username: string | null;
  puntos_mensuales: number | null;
  puntos_totales: number | null;
};

export interface Canje {
  id: number;
  estado: string;
  fechaCanje: string;
  usuarioId?: string;
  username?: string | null;
  recompensaTitulo: string | null;
  costoPuntos: number | null;
}

export interface UsuarioAdmin {
  id: string;
  username: string | null;
  email: string | null;
  role: string;
  tagWildRift: string | null;
  puntosTotales: number;
  puntosMensuales: number;
  servidor: string | null;
  rango: string | null;
  partidas: number | null;
  kda: string | null;
  winrate: string | null;
  victorias: number | null;
  derrotas: number | null;
  createdAt: string | null;
}

export interface PerfilInput {
  servidor: string;
  rango: string;
  partidas: string;
  kda: string;
  winrate: string;
  victorias: string;
  derrotas: string;
}

export interface RecompensaInput {
  titulo: string;
  descripcion: string;
  costoPuntos: number;
  imagenUrl: string | null;
  activa: boolean;
}

export interface RetoInput {
  titulo: string;
  descripcion: string;
  puntosRecompensa: number;
  tipo: string;
}

interface RewardRow {
  id: number;
  titulo: string;
  descripcion: string | null;
  costo_puntos: number | null;
  imagen_url: string | null;
  activa: boolean | null;
  created_at: string | null;
}

interface ChallengeRow {
  id: number;
  titulo: string;
  descripcion: string | null;
  puntos_recompensa: number | null;
  tipo: string | null;
}

interface RedemptionRow {
  id: number;
  usuario_id: string;
  recompensa_titulo: string | null;
  costo_puntos: number | null;
  estado: string;
  created_at: string;
}

// ─── Mapeos ───────────────────────────────────────────────────────────────────

function toUsuarioPuntos(profile: Profile): UsuarioPuntos {
  return {
    puntosTotales: profile.puntosTotales,
    puntosMensuales: profile.puntosMensuales,
    username: profile.username,
    tagWildRift: profile.tagWildRift,
    ...calcularNivel(profile.puntosTotales),
    servidor: profile.servidor,
    rango: profile.rango,
    partidas: profile.partidas,
    kda: profile.kda,
    winrate: profile.winrate,
    victorias: profile.victorias,
    derrotas: profile.derrotas,
  };
}

function toUsuarioAdmin(profile: Profile): UsuarioAdmin {
  return {
    id: profile.id,
    username: profile.username,
    email: null,
    role: profile.role,
    tagWildRift: profile.tagWildRift,
    puntosTotales: profile.puntosTotales,
    puntosMensuales: profile.puntosMensuales,
    servidor: profile.servidor,
    rango: profile.rango,
    partidas: profile.partidas,
    kda: profile.kda,
    winrate: profile.winrate,
    victorias: profile.victorias,
    derrotas: profile.derrotas,
    createdAt: profile.createdAt,
  };
}

function toRecompensa(row: RewardRow): Recompensa {
  return {
    id: row.id,
    titulo: row.titulo,
    descripcion: row.descripcion ?? "",
    costoPuntos: row.costo_puntos ?? 0,
    imagenUrl: row.imagen_url,
    activa: row.activa ?? true,
    createdAt: row.created_at ?? undefined,
  };
}

function toReto(row: ChallengeRow): Reto {
  return {
    id: row.id,
    titulo: row.titulo,
    descripcion: row.descripcion ?? "",
    puntosRecompensa: row.puntos_recompensa ?? 0,
    tipo: row.tipo ?? "diario",
  };
}

function toCanje(row: RedemptionRow, username: string | null): Canje {
  return {
    id: row.id,
    estado: row.estado,
    fechaCanje: row.created_at,
    usuarioId: row.usuario_id,
    username,
    recompensaTitulo: row.recompensa_titulo,
    costoPuntos: row.costo_puntos,
  };
}

// ─── Puntos del usuario (Supabase) ────────────────────────────────────────────

export const fetchUsuarioPuntos = async (): Promise<UsuarioPuntos> => {
  const user = await getCurrentUser();
  if (!user) throw new Error("Usuario no autenticado");

  const profile = await getProfile(user.id);
  if (!profile) throw new Error("No encontramos tu perfil. Vuelve a iniciar sesión.");

  return toUsuarioPuntos(profile);
};

/**
 * Suma 10 puntos por la primera visita del día. Devuelve los puntos otorgados.
 * El control lo lleva el servidor (`claim_daily_points`), así que borrar el
 * localStorage o cambiar de navegador no da puntos extra.
 */
export const otorgarPuntosDiarios = async (): Promise<number> => {
  if (!supabase) return 0;

  const { data, error } = await supabase.rpc("claim_daily_points");

  if (error) {
    console.error("[puntos] No se pudo sumar la visita diaria:", error.message);
    return 0;
  }

  return typeof data === "number" ? data : 0;
};

// ─── Clasificación (pública) ──────────────────────────────────────────────────

/**
 * Cruza las filas del leaderboard con los perfiles para llevar la foto, el
 * ánimo y el título a la clasificación. La función SQL solo devuelve nombres y
 * puntos, así que sin este cruce las filas parecían perfiles vacíos.
 *
 * Se empareja por nombre sin distinguir mayúsculas: el leaderboard y la tabla
 * de perfiles no garantizan el mismo formato.
 */
export function buildClasificacion(
  rows: readonly LeaderboardRow[],
  profiles: readonly ClasificacionProfile[]
): ClasificacionEntry[] {
  const byUsername = new Map(profiles.map((profile) => [profile.username.trim().toLowerCase(), profile]));

  return rows.map((row, index) => {
    const puntosTotales = row.puntos_totales ?? 0;
    const profile = row.username ? byUsername.get(row.username.trim().toLowerCase()) : undefined;
    const titleId = effectiveProfileTitle(profile?.titleId ?? null, {
      points: puntosTotales,
      wins: profile?.victorias ?? 0,
      games: profile?.partidas ?? 0,
      memberSince: profile?.createdAt ?? null,
      isAdmin: profile?.role === "admin",
    });

    return {
      rank: index + 1,
      username: row.username,
      puntosMensuales: row.puntos_mensuales ?? 0,
      puntosTotales,
      nivel: calcularNivel(puntosTotales).nivel,
      avatarUrl: profile?.avatarUrl ?? null,
      accentColor: profile?.accentColor ?? null,
      moodId: profile?.moodId ?? null,
      title: profileTitleLabel(titleId),
      role: profile ? (profile.role === "admin" ? "admin" : "member") : null,
    };
  });
}

export const fetchClasificacion = async (): Promise<ClasificacionEntry[]> => {
  if (!supabase) return [];

  const { data, error } = await supabase.rpc("leaderboard");
  if (error || !data) return [];

  // Sin perfiles legibles (sesión cerrada o RLS) la fila sigue saliendo con
  // nombre y puntos, solo pierde los extras.
  const profiles = await listProfiles().catch(() => []);
  return buildClasificacion(data as LeaderboardRow[], profiles);
};

/**
 * Avisa cuando cambian los puntos de cualquier jugador. La clasificación se
 * refresca con ese aviso, así el tablón no se queda con la cifra de la última
 * carga. Los cambios llegan juntos, por eso se juntan en un solo aviso.
 *
 * Realtime respeta RLS: sin sesión no llegan avisos, y quien llama añade un
 * repaso periódico como respaldo.
 */
export function subscribeToPuntos(onChange: () => void): () => void {
  const client = supabase;
  if (!client) return () => {};

  let timer: ReturnType<typeof setTimeout> | undefined;
  const notify = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => onChange(), 600);
  };

  const channel = client
    .channel("puntos-live")
    .on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "profiles" },
      notify
    )
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "profiles" },
      notify
    )
    .subscribe();

  return () => {
    if (timer) clearTimeout(timer);
    void client.removeChannel(channel);
  };
}

// ─── Recompensas y retos (catálogo compartido) ────────────────────────────────

export const fetchRecompensas = async (): Promise<Recompensa[]> => {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("rewards")
    .select("*")
    .eq("activa", true)
    .order("costo_puntos", { ascending: true });

  if (error || !data) return [];
  return (data as RewardRow[]).map(toRecompensa);
};

export const fetchRetos = async (): Promise<Reto[]> => {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("challenges")
    .select("*")
    .order("created_at", { ascending: true });

  if (error || !data) return [];
  return (data as ChallengeRow[]).map(toReto);
};

export const fetchAdminRecompensas = async (): Promise<Recompensa[]> => {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("rewards")
    .select("*")
    .order("costo_puntos", { ascending: true });

  if (error || !data) return [];
  return (data as RewardRow[]).map(toRecompensa);
};

export const crearRecompensa = async (data: RecompensaInput): Promise<{ item: Recompensa }> => {
  if (!supabase) throw new Error("Las cuentas no están configuradas.");

  const { data: row, error } = await supabase
    .from("rewards")
    .insert({
      titulo: data.titulo,
      descripcion: data.descripcion,
      costo_puntos: data.costoPuntos,
      imagen_url: data.imagenUrl,
      activa: data.activa,
    })
    .select("*")
    .single();

  if (error || !row) throw new Error("No se pudo crear la recompensa.");
  return { item: toRecompensa(row as RewardRow) };
};

export const actualizarRecompensa = async (
  id: number,
  data: RecompensaInput
): Promise<{ item: Recompensa }> => {
  if (!supabase) throw new Error("Las cuentas no están configuradas.");

  const { data: row, error } = await supabase
    .from("rewards")
    .update({
      titulo: data.titulo,
      descripcion: data.descripcion,
      costo_puntos: data.costoPuntos,
      imagen_url: data.imagenUrl,
      activa: data.activa,
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error || !row) throw new Error("No se pudo guardar la recompensa.");
  return { item: toRecompensa(row as RewardRow) };
};

export const eliminarRecompensa = async (id: number): Promise<{ ok: boolean }> => {
  if (!supabase) throw new Error("Las cuentas no están configuradas.");

  const { error } = await supabase.from("rewards").delete().eq("id", id);
  return { ok: !error };
};

export const fetchAdminRetos = async (): Promise<Reto[]> => {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("challenges")
    .select("*")
    .order("created_at", { ascending: true });

  if (error || !data) return [];
  return (data as ChallengeRow[]).map(toReto);
};

export const crearReto = async (data: RetoInput): Promise<{ item: Reto }> => {
  if (!supabase) throw new Error("Las cuentas no están configuradas.");

  const { data: row, error } = await supabase
    .from("challenges")
    .insert({
      titulo: data.titulo,
      descripcion: data.descripcion,
      puntos_recompensa: data.puntosRecompensa,
      tipo: data.tipo,
    })
    .select("*")
    .single();

  if (error || !row) throw new Error("No se pudo crear el reto.");
  return { item: toReto(row as ChallengeRow) };
};

export const actualizarReto = async (id: number, data: RetoInput): Promise<{ item: Reto }> => {
  if (!supabase) throw new Error("Las cuentas no están configuradas.");

  const { data: row, error } = await supabase
    .from("challenges")
    .update({
      titulo: data.titulo,
      descripcion: data.descripcion,
      puntos_recompensa: data.puntosRecompensa,
      tipo: data.tipo,
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error || !row) throw new Error("No se pudo guardar el reto.");
  return { item: toReto(row as ChallengeRow) };
};

export const eliminarReto = async (id: number): Promise<{ ok: boolean }> => {
  if (!supabase) throw new Error("Las cuentas no están configuradas.");

  const { error } = await supabase.from("challenges").delete().eq("id", id);
  return { ok: !error };
};

// ─── Canjes (solo el admin los registra y entrega) ────────────────────────────

/**
 * Registra la entrega de una recompensa a un miembro y descuenta sus puntos.
 * La función SQL comprueba que quien llama sea admin, así que un miembro no
 * puede canjear por su cuenta.
 */
export const registrarCanje = async (
  usuarioId: string,
  recompensaId: number
): Promise<{ ok: boolean }> => {
  if (!supabase) throw new Error("Las cuentas no están configuradas.");

  const { error } = await supabase.rpc("registrar_canje", {
    p_usuario: usuarioId,
    p_recompensa: recompensaId,
  });

  if (error) throw new Error(error.message || "No se pudo registrar el canje.");
  return { ok: true };
};

export const fetchMisCanjes = async (): Promise<Canje[]> => {
  if (!supabase) return [];

  const user = await getCurrentUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("redemptions")
    .select("*")
    .eq("usuario_id", user.id)
    .order("created_at", { ascending: false });

  if (error || !data) return [];
  return (data as RedemptionRow[]).map((row) => toCanje(row, user.username));
};

export const fetchAdminCanjes = async (): Promise<Canje[]> => {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("redemptions")
    .select("*")
    .order("created_at", { ascending: false });

  if (error || !data) return [];

  const profiles = await listProfiles();
  const byId = new Map(profiles.map((p) => [p.id, p.username]));

  return (data as RedemptionRow[]).map((row) => toCanje(row, byId.get(row.usuario_id) ?? null));
};

export const completarCanje = async (id: number): Promise<{ ok: boolean }> => {
  if (!supabase) throw new Error("Las cuentas no están configuradas.");

  const { error } = await supabase.from("redemptions").update({ estado: "entregado" }).eq("id", id);
  return { ok: !error };
};

// ─── Admin: usuarios ──────────────────────────────────────────────────────────

export const fetchAdminUsuarios = async (): Promise<UsuarioAdmin[]> => {
  const profiles = await listProfiles();
  return profiles.map(toUsuarioAdmin);
};

export const actualizarPuntosUsuario = async (
  id: string,
  puntosTotales: number,
  puntosMensuales: number
): Promise<{ item: UsuarioAdmin }> => {
  if (!supabase) throw new Error("Las cuentas no están configuradas.");

  // Los puntos no se editan a mano: la función comprueba que quien llama sea admin.
  const { error } = await supabase.rpc("admin_set_points", {
    p_usuario: id,
    p_totales: puntosTotales,
    p_mensuales: puntosMensuales,
  });
  if (error) throw new Error(error.message || "No se pudieron guardar los puntos.");

  const profile = await getProfile(id);
  if (!profile) throw new Error("Usuario no encontrado");
  return { item: toUsuarioAdmin(profile) };
};

export const actualizarPerfilUsuario = async (
  id: string,
  data: PerfilInput
): Promise<{ item: UsuarioAdmin }> => {
  const result = await updateProfile(id, {
    servidor: data.servidor.trim() || null,
    rango: data.rango.trim() || null,
    partidas: parseInt(data.partidas, 10) || null,
    kda: data.kda.trim() || null,
    winrate: data.winrate.trim() || null,
    victorias: parseInt(data.victorias, 10) || null,
    derrotas: parseInt(data.derrotas, 10) || null,
  });
  if (!result.ok) throw new Error(result.error);

  const profile = await getProfile(id);
  if (!profile) throw new Error("Usuario no encontrado");
  return { item: toUsuarioAdmin(profile) };
};

export const actualizarTagPropio = async (
  tagWildRift: string
): Promise<{ ok: boolean; tagWildRift: string | null }> => {
  const user = await getCurrentUser();
  if (!user) throw new Error("Usuario no autenticado");

  const tag = tagWildRift.trim() || null;
  const result = await updateProfile(user.id, { tagWildRift: tag });
  return { ok: result.ok, tagWildRift: result.ok ? tag : null };
};
