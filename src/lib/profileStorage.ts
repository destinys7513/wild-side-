import { supabase } from "./supabase";

/**
 * Subida de banners animados (GIF, APNG, vídeo) a Supabase Storage.
 *
 * Las imágenes estáticas siguen reduciéndose en el navegador y guardándose como
 * data URL. Un GIF o un vídeo no pueden pasar por el canvas sin perder la
 * animación, así que se suben tal cual y en `profiles.banner_url` queda solo la
 * URL pública. El bucket lo crea `supabase/hub-extras.sql`.
 */

export const PROFILE_MEDIA_BUCKET = "profile-media";
export const MAX_STORAGE_BYTES = 24 * 1024 * 1024;

export type UploadResult = { ok: true; url: string } | { ok: false; error: string };

const EXTENSIONS: Record<string, string> = {
  "image/gif": "gif",
  "image/png": "png",
  "image/apng": "png",
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/avif": "avif",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
};

function extensionFor(file: File): string {
  const fromType = EXTENSIONS[file.type?.toLowerCase() ?? ""];
  if (fromType) return fromType;
  const fromName = file.name.split(".").pop()?.toLowerCase();
  return fromName && /^[a-z0-9]{2,5}$/.test(fromName) ? fromName : "bin";
}

export function storageConfigured(): boolean {
  return Boolean(supabase);
}

function translateStorageError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("bucket not found")) {
    return "Falta el espacio de archivos: ejecuta supabase/hub-extras.sql para crear el bucket profile-media.";
  }
  if (m.includes("row-level security") || m.includes("unauthorized") || m.includes("permission")) {
    return "El servidor no permite subir ese archivo. Cierra sesión, vuelve a entrar y prueba otra vez.";
  }
  if (m.includes("payload too large") || m.includes("exceeded the maximum")) {
    return "El archivo es demasiado grande para el servidor.";
  }
  return message;
}

/** Sube un blob y devuelve su URL pública. */
async function putBlob(
  userId: string,
  blob: Blob,
  kind: "avatar" | "banner",
  extension: string
): Promise<UploadResult> {
  if (!supabase) {
    return { ok: false, error: "Faltan las claves de Supabase: no se pueden subir archivos." };
  }
  if (!userId) return { ok: false, error: "Vuelve a iniciar sesión para subir archivos." };
  if (blob.size > MAX_STORAGE_BYTES) {
    return { ok: false, error: "El archivo supera los 24 MB." };
  }

  // El sufijo aleatorio evita pisar dos fondos añadidos en el mismo segundo.
  const suffix = Math.random().toString(36).slice(2, 8);
  const path = `${userId}/${kind}-${Date.now()}-${suffix}.${extension}`;
  const { error } = await supabase.storage.from(PROFILE_MEDIA_BUCKET).upload(path, blob, {
    cacheControl: "31536000",
    contentType: blob.type || undefined,
    upsert: true,
  });

  if (error) return { ok: false, error: translateStorageError(error.message) };

  const { data } = supabase.storage.from(PROFILE_MEDIA_BUCKET).getPublicUrl(path);
  if (!data?.publicUrl) return { ok: false, error: "El archivo se subió pero no se pudo enlazar." };

  return { ok: true, url: data.publicUrl };
}

/** Sube el archivo original (sin recomprimir) y devuelve su URL pública. */
export async function uploadProfileMedia(
  userId: string,
  file: File,
  kind: "avatar" | "banner"
): Promise<UploadResult> {
  return putBlob(userId, file, kind, extensionFor(file));
}

/**
 * Sube una imagen ya reducida en el navegador (data URL) y devuelve su URL
 * pública. Los fondos de la galería se guardan así: si se apilaran cuatro data
 * URL en `banner_gallery`, la fila del perfil y la copia local se acercan al
 * límite y un guardado posterior podía quedarse sin sitio y perder la rotación.
 */
export async function uploadProfileImage(userId: string, dataUrl: string): Promise<UploadResult> {
  const match = /^data:([^;,]+);base64,([\s\S]+)$/.exec(dataUrl);
  if (!match) return { ok: false, error: "La imagen no se pudo preparar para subir." };

  const mime = match[1].toLowerCase();
  let buffer: ArrayBuffer;
  try {
    const binary = atob(match[2]);
    buffer = new ArrayBuffer(binary.length);
    const bytes = new Uint8Array(buffer);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  } catch {
    return { ok: false, error: "La imagen no se pudo preparar para subir." };
  }

  return putBlob(userId, new Blob([buffer], { type: mime }), "banner", EXTENSIONS[mime] ?? "webp");
}
