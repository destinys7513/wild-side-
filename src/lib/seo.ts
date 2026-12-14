const DEFAULT_OG_IMAGE = "/img/hero-rift.jpg";

/** Imagen social por sección: cada ruta comparte una portada acorde. */
const IMAGE_BY_PATH: Array<[RegExp, string]> = [
  [/^\/puntos/, "/img/og-puntos.jpg"],
  [/^\/perfil/, "/img/og-puntos.jpg"],
  [/^\/meta/, "/img/og-meta.jpg"],
];

function imageForLocation(): string {
  if (typeof window === "undefined") return DEFAULT_OG_IMAGE;
  const path = window.location.pathname;
  return IMAGE_BY_PATH.find(([pattern]) => pattern.test(path))?.[1] ?? DEFAULT_OG_IMAGE;
}

function absoluteUrl(path: string) {
  if (/^https?:\/\//i.test(path)) return path;
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}${path.startsWith("/") ? "" : "/"}${path}`;
}

function setMeta(attribute: "name" | "property", key: string, content: string) {
  let tag = document.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute(attribute, key);
    document.head.appendChild(tag);
  }
  tag.content = content;
}

type PageMetaOptions = {
  /** Imagen social de la página; por defecto usa el key art del hub. */
  image?: string;
};

/** Título, descripción e imagen social de la página actual. */
export function setPageMeta(title: string, description: string, options: PageMetaOptions = {}) {
  document.title = title;

  setMeta("name", "description", description);
  setMeta("property", "og:title", title);
  setMeta("property", "og:description", description);
  setMeta("property", "og:type", "website");
  setMeta("name", "twitter:card", "summary_large_image");
  setMeta("name", "twitter:title", title);
  setMeta("name", "twitter:description", description);

  const image = absoluteUrl(options.image ?? imageForLocation());
  setMeta("property", "og:image", image);
  setMeta("name", "twitter:image", image);
}
