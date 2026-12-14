import { z } from "zod";
import { supabase } from "./supabase";
import { parseBannerGallery } from "./profileMedia";
import { normalizeStatus, resolveProfileTitleId, type ProfileTitleId } from "./profileTitles";
import { resolveProfileMoodId, type ProfileMoodId } from "./profileMood";
import type { BannerMotion, ProfileFrameId, ProfileShape, ProfileTheme } from "./profileStyle";

// ─── Tipos ────────────────────────────────────────────────────────────────────

export interface UserStats {
  kda: string;
  winrate: string;
  games: string;
  mastery: string;
  rank: string;
  wins: string;
  losses: string;
}

export interface Profile {
  id: string;
  username: string;
  role: "admin" | "member";
  stats: UserStats;
  tagWildRift: string | null;
  servidor: string | null;
  rango: string | null;
  partidas: number | null;
  kda: string | null;
  winrate: string | null;
  victorias: number | null;
  derrotas: number | null;
  avatarUrl: string | null;
  bannerUrl: string | null;
  /** Fondos extra que rotan junto al banner. */
  bannerGallery: string[];
  bio: string | null;
  /** Contacto de Discord: enlace al perfil o nombre de usuario. */
  discord: string | null;
  /** Título elegido de la colección; `null` es sin título. */
  titleId: ProfileTitleId | null;
  /** Línea de estado corta, bajo el nombre. */
  statusLine: string | null;
  /** Emoji de ánimo junto al nombre. */
  moodId: ProfileMoodId | null;
  frameId: ProfileFrameId | null;
  avatarShape: ProfileShape | null;
  cardTheme: ProfileTheme | null;
  accentColor: string | null;
  bannerMotion: BannerMotion | null;
  /** Decoración del banner en texto corto (`forma|color|velocidad|cantidad`). */
  bannerDecor: string | null;
  /** JSON con el orden elegido de las secciones del perfil. */
  profileLayout: string | null;
  puntosTotales: number;
  puntosMensuales: number;
  createdAt: string;
}

export type UserProfile = Profile & { isAdmin: boolean };

export interface SessionUser {
  id: string;
  email: string;
  username: string;
  isAdmin: boolean;
}

export interface SupportRequest {
  id: number;
  username: string;
  email: string;
  message: string;
  status: "open" | "resolved";
  createdAt: string;
}

export type AuthResult =
  | { ok: true; message?: string; needsConfirmation?: boolean }
  | { ok: false; error: string };

// ─── Validación ───────────────────────────────────────────────────────────────

export const USERNAME_PATTERN = /^[A-Za-z0-9_.-]{3,20}$/;

export const RegisterSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3, "El nombre de usuario debe tener al menos 3 caracteres.")
      .max(20, "El nombre de usuario no puede pasar de 20 caracteres.")
      .regex(USERNAME_PATTERN, "Usa solo letras, números, punto, guion o guion bajo."),
    email: z.string().trim().email("Introduce un email válido."),
    password: z
      .string()
      .min(8, "La contraseña debe tener al menos 8 caracteres.")
      .max(72, "La contraseña no puede pasar de 72 caracteres."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Las contraseñas no coinciden.",
    path: ["confirmPassword"],
  });

export const LoginSchema = z.object({
  email: z.string().trim().email("Introduce un email válido."),
  password: z.string().min(1, "Escribe tu contraseña."),
});

export const SupportRequestSchema = z.object({
  username: z.string().trim().min(2, "Indica tu nombre de usuario."),
  email: z.string().trim().email("Introduce el email de tu cuenta."),
  message: z
    .string()
    .trim()
    .min(15, "Cuéntanos un poco más (mínimo 15 caracteres).")
    .max(1000, "Máximo 1000 caracteres."),
});

export const NOT_CONFIGURED =
  "Las cuentas todavía no están configuradas: faltan VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en .env.local.";

// ─── Helpers ──────────────────────────────────────────────────────────────────

