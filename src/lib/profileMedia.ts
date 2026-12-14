/**
 * Foto de perfil y banner.
 *
 * Las imágenes se reducen en el navegador y se guardan como data URL en el
 * perfil (columnas `avatar_url` y `banner_url`). Si la base de datos todavía no
 * tiene esas columnas, se conserva una copia local para que el usuario vea su
 * personalización al momento y la app siga funcionando.
 */

export type ProfileMedia = {
  avatarUrl: string | null;
  bannerUrl: string | null;
  /** Fondos extra que se alternan con el banner principal. */
  bannerGallery: string[];
  bio: string | null;
};

/** Fondos adicionales; con el banner principal se alternan un máximo de 5. */
export const MAX_BANNER_GALLERY = 4;

/** Lista de fondos válida y sin duplicados a partir de lo guardado (texto o array). */
export function parseBannerGallery(raw: unknown): string[] {
  let value = raw;
  if (typeof raw === "string") {
    if (!raw.trim()) return [];
    try {
      value = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(value)) return [];

  const sources: string[] = [];
  for (const item of value) {
    if (typeof item !== "string" || !item.trim()) continue;
    if (sources.includes(item)) continue;
    sources.push(item);
    if (sources.length >= MAX_BANNER_GALLERY) break;
  }
  return sources;
}

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
export const AVATAR_MAX_SIZE = 256;
/**
 * El banner no se recorta al subirlo: se guarda con proporción propia y un
 * presupuesto de píxeles amplio. Así las imágenes verticales conservan detalle
 * y el render decide cómo encajarlas.
 */
export const BANNER_MAX_WIDTH = 1600;
export const BANNER_MAX_HEIGHT = 900;
export const BIO_MAX_LENGTH = 160;

/** Cómo pintar el banner según la forma de la imagen y del marco. */
export type BannerLayout = "fill" | "fit";

/**
 * A partir de 4:3 la imagen se considera horizontal y está pensada para llenar
 * un banner; por debajo (cuadradas y verticales) se muestra completa.
 */
export const BANNER_FILL_MIN_RATIO = 1.3;

/**
 * Decide el encaje por la forma de la imagen, no por el ancho del marco: así el
 * resultado es el mismo en móvil y en escritorio y no cambia al redimensionar.
 * Las horizontales y panorámicas llenan el banner (recorte centrado) y las
 * cuadradas o verticales se ven enteras sobre un fondo difuminado.
 */
export function bannerLayout(imageRatio: number): BannerLayout {
  if (imageRatio <= 0) return "fill";
  return imageRatio >= BANNER_FILL_MIN_RATIO ? "fill" : "fit";
}

/** Etiqueta legible de la forma de la imagen, para avisar al usuario. */
export function describeImageShape(width: number, height: number): string {
  if (width <= 0 || height <= 0) return "imagen";
  const ratio = width / height;
  if (ratio >= 2.6) return "panorámica";
  if (ratio >= BANNER_FILL_MIN_RATIO) return "horizontal";
  if (ratio >= 0.85) return "cuadrada";
  return "vertical";
}

/** Texto de ayuda tras subir un banner, explicando cómo se verá. */
export function bannerHint(width: number, height: number): string {
  const shape = describeImageShape(width, height);
  if (bannerLayout(width / height) === "fill") {
    return `Imagen ${shape}: llena el banner y solo se recorta un poco arriba y abajo.`;
  }
  return `Imagen ${shape}: se muestra completa y centrada sobre un fondo difuminado, sin recortes.`;
}

const STORAGE_PREFIX = "wr-profile-media:v1";

function storage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

/** Solo imágenes y con un tamaño razonable para procesarlas en el navegador. */
export function isSupportedImage(file: { type?: string; size?: number }): boolean {
  if (!file.type || !file.type.startsWith("image/")) return false;
  if (typeof file.size === "number" && file.size > MAX_UPLOAD_BYTES) return false;
  return true;
}

/** Un GIF animado o un vídeo no pasan por el canvas: se suben tal cual. */
export const MAX_ANIMATED_BYTES = 3 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 24 * 1024 * 1024;

export function isVideoFile(file: { type?: string }): boolean {
  return typeof file.type === "string" && file.type.startsWith("video/");
}

/** Un banner es vídeo si viene de Storage o si se guardó como data URL de vídeo. */
export function isVideoSource(src: string): boolean {
  return /^data:video\//i.test(src) || /\.(mp4|webm|ogv|mov)(?:[?#].*)?$/i.test(src);
}

/**
 * Detecta animación leyendo la cabecera del archivo: los GIF siempre pueden
 * animarse, un PNG animado lleva `acTL` y un WebP animado lleva `ANIM`. Así un
 * WebP estático sigue el camino normal (canvas) y uno animado no pierde fotogramas.
 */
export async function isAnimatedImage(file: File): Promise<boolean> {
  const type = (file.type ?? "").toLowerCase();
  if (type === "image/gif") return true;
  if (type !== "image/png" && type !== "image/apng" && type !== "image/webp") return false;
  if (typeof file.slice !== "function") return false;

  try {
    const bytes = new Uint8Array(await file.slice(0, 262_144).arrayBuffer());
    const marker = type === "image/webp" ? "ANIM" : "acTL";
    for (let index = 0; index <= bytes.length - marker.length; index += 1) {
      let match = true;
      for (let offset = 0; offset < marker.length; offset += 1) {
        if (bytes[index + offset] !== marker.charCodeAt(offset)) {
          match = false;
          break;
        }
      }
      if (match) return true;
    }
  } catch {
    return false;
  }
  return false;
}

/**
 * Ajusta las dimensiones conservando la proporción y sin ampliar la imagen.
 * Un avatar recortado siempre sale cuadrado.
 */
export function fitDimensions(
  width: number,
  height: number,
  maxWidth: number,
  maxHeight: number
): { width: number; height: number } {
  if (width <= 0 || height <= 0) return { width: 0, height: 0 };

  const ratio = Math.min(maxWidth / width, maxHeight / height, 1);
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

function mediaKey(userId: string): string {
  return `${STORAGE_PREFIX}:${userId}`;
}

export function readLocalMedia(userId: string): Partial<ProfileMedia> {
  const store = storage();
  if (!store || !userId) return {};
  try {
    const raw = store.getItem(mediaKey(userId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<ProfileMedia>;
    return {
      avatarUrl: typeof parsed.avatarUrl === "string" ? parsed.avatarUrl : null,
      bannerUrl: typeof parsed.bannerUrl === "string" ? parsed.bannerUrl : null,
      bannerGallery: parseBannerGallery(parsed.bannerGallery),
      bio: typeof parsed.bio === "string" ? parsed.bio : null,
    };
  } catch {
    return {};
  }
}

export function writeLocalMedia(userId: string, media: Partial<ProfileMedia>): void {
  const store = storage();
  if (!store || !userId) return;
  try {
    const next = { ...readLocalMedia(userId), ...media };
    store.setItem(mediaKey(userId), JSON.stringify(next));
  } catch {
    /* almacenamiento lleno o bloqueado: se ignora */
  }
}

export function clearLocalMedia(userId: string): void {
  const store = storage();
  if (!store || !userId) return;
  try {
    store.removeItem(mediaKey(userId));
  } catch {
    /* se ignora */
  }
}

/**
 * El servidor manda; la copia local solo rellena lo que el servidor no tiene.
 *
 * Ojo con la galería: `getProfile` devuelve `[]` (no `null`) cuando la columna
 * todavía no existe o quedó vacía por un guardado que falló. Por eso una lista
 * vacía del servidor se trata como «sin datos» y se usa la copia local; si no,
 * el primer cambio de cualquier otro ajuste parecía borrar los fondos.
 */
export function mergeProfileMedia(server: Partial<ProfileMedia>, local: Partial<ProfileMedia>): ProfileMedia {
  const serverGallery = parseBannerGallery(server.bannerGallery);
  const localGallery = parseBannerGallery(local.bannerGallery);
  return {
    avatarUrl: server.avatarUrl ?? local.avatarUrl ?? null,
    bannerUrl: server.bannerUrl ?? local.bannerUrl ?? null,
    bannerGallery: serverGallery.length ? serverGallery : localGallery,
    bio: server.bio ?? local.bio ?? null,
  };
}

type ResizeOptions = {
  maxWidth: number;
  maxHeight: number;
  quality?: number;
};

/** Data URL reducida junto al tamaño final, para poder informar al usuario. */
export type ResizedImage = {
  dataUrl: string;
  width: number;
  height: number;
};

/**
 * Convierte un archivo en data URL reducida. Usa WebP cuando el navegador
 * puede codificarlo y cae a JPEG si no.
 */
export function imageToDataUrl(file: Blob, options: ResizeOptions): Promise<ResizedImage> {
  return new Promise((resolve, reject) => {
    if (typeof document === "undefined" || typeof Image === "undefined") {
      reject(new Error("No se pueden procesar imágenes en este navegador."));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      try {
        const target = fitDimensions(image.width, image.height, options.maxWidth, options.maxHeight);
        if (target.width === 0 || target.height === 0) {
          throw new Error("La imagen está vacía.");
        }

        const canvas = document.createElement("canvas");
        canvas.width = target.width;
        canvas.height = target.height;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("No se pudo preparar la imagen.");

        context.drawImage(image, 0, 0, target.width, target.height);

        const quality = options.quality ?? 0.82;
        const webp = canvas.toDataURL("image/webp", quality);
        const dataUrl = webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", quality);
        resolve({ dataUrl, width: target.width, height: target.height });
      } catch (error) {
        reject(error instanceof Error ? error : new Error("No se pudo procesar la imagen."));
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Ese archivo no parece una imagen válida."));
    };

    image.src = objectUrl;
  });
}

/** Tamaño aproximado en kB de un data URL, para avisar antes de guardar. */
export function dataUrlKilobytes(dataUrl: string): number {
  const base64 = dataUrl.split(",")[1] ?? "";
  return Math.round((base64.length * 3) / 4 / 1024);
}
