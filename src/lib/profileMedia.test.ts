import { describe, expect, it } from "vitest";
import {
  MAX_BANNER_GALLERY, isAnimatedImage, isVideoFile, isVideoSource, mergeProfileMedia, parseBannerGallery,
} from "./profileMedia";

function fakeFile(bytes: number[], type: string): File {
  const buffer = new Uint8Array(bytes).buffer;
  return {
    type,
    size: bytes.length,
    slice: () => ({ arrayBuffer: async () => buffer }),
  } as unknown as File;
}

function ascii(value: string): number[] {
  return Array.from(value).map((char) => char.charCodeAt(0));
}

describe("archivos animados", () => {
  it("reconoce vídeos por tipo y por URL", () => {
    expect(isVideoFile({ type: "video/mp4" })).toBe(true);
    expect(isVideoFile({ type: "image/gif" })).toBe(false);

    expect(isVideoSource("data:video/webm;base64,AAAA")).toBe(true);
    expect(isVideoSource("https://x.supabase.co/profile-media/u/banner-1.mp4")).toBe(true);
    expect(isVideoSource("https://x.supabase.co/profile-media/u/banner-1.webm?x=1")).toBe(true);
    expect(isVideoSource("https://x.supabase.co/profile-media/u/banner-1.webp")).toBe(false);
    expect(isVideoSource("data:image/gif;base64,AAAA")).toBe(false);
  });

  it("trata todo GIF como animado", async () => {
    expect(await isAnimatedImage(fakeFile(ascii("GIF89a"), "image/gif"))).toBe(true);
  });

  it("limpia y limita la galería guardada", () => {
    expect(parseBannerGallery(null)).toEqual([]);
    expect(parseBannerGallery("no es json")).toEqual([]);
    expect(parseBannerGallery(JSON.stringify(["a", "", "a", "b", "c", "d", "e"]))).toEqual([
      "a", "b", "c", "d",
    ]);
    expect(parseBannerGallery(["x", 5, null])).toEqual(["x"]);
    expect(parseBannerGallery(
      Array.from({ length: MAX_BANNER_GALLERY + 2 }, (_, index) => `f${index}`)
    )).toHaveLength(MAX_BANNER_GALLERY);
  });

  it("no pierde los fondos locales cuando el servidor llega vacío", () => {
    const local = { bannerGallery: ["local-1", "local-2"] };

    // El servidor devuelve [] cuando la columna no existe o el guardado falló:
    // la galería local debe sobrevivir al resto de ajustes.
    expect(mergeProfileMedia({ bannerGallery: [] }, local).bannerGallery).toEqual(["local-1", "local-2"]);
    expect(mergeProfileMedia({}, local).bannerGallery).toEqual(["local-1", "local-2"]);

    // Si el servidor sí tiene fondos, manda él.
    expect(
      mergeProfileMedia({ bannerGallery: ["server-1"] }, local).bannerGallery
    ).toEqual(["server-1"]);

    // Quitarlos a propósito deja la galería vacía.
    expect(mergeProfileMedia({ bannerGallery: [] }, { bannerGallery: [] }).bannerGallery).toEqual([]);
  });

  it("busca los marcadores de animación en PNG y WebP", async () => {
    const png = [0x89, 0x50, 0x4e, 0x47, ...ascii("acTL"), 0, 0, 0];
    const pngStatic = [0x89, 0x50, 0x4e, 0x47, ...ascii("IDAT"), 0, 0, 0];
    const webp = [...ascii("RIFF"), ...ascii("ANIM"), 0, 0, 0];

    expect(await isAnimatedImage(fakeFile(png, "image/png"))).toBe(true);
    expect(await isAnimatedImage(fakeFile(pngStatic, "image/png"))).toBe(false);
    expect(await isAnimatedImage(fakeFile(webp, "image/webp"))).toBe(true);
    expect(await isAnimatedImage(fakeFile(ascii("solo texto"), "image/jpeg"))).toBe(false);
  });
});