interface ProfileRow {
  id: string;
  username: string;
  role: string | null;
  stats: Partial<UserStats> | null;
  tag_wild_rift: string | null;
  servidor: string | null;
  rango: string | null;
  partidas: number | null;
  kda: string | null;
  winrate: string | null;
  victorias: number | null;
  derrotas: number | null;
  avatar_url: string | null;
  banner_url: string | null;
  banner_gallery: string | null;
  bio: string | null;
  discord: string | null;
  profile_title: string | null;
  status_line: string | null;
  profile_mood: string | null;
  frame_id: string | null;
  avatar_shape: string | null;
  card_theme: string | null;
  accent_color: string | null;
  banner_motion: string | null;
  banner_decor: string | null;
  profile_layout: string | null;
  puntos_totales: number | null;
  puntos_mensuales: number | null;
  created_at: string;
}

export function getDefaultStats(): UserStats {
  return {
    kda: "0 / 0 / 0",
    winrate: "0",
    games: "0",
    mastery: "0",
    rank: "Sin clasificar",
    wins: "0",
    losses: "0",
  };
}

function mapProfile(row: ProfileRow): Profile {
  const defaults = getDefaultStats();
  const stats = { ...defaults, ...(row.stats ?? {}) };
  return {
    id: row.id,
    username: row.username,
    role: row.role === "admin" ? "admin" : "member",
    stats,
    tagWildRift: row.tag_wild_rift,
    servidor: row.servidor,
    rango: row.rango,
    partidas: row.partidas,
    kda: row.kda,
    winrate: row.winrate,
    victorias: row.victorias,
    derrotas: row.derrotas,
    avatarUrl: row.avatar_url ?? null,
    bannerUrl: row.banner_url ?? null,
    bannerGallery: parseBannerGallery(row.banner_gallery),
    bio: row.bio ?? null,
    discord: row.discord ?? null,
    titleId: resolveProfileTitleId(row.profile_title),
    statusLine: normalizeStatus(row.status_line) || null,
    moodId: resolveProfileMoodId(row.profile_mood),
    frameId: (row.frame_id as ProfileFrameId | null) ?? null,
    avatarShape: (row.avatar_shape as ProfileShape | null) ?? null,
    cardTheme: (row.card_theme as ProfileTheme | null) ?? null,
    accentColor: row.accent_color ?? null,
    bannerMotion: (row.banner_motion as BannerMotion | null) ?? null,
    bannerDecor: row.banner_decor ?? null,
    profileLayout: row.profile_layout ?? null,
    puntosTotales: row.puntos_totales ?? 0,
    puntosMensuales: row.puntos_mensuales ?? 0,
    createdAt: row.created_at,
  };
}

/** Traduce los errores de Supabase a mensajes entendibles en español. */
function translateError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "Email o contraseña incorrectos.";
  if (m.includes("email not confirmed"))
    return "Aún no has confirmado tu email. Revisa tu correo (y la carpeta de spam).";
  if (m.includes("user already registered"))
    return "Ese email ya tiene una cuenta. Inicia sesión o recupera tu contraseña.";
  if (m.includes("password should be at least") || m.includes("weak password"))
    return "La contraseña es demasiado débil. Usa al menos 8 caracteres.";
  if (m.includes("duplicate key") || m.includes("unique constraint"))
    return "Ese nombre de usuario ya está en uso. Prueba con otro.";
  if (m.includes("rate limit") || m.includes("too many requests") || m.includes("over_email_send_rate_limit"))
    return "Demasiados intentos seguidos. Espera un minuto y vuelve a probar.";
  if (m.includes("failed to fetch") || m.includes("network"))
    return "No se pudo conectar con el servidor de cuentas. Revisa tu conexión.";
  if (m.includes("jwt") || m.includes("session")) return "Tu sesión ha caducado. Vuelve a iniciar sesión.";
  return message;
}

// ─── Cuenta ───────────────────────────────────────────────────────────────────

