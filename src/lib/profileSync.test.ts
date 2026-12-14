import { describe, expect, it } from "vitest";
import { DEFAULT_PROFILE_LAYOUT } from "./profileLayout";
import { buildProfileSyncPatch, type ServerPersonalization } from "./profileSync";

function server(overrides: Partial<ServerPersonalization> = {}): ServerPersonalization {
  return {
    avatarUrl: null,
    bannerUrl: null,
    bannerGallery: [],
    bio: null,
    titleId: null,
    statusLine: null,
    moodId: null,
    frameId: null,
    avatarShape: null,
    cardTheme: null,
    accentColor: null,
    bannerMotion: null,
    bannerDecor: null,
    profileLayout: null,
    ...overrides,
  };
}

const local = {
  media: {
    avatarUrl: "data:image/webp;base64,AAAA",
    bannerUrl: "https://cdn.test/fondo.jpg",
    bannerGallery: ["https://cdn.test/a.jpg", "https://cdn.test/b.jpg"],
    bio: "  Main ADC  ",
  },
  style: {
    frame: "orbit" as const,
    shape: "hexagon" as const,
    theme: "neon" as const,
    accent: "#38BDF8",
    motion: "intense" as const,
    bannerDecor: "stars|auto|2|2",
  },
  identity: { title: "duelista" as const, status: "Buscando dúo", mood: "duo" as const },
  layout: { order: [...DEFAULT_PROFILE_LAYOUT], hidden: ["rendimiento" as const] },
};

describe("buildProfileSyncPatch", () => {
  it("sube todo lo que existe en el navegador y falta en el servidor", () => {
    const patch = buildProfileSyncPatch(server(), local);

    expect(patch).toMatchObject({
      avatarUrl: "data:image/webp;base64,AAAA",
      bannerUrl: "https://cdn.test/fondo.jpg",
      bannerGallery: ["https://cdn.test/a.jpg", "https://cdn.test/b.jpg"],
      bio: "Main ADC",
      titleId: "duelista",
      statusLine: "Buscando dúo",
      moodId: "duo",
      frameId: "orbit",
      avatarShape: "hexagon",
      cardTheme: "neon",
      accentColor: "#38BDF8",
      bannerMotion: "intense",
      bannerDecor: "stars|auto|2|2",
    });
    expect(patch?.profileLayout).toContain("rendimiento");
  });

  it("no pisa nada que el servidor ya tenga", () => {
    const patch = buildProfileSyncPatch(
      server({
        avatarUrl: "https://cdn.test/servidor.png",
        bannerUrl: "https://cdn.test/servidor-banner.jpg",
        bannerGallery: ["https://cdn.test/galeria.jpg"],
        bio: "Bio del servidor",
        titleId: "leyenda",
        statusLine: "Jugando ranked",
        moodId: "hype",
        frameId: "crown",
        avatarShape: "circle",
        cardTheme: "glass",
        accentColor: "#FBBF24",
        bannerMotion: "soft",
        bannerDecor: "grid|auto|2|2",
        profileLayout: "[]",
      }),
      local
    );

    expect(patch).toBeNull();
  });

  it("no manda un parche cuando aquí tampoco hay diseño", () => {
    const patch = buildProfileSyncPatch(server(), {
      media: { avatarUrl: null, bannerUrl: null, bannerGallery: [], bio: null },
      style: null,
      identity: null,
      layout: null,
    });

    expect(patch).toBeNull();
  });

  it("recorta la galería al máximo permitido", () => {
    const patch = buildProfileSyncPatch(server(), {
      ...local,
      media: { ...local.media, bannerGallery: ["1", "2", "3", "4", "5", "6"] },
    });

    expect(patch?.bannerGallery).toEqual(["1", "2", "3", "4"]);
  });

  it("ignora textos en blanco", () => {
    const patch = buildProfileSyncPatch(server(), {
      ...local,
      media: { ...local.media, bio: "   " },
      identity: { title: null, status: "   ", mood: null },
    });

    expect(patch).not.toHaveProperty("bio");
    expect(patch).not.toHaveProperty("statusLine");
  });

  it("solo rellena los campos vacíos cuando el resto ya está en el servidor", () => {
    const patch = buildProfileSyncPatch(server({ titleId: "miembro" }), local);

    expect(patch).not.toHaveProperty("titleId");
    expect(patch).toHaveProperty("moodId", "duo");
  });
});
