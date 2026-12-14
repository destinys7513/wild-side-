/**
 * Ánimo del perfil: el emoji que acompaña al nombre.
 *
 * Es la parte más ligera de la personalización: un catálogo cerrado de estados
 * de ánimo, sin texto libre, para que la cabecera nunca se descuadre. Se guarda
 * como id corto en `profiles.profile_mood`.
 */

export type ProfileMoodId =
  | "jugando"
  | "duo"
  | "hype"
  | "relax"
  | "musica"
  | "risas"
  | "estudio"
  | "descanso";

export type ProfileMood = {
  id: ProfileMoodId;
  emoji: string;
  label: string;
  /** Etiqueta en inglés; si falta, se usa la española. */
  labelEn?: string;
};

export const PROFILE_MOODS: readonly ProfileMood[] = [
  { id: "jugando", emoji: "🎮", label: "Jugando", labelEn: "Playing" },
  { id: "duo", emoji: "🤝", label: "Buscando dúo", labelEn: "Looking for duo" },
  { id: "hype", emoji: "🔥", label: "On fire" },
  { id: "relax", emoji: "😌", label: "Relax" },
  { id: "musica", emoji: "🎧", label: "Con música", labelEn: "With music" },
  { id: "risas", emoji: "😂", label: "De risas", labelEn: "Laughing" },
  { id: "estudio", emoji: "🧠", label: "Estudiando", labelEn: "Studying" },
  { id: "descanso", emoji: "🌙", label: "Descansando", labelEn: "Resting" },
];

const MOOD_IDS = PROFILE_MOODS.map((mood) => mood.id);

export function isProfileMoodId(value: unknown): value is ProfileMoodId {
  return typeof value === "string" && (MOOD_IDS as readonly string[]).includes(value);
}

/** Id guardado → id válido o `null` (sin ánimo). */
export function resolveProfileMoodId(raw: unknown): ProfileMoodId | null {
  return isProfileMoodId(raw) ? raw : null;
}

export function profileMood(id: ProfileMoodId | null | undefined): ProfileMood | null {
  if (!id) return null;
  return PROFILE_MOODS.find((mood) => mood.id === id) ?? null;
}

/** Nombre del ánimo en el idioma activo. */
export function moodLabel(mood: ProfileMood | null, lang: "es" | "en" = "es"): string {
  if (!mood) return "";
  return lang === "en" ? mood.labelEn ?? mood.label : mood.label;
}