export async function signUp(input: {
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
}): Promise<AuthResult> {
  if (!supabase) return { ok: false, error: NOT_CONFIGURED };

  const parsed = RegisterSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Revisa los datos del formulario." };
  }

  const { username, email, password } = parsed.data;

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { username },
      emailRedirectTo: window.location.origin + "/login",
    },
  });

  if (error) return { ok: false, error: translateError(error.message) };

  // Supabase devuelve un usuario "fantasma" sin identidades cuando el email ya existe.
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    return { ok: false, error: "Ese email ya tiene una cuenta. Inicia sesión o recupera tu contraseña." };
  }

  if (!data.session) {
    return {
      ok: true,
      needsConfirmation: true,
      message: "Cuenta creada. Te enviamos un correo para confirmarla antes de entrar.",
    };
  }

  return { ok: true, message: "Cuenta creada correctamente." };
}

export async function signIn(email: string, password: string): Promise<AuthResult> {
  if (!supabase) return { ok: false, error: NOT_CONFIGURED };

  const parsed = LoginSchema.safeParse({ email, password });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Revisa tus datos." };
  }

  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) return { ok: false, error: translateError(error.message) };
  return { ok: true };
}

/** Cierra la sesión. Con `global` la invalida en todos los dispositivos. */
export async function signOut(global = false): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut({ scope: global ? "global" : "local" });
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  if (!supabase) return null;

  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return null;

  const profile = await getProfile(user.id);
  const metadataName = typeof user.user_metadata?.username === "string" ? user.user_metadata.username : null;

  return {
    id: user.id,
    email: user.email ?? "",
    username: profile?.username ?? metadataName ?? user.email?.split("@")[0] ?? "Jugador",
    isAdmin: profile?.role === "admin",
  };
}

/** Suscripción a cambios de sesión (login, logout, refresco de token). */
export function onAuthChange(callback: (user: SessionUser | null) => void): () => void {
  if (!supabase) return () => {};

  const { data } = supabase.auth.onAuthStateChange(() => {
    // Diferido: llamar a Supabase dentro del callback puede bloquear el cliente.
    setTimeout(() => {
      void getCurrentUser().then(callback);
    }, 0);
  });

  return () => data.subscription.unsubscribe();
}

// ─── Recuperación de contraseña ───────────────────────────────────────────────

export async function requestPasswordReset(email: string): Promise<AuthResult> {
  if (!supabase) return { ok: false, error: NOT_CONFIGURED };

  const parsed = z.string().trim().email("Introduce un email válido.").safeParse(email);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Email inválido." };

  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: window.location.origin + "/reset-password",
  });

  if (error) return { ok: false, error: translateError(error.message) };

  return {
    ok: true,
    message: "Si ese email tiene cuenta, te llegará un enlace para elegir una contraseña nueva.",
  };
}

export async function updatePassword(newPassword: string): Promise<AuthResult> {
  if (!supabase) return { ok: false, error: NOT_CONFIGURED };

  const parsed = z
    .string()
    .min(8, "La contraseña debe tener al menos 8 caracteres.")
    .max(72)
    .safeParse(newPassword);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Contraseña inválida." };

  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error) return { ok: false, error: translateError(error.message) };

  return { ok: true, message: "Contraseña actualizada. Ya puedes iniciar sesión con ella." };
}

export async function updateEmail(newEmail: string): Promise<AuthResult> {
  if (!supabase) return { ok: false, error: NOT_CONFIGURED };

  const { error } = await supabase.auth.updateUser({ email: newEmail.trim() });
  if (error) return { ok: false, error: translateError(error.message) };

  return { ok: true, message: "Te enviamos un correo para confirmar el cambio de email." };
}

// ─── Perfiles ─────────────────────────────────────────────────────────────────

export async function getProfile(id: string): Promise<Profile | null> {
  if (!supabase) return null;

  const { data, error } = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
  if (error || !data) return null;
  return mapProfile(data as ProfileRow);
}

export async function updateProfile(
  id: string,
  patch: Partial<{
    tagWildRift: string | null;
    servidor: string | null;
    rango: string | null;
    partidas: number | null;
    kda: string | null;
    winrate: string | null;
    victorias: number | null;
    derrotas: number | null;
    avatarUrl: string | null;
    bannerUrl: string | null;
    bannerGallery: string[] | null;
    bio: string | null;
    discord: string | null;
    titleId: ProfileTitleId | null;
    statusLine: string | null;
    moodId: ProfileMoodId | null;
    frameId: ProfileFrameId | null;
    avatarShape: ProfileShape | null;
    cardTheme: ProfileTheme | null;
    accentColor: string | null;
    bannerMotion: BannerMotion | null;
    bannerDecor: string | null;
    profileLayout: string | null;
  }>
): Promise<AuthResult> {
  if (!supabase) return { ok: false, error: NOT_CONFIGURED };

  const row: Record<string, unknown> = {};
  if ("tagWildRift" in patch) row.tag_wild_rift = patch.tagWildRift;
  if ("servidor" in patch) row.servidor = patch.servidor;
  if ("rango" in patch) row.rango = patch.rango;
  if ("partidas" in patch) row.partidas = patch.partidas;
  if ("kda" in patch) row.kda = patch.kda;
  if ("winrate" in patch) row.winrate = patch.winrate;
  if ("victorias" in patch) row.victorias = patch.victorias;
  if ("derrotas" in patch) row.derrotas = patch.derrotas;
  if ("avatarUrl" in patch) row.avatar_url = patch.avatarUrl;
  if ("bannerUrl" in patch) row.banner_url = patch.bannerUrl;
  if ("bannerGallery" in patch)
    row.banner_gallery = patch.bannerGallery?.length ? JSON.stringify(patch.bannerGallery) : null;
  if ("bio" in patch) row.bio = patch.bio;
  if ("discord" in patch) row.discord = patch.discord;
  if ("titleId" in patch) row.profile_title = patch.titleId;
  if ("statusLine" in patch) row.status_line = normalizeStatus(patch.statusLine) || null;
  if ("moodId" in patch) row.profile_mood = patch.moodId;
  if ("frameId" in patch) row.frame_id = patch.frameId;
  if ("avatarShape" in patch) row.avatar_shape = patch.avatarShape;
  if ("cardTheme" in patch) row.card_theme = patch.cardTheme;
  if ("accentColor" in patch) row.accent_color = patch.accentColor;
  if ("bannerMotion" in patch) row.banner_motion = patch.bannerMotion;
  if ("bannerDecor" in patch) row.banner_decor = patch.bannerDecor;
  if ("profileLayout" in patch) row.profile_layout = patch.profileLayout;

  const { error } = await supabase.from("profiles").update(row).eq("id", id);
  if (error) return { ok: false, error: translateError(error.message) };

  return { ok: true, message: "Perfil actualizado." };
}

/** Perfil público por nombre de usuario (requiere sesión iniciada). */
export async function getProfileByUsername(username: string): Promise<Profile | null> {
  if (!supabase || !username.trim()) return null;

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .ilike("username", username.trim())
    .maybeSingle();

  if (error || !data) return null;
  return mapProfile(data as ProfileRow);
}

export async function listProfiles(): Promise<UserProfile[]> {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: true });
  if (error || !data) return [];

  return (data as ProfileRow[]).map((row) => {
    const profile = mapProfile(row);
    return { ...profile, isAdmin: profile.role === "admin" };
  });
}

export async function updateProfileStats(id: string, stats: UserStats): Promise<AuthResult> {
  if (!supabase) return { ok: false, error: NOT_CONFIGURED };

  const { error } = await supabase.from("profiles").update({ stats }).eq("id", id);
  if (error) return { ok: false, error: translateError(error.message) };

  return { ok: true, message: "Estadísticas guardadas." };
}

export async function updateProfileRole(id: string, role: "admin" | "member"): Promise<AuthResult> {
  if (!supabase) return { ok: false, error: NOT_CONFIGURED };

  const { error } = await supabase.from("profiles").update({ role }).eq("id", id);
  if (error) return { ok: false, error: translateError(error.message) };

  return { ok: true, message: "Rol actualizado." };
}

// ─── Soporte (recuperación asistida) ──────────────────────────────────────────

export async function createSupportRequest(input: {
  username: string;
  email: string;
  message: string;
}): Promise<AuthResult> {
  if (!supabase) return { ok: false, error: NOT_CONFIGURED };

  const parsed = SupportRequestSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Revisa los datos del formulario." };
  }

  const { error } = await supabase.from("support_requests").insert({
    username: parsed.data.username,
    email: parsed.data.email,
    message: parsed.data.message,
  });

  if (error) return { ok: false, error: translateError(error.message) };

  return {
    ok: true,
    message: "Solicitud enviada. Te contactaremos con instrucciones para recuperar tu cuenta.",
  };
}

export async function getSupportRequests(): Promise<SupportRequest[]> {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("support_requests")
    .select("*")
    .order("created_at", { ascending: false });

  if (error || !data) return [];

  return (
    data as Array<{
      id: number;
      username: string;
      email: string;
      message: string;
      status: string;
      created_at: string;
    }>
  ).map((row) => ({
    id: row.id,
    username: row.username,
    email: row.email,
    message: row.message,
    status: row.status === "resolved" ? "resolved" : "open",
    createdAt: row.created_at,
  }));
}

export async function resolveSupportRequest(id: number): Promise<AuthResult> {
  if (!supabase) return { ok: false, error: NOT_CONFIGURED };

  const { error } = await supabase
    .from("support_requests")
    .update({ status: "resolved", resolved_at: new Date().toISOString() })
    .eq("id", id);

  if (error) return { ok: false, error: translateError(error.message) };

  return { ok: true, message: "Solicitud marcada como resuelta." };
}

// ─── Contribuciones de la comunidad ───────────────────────────────────────────

export interface Contribution {
  id: string;
  title: string;
  description: string;
  date: string;
  author: string;
  type: string;
  approved: boolean;
}

interface ContributionRow {
  id: string;
  title: string;
  description: string;
  date: string;
  author: string;
  type: string;
  approved: boolean;
}

/** Solo llegan las aprobadas (o todas si quien consulta es admin). */
export async function getContributions(): Promise<Contribution[]> {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("contributions")
    .select("id, title, description, date, author, type, approved")
    .order("created_at", { ascending: false });

  if (error || !data) return [];

  return (data as ContributionRow[]).map((row) => ({ ...row, date: (row.date ?? "").slice(0, 10) }));
}

export async function saveContribution(
  c: Omit<Contribution, "id" | "approved">
): Promise<AuthResult> {
  if (!supabase) return { ok: false, error: NOT_CONFIGURED };

  const { error } = await supabase.from("contributions").insert({
    title: c.title,
    description: c.description,
    date: c.date,
    author: c.author,
    type: c.type,
  });

  if (error) return { ok: false, error: translateError(error.message) };

  return { ok: true, message: "Contribución enviada. Se publica cuando el admin la apruebe." };
}

export async function approveContribution(id: string): Promise<AuthResult> {
  if (!supabase) return { ok: false, error: NOT_CONFIGURED };

  const { error } = await supabase.from("contributions").update({ approved: true }).eq("id", id);
  if (error) return { ok: false, error: translateError(error.message) };

  return { ok: true, message: "Contribución aprobada." };
}

export async function deleteContribution(id: string): Promise<AuthResult> {
  if (!supabase) return { ok: false, error: NOT_CONFIGURED };

  const { error } = await supabase.from("contributions").delete().eq("id", id);
  if (error) return { ok: false, error: translateError(error.message) };

  return { ok: true, message: "Contribución eliminada." };
}
