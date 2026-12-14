#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// Wild Side — sincronización automática con la web oficial de Wild Rift
//
//   node scripts/sync-wildrift.mjs                 # actualiza todo
//   node scripts/sync-wildrift.mjs --dry-run       # muestra el plan sin escribir
//   node scripts/sync-wildrift.mjs --only=patches  # solo una sección
//   node scripts/sync-wildrift.mjs --force         # ignora la huella de la última lectura
//   node scripts/sync-wildrift.mjs --reset         # borra la sección antes de escribir
//
// Fuentes:
//   · https://wildrift.leagueoflegends.com/en-us/news/game-updates/  → parches y eventos
//   · https://wildrift.leagueoflegends.com/en-us/champions/          → campeones
//   · https://liquipedia.net/wildrift/Portal:Items                   → objetos
//     (Riot no publica una API de objetos de Wild Rift: se leen nombre, coste
//     y estadísticas de la wiki, y de ahí se estiman el rol y el tier)
//   · https://liquipedia.net/wildrift/Portal:Runes                   → runas
//     (sendas, ranuras, descripciones e iconos del árbol actual)
//
// Todo se guarda en español: se usan los nombres oficiales de Riot que publica
// CommunityDragon y, cuando el objeto o la runa es exclusivo de Wild Rift, una
// traducción automática que se guarda junto al nombre inglés.
//
// Credenciales (Supabase → Project Settings → API):
//   · SUPABASE_SERVICE_KEY (service_role) para escribir contenido, huellas y
//     el latido de cada pasada.
//   · VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY (o SUPABASE_URL +
//     SUPABASE_ANON_KEY) para leer. Con --dry-run solo hace falta leer.
//
//   SUPABASE_SERVICE_KEY=... node scripts/sync-wildrift.mjs
//
// Cada pasada guarda una fila en `sync_runs` (tabla de supabase/sync-runs.sql)
// y, si la fuente no cambió, no traduce ni escribe nada.
//
// Es idempotente: se puede programar (cron / GitHub Actions) sin miedo a
// duplicar filas. Los parches se emparejan por versión, los eventos por su
// URL de origen y los campeones por nombre; nunca se tocan las recompensas,
// los retos, los canjes ni las contribuciones.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PROJECT_REF = process.env.SUPABASE_PROJECT_REF ?? "msogpfwzgitkvbppcdcj";

const NEWS_URL = "https://wildrift.leagueoflegends.com/en-us/news/game-updates/";
const CHAMPS_URL = "https://wildrift.leagueoflegends.com/en-us/champions/";
const CHAMP_URL = (slug) => `https://wildrift.leagueoflegends.com/en-us/champions/${slug}/`;

const EVENT_WINDOW_DAYS = 180;
const GRADIENTS = [
  "gradient-purple",
  "gradient-blue",
  "gradient-gold",
  "gradient-red",
  "gradient-orange",
  "gradient-teal",
  "gradient-yellow",
  "gradient-green",
];

const EVENT_STYLE = {
  Parche: "#5B21B6",
  Torneo: "#EAB308",
  Evento: "#22C55E",
  Temporada: "#F97316",
  Rotación: "#3B82F6",
  Preview: "#6B7280",
};

// Clase del campeón (fighter, mage, marksman, assassin, support, tank) → carril.
const CLASS_TO_ROLE = {
  marksman: "Cazador",
  support: "Support",
  mage: "Mid",
  assassin: "Jungla",
  fighter: "Baron",
  tank: "Baron",
};

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const value = (name, fallback) => {
  const arg = args.find((a) => a.startsWith(`${name}=`));
  return arg ? arg.slice(name.length + 1) : fallback;
};

const DRY_RUN = flag("--dry-run");
const RESET = flag("--reset");
const FORCE = flag("--force");
const TRANSLATE = !flag("--no-translate");
const ONLY = new Set(
  value("--only", "patches,events,champions,items,runes")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
);

// ── entorno ──────────────────────────────────────────────────────────────────
function loadEnv() {
  const file = path.join(root, ".env.local");
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    const [, key, raw] = match;
    if (process.env[key]) continue;
    process.env[key] = raw.replace(/^["']|["']$/g, "");
  }
}

// ── utilidades ───────────────────────────────────────────────────────────────
const normalise = (v) => String(v ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
const slugOf = (url) => String(url ?? "").replace(/\/+$/, "").split("/").pop() ?? "";

function stripHtml(html) {
  return String(html ?? "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function truncate(text, max) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${space > max * 0.6 ? cut.slice(0, space) : cut}…`;
}

function titleCase(raw) {
  const keep = new Set(["IV", "II", "III", "VI"]);
  return String(raw)
    .toLowerCase()
    .split(/([ \-])/)
    .map((word) => {
      if (!word.trim()) return word;
      if (keep.has(word.toUpperCase())) return word.toUpperCase();
      if (word.includes("'")) {
        return word
          .split("'")
          .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : part))
          .join("'");
      }
      return word[0].toUpperCase() + word.slice(1);
    })
    .join("");
}

function initials(name) {
  const clean = String(name).replace(/[^A-Za-z ]/g, " ").trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[1][0] : clean.slice(0, 2);
  return letters.toUpperCase().padEnd(2, "X").slice(0, 2);
}

const hashOf = (value) => createHash("sha1").update(String(value ?? "")).digest("hex");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const translationCache = new Map();
// Las versiones (7.3g) no deben "traducirse" a "7,3 g": se protegen y se restauran.
const VERSION_TOKEN = /\b\d+(?:\.\d+)+\w*\b/g;

/** Traduce EN→ES con el endpoint público de Google y MyMemory como respaldo. */
async function translateText(text) {
  const clean = String(text ?? "").trim();
  if (!clean) return "";
  if (translationCache.has(clean)) return translationCache.get(clean);

  const tokens = [];
  const guarded = clean.replace(VERSION_TOKEN, (match) => {
    tokens.push(match);
    return `@@${tokens.length - 1}@@`;
  });

  let out = "";
  for (let attempt = 0; attempt < 2 && !out; attempt++) {
    try {
      const url = `https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=en&tl=es&q=${encodeURIComponent(guarded)}`;
      const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
      if (!res.ok) continue;
      const data = await res.json();
      if (Array.isArray(data)) {
        out = (Array.isArray(data[0]) ? data[0] : data)
          .filter((part) => typeof part === "string")
          .join(" ")
          .trim();
      }
    } catch {
      // se reintenta o se cae al respaldo
    }
  }

  if (!out) {
    try {
      const res = await fetch(
        `https://api.mymemory.translated.net/get?q=${encodeURIComponent(guarded.slice(0, 480))}&langpair=en|es`
      );
      const data = await res.json();
      const translated = data?.responseData?.translatedText;
      if (typeof translated === "string" && translated && !/MYMEMORY WARNING/i.test(translated)) {
        out = translated.trim();
      }
    } catch {
      // sin traducción: se conserva el inglés
    }
  }

  const restored = (out || clean).replace(/@@\s*(\d+)\s*@@/g, (_, index) => tokens[Number(index)] ?? "");
  const result = restored.trim();
  translationCache.set(clean, result);
  return result;
}

/** Devuelve el texto ya traducido, reutilizando el guardado si el inglés no cambió. */
async function localize(existingData, english, field, hashKey) {
  if (!TRANSLATE) return { text: english, hash: "" };
  const hash = hashOf(english);
  if (existingData?.[hashKey] === hash && existingData?.[field]) {
    return { text: existingData[field], hash };
  }
  const translated = await translateText(english);
  const ok = translated && translated !== english;
  return { text: translated || english, hash: ok ? hash : "" };
}

function sameAs(existing, next, keys) {
  return keys.every((key) => String(existing?.[key] ?? "") === String(next[key] ?? ""));
}

function gradientFor(seed) {
  let hash = 0;
  for (const char of String(seed)) hash = (hash * 31 + char.charCodeAt(0)) % 100000;
  return GRADIENTS[hash % GRADIENTS.length];
}

/** Descarga con tres intentos: la web de Riot y la wiki fallan a ratos. */
async function fetchText(url, attempts = 3) {
  let lastError = null;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
          "Accept-Language": "en-US,en;q=0.9",
        },
      });
      if (res.ok) return res.text();
      lastError = new Error(`${url} respondió ${res.status}`);
      // Solo se reintenta lo que puede ser pasajero (429 o 5xx).
      if (res.status !== 429 && res.status < 500) throw lastError;
    } catch (error) {
      // Un error de red se reintenta; un 4xx ya es definitivo.
      if (error === lastError) throw error;
      lastError = error;
    }
    if (attempt < attempts) await sleep(1500 * attempt);
  }
  throw lastError ?? new Error(`No se pudo leer ${url}`);
}

async function fetchPageData(url) {
  const html = await fetchText(url);
  const match = html.match(
    /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/
  );
  if (!match) throw new Error(`No se encontró __NEXT_DATA__ en ${url}`);
  return JSON.parse(match[1]).props?.pageProps ?? {};
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      out[index] = await fn(items[index], index);
    }
  });
  await Promise.all(workers);
  return out;
}

// ── fuentes ──────────────────────────────────────────────────────────────────
async function fetchNews() {
  const pageProps = await fetchPageData(NEWS_URL);
  const blades = pageProps.page?.blades ?? [];
  const grid = blades.find((blade) => Array.isArray(blade.items));
  return (grid?.items ?? []).filter((item) => item?.title && item?.publishedAt);
}

function toPatch(item) {
  const version = item.title.match(/(\d+(?:\.\d+)*[a-z]?)\s*$/i)?.[1];
  if (!version) return null;
  const summary = stripHtml(item.description?.body) || `Notas del parche ${version}.`;
  return {
    id: 0,
    title: `Parche ${version}`,
    version,
    summaryEn: truncate(summary, 240),
    date: item.publishedAt.slice(0, 10),
    type: "Parche",
    image: gradientFor(version),
    image_url: item.media?.url ?? "",
    sourceId: slugOf(item.action?.payload?.url) || version,
  };
}

function eventTypeOf(item) {
  const tags = (item.tags ?? []).map((tag) => tag.machineName);
  const title = item.title.toLowerCase();
  if (tags.includes("patch_notes")) return "Parche";
  if (tags.includes("patch_preview")) return "Preview";
  if (/tournament|esports|championship|rift legends|qualifier|worlds/.test(title)) return "Torneo";
  if (/season|ranked|split|rank reset/.test(title)) return "Temporada";
  return "Evento";
}

function toEvent(item) {
  const type = eventTypeOf(item);
  const description = stripHtml(item.description?.body);
  // "Wild Rift Patch Notes 7.3g" ya tiene un título canónico en español.
  const version = item.title.match(/patch notes\s+(\d+(?:\.\d+)*[a-z]?)/i)?.[1];
  return {
    id: 0,
    titleEn: item.title.trim(),
    titleOverride: type === "Parche" && version ? `Parche ${version}` : null,
    date: item.publishedAt.slice(0, 10),
    type,
    color: EVENT_STYLE[type] ?? EVENT_STYLE.Evento,
    descriptionEn: truncate(description, 200) || item.title.trim(),
    sourceId: slugOf(item.action?.payload?.url) || item.analytics?.contentId || item.title,
  };
}

async function fetchRoster() {
  const pageProps = await fetchPageData(CHAMPS_URL);
  const blades = pageProps.page?.blades ?? [];
  const grid = blades.find((blade) => Array.isArray(blade.items));
  return (grid?.items ?? [])
    .filter((item) => item?.title && item?.action?.payload?.url)
    .map((item) => ({
      title: item.title,
      slug: slugOf(item.action.payload.url),
      imageUrl: item.media?.url ?? "",
    }));
}

async function championClass(slug) {
  try {
    const pageProps = await fetchPageData(CHAMP_URL(slug));
    const masthead = (pageProps.page?.blades ?? []).find((blade) => blade?.role);
    const classes = (masthead?.role?.roles ?? []).map((role) => role.id);
    for (const cls of classes) if (CLASS_TO_ROLE[cls]) return CLASS_TO_ROLE[cls];
  } catch {
    // sin conexión con la ficha: se queda el rol por defecto
  }
  return "Mid";
}

// ── objetos (Liquipedia) ─────────────────────────────────────────────────────
// Riot no expone los objetos de Wild Rift en ninguna API pública, así que se
// leen de la wiki: la ficha de cada objeto trae coste y estadísticas reales.
const LIQUIPEDIA_API = "https://liquipedia.net/wildrift/api.php";
const LIQUIPEDIA_UA =
  "WildSideHubSync/1.0 (sincronizacion del hub de Wild Rift) " +
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

// Los iconos se descargan al proyecto: Liquipedia responde 403 si la petición
// lleva cabecera Referer, así que no se pueden enlazar desde el navegador.
const LIQUIPEDIA_IMAGE_UA = "WildSideHubSync/1.0 (sincronizacion del hub de Wild Rift)";
const ITEMS_DIR = path.join(root, "public", "items");
const RUNES_DIR = path.join(root, "public", "runes");

// Los iconos se publican en Supabase Storage (bucket público `assets`) para que
// la web los sirva desde el CDN y el deploy no dependa de los PNG del repo.
// `scripts/upload-assets.mjs` es quien los sube; aquí solo se apunta a su URL.
const ASSETS_BASE_URL = (
  process.env.ASSETS_BASE_URL ??
  `https://${PROJECT_REF}.supabase.co/storage/v1/object/public/assets`
).replace(/\/+$/, "");

// Nombres oficiales en español (items y perks) que publica Riot para el cliente.
const CDRAGON = "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global";

// Senda de cada runa. Las secundarias solo pueden ser de estas tres.
const RUNE_PATHS = {
  Keystone: "Piedra angular",
  Domination: "Dominación",
  Resolve: "Determinación",
  Inspiration: "Inspiración",
  Precision: "Precisión",
  Sorcery: "Hechicería",
};

// La traducción automática falla con algunos nombres propios: estos se corrigen
// a mano (clave = nombre inglés normalizado).
const NAME_ES = {
  aery: "Aery",
  phaserush: "Fase veloz",
  pathfinder: "Explorador",
  mastermind: "Mente maestra",
  giantslayer: "Matagigantes",
  athenesunholygrail: "Santo Grial profano de Athene",
  voidamethyst: "Amatista del vacío",
  ixtaliseedjar: "Semillero ixtalí",
  hextechmegadrive: "Megacarga hextech",
};

// Sección de la tienda → tipo del modelo (basic / epic / legendary).
const ITEM_SECTIONS = {
  Basic: { type: "basic", role: "Mid" },
  "Mid-Tier": { type: "epic", role: "Mid" },
  Upgraded: { type: "legendary", role: "Mid" },
  "Top-Tier": { type: "legendary", role: "Mid" },
  Boots: { type: "epic", role: "Support" },
  Enchantments: { type: "epic", role: "Support" },
};

const ITEM_COLORS = { basic: "#8B9CD6", epic: "#3B82F6", legendary: "#EAB308" };

async function liquipedia(params) {
  const url = `${LIQUIPEDIA_API}?${new URLSearchParams({
    ...params,
    format: "json",
    formatversion: "2",
  })}`;
  const res = await fetch(url, { headers: { "User-Agent": LIQUIPEDIA_UA } });
  if (!res.ok) throw new Error(`Liquipedia respondió ${res.status}`);
  return res.json();
}

/** Objetos a la venta: nombre, coste y sección (la sección "Removed" se ignora). */
async function fetchItemList() {
  const data = await liquipedia({ action: "parse", page: "Portal:Items", prop: "text" });
  const html = data?.parse?.text ?? "";
  const chunks = html.split(/<h3 id="([^"]+)"/);
  const items = [];
  const seen = new Set();

  for (let i = 1; i < chunks.length; i += 2) {
    const section = chunks[i];
    if (!ITEM_SECTIONS[section]) continue;
    const body = chunks[i + 1] ?? "";
    for (const block of body.split("display:inline-block;padding:2px").slice(1)) {
      const name = block.match(/<a href="\/wildrift\/[^"]+" title="([^"]+)">([^<]+)<\/a>/);
      if (!name) continue;
      const cost = block.match(/<font color="E0A612"><b>([\d,]+)<\/b>/);
      // El primer <img> del bloque es el icono del objeto (el segundo es el oro).
      const icon = block.match(/<img[^>]+src="(\/commons\/images\/[^"]+)"/);
      const key = normalise(name[2]);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      items.push({
        name: name[2].trim(),
        cost: cost ? Number(cost[1].replace(/,/g, "")) : 0,
        section,
        image: icon ? `https://liquipedia.net${icon[1]}` : "",
      });
    }
  }
  return items;
}

const itemSlug = (name) =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const itemIconFile = (name) => path.join(ITEMS_DIR, `${itemSlug(name)}.png`);

/** Ruta pública del icono, solo si el archivo ya está en public/items. */
const itemIconPath = (name) =>
  existsSync(itemIconFile(name)) ? `${ASSETS_BASE_URL}/items/${itemSlug(name)}.png` : "";

/** Descarga los iconos que falten en public/items (nunca con Referer). */
async function downloadItemIcons(items) {
  mkdirSync(ITEMS_DIR, { recursive: true });
  let downloaded = 0;
  let failed = 0;

  for (const item of items) {
    if (!item.image || existsSync(itemIconFile(item.name))) continue;
    try {
      const res = await fetch(item.image, { headers: { "User-Agent": LIQUIPEDIA_IMAGE_UA } });
      if (!res.ok) throw new Error(`Liquipedia respondió ${res.status}`);
      writeFileSync(itemIconFile(item.name), Buffer.from(await res.arrayBuffer()));
      downloaded++;
    } catch {
      failed++;
    }
    await sleep(250);
  }

  if (downloaded || failed) {
    console.log(
      `   iconos: ${downloaded} descargados${failed ? ` · ${failed} sin descargar` : ""}`
    );
  }
}

// ── nombres en español (CommunityDragon) ────────────────────────────────────
async function cdragon(pathname) {
  const res = await fetch(`${CDRAGON}${pathname}`, { headers: { "User-Agent": LIQUIPEDIA_IMAGE_UA } });
  if (!res.ok) throw new Error(`CommunityDragon respondió ${res.status}`);
  return res.json();
}

/**
 * Mapa nombre-inglés-normalizado → nombre oficial en español, para objetos y
 * runas. Si Riot no tiene el dato (contenido exclusivo de Wild Rift) se deja
 * fuera y se traduce después.
 */
async function fetchLocalizedNames() {
  const out = { items: new Map(), runes: new Map() };

  try {
    const [en, es] = await Promise.all([
      cdragon("/en_gb/v1/items.json"),
      cdragon("/es_es/v1/items.json"),
    ]);
    const esById = new Map(es.map((item) => [item.id, item]));
    for (const item of en) {
      const spanish = esById.get(item.id)?.name;
      if (spanish) out.items.set(normalise(item.name), spanish);
    }

    const [perksEn, perksEs] = await Promise.all([
      cdragon("/default/v1/perks.json"),
      cdragon("/es_es/v1/perks.json"),
    ]);
    const esPerkById = new Map(perksEs.map((perk) => [perk.id, perk]));
    for (const perk of perksEn) {
      const spanish = esPerkById.get(perk.id)?.name;
      if (spanish) out.runes.set(normalise(perk.name), spanish);
    }
  } catch (error) {
    console.warn(
      `⚠ Sin los nombres oficiales de Riot (${error.message}); se traduce todo automáticamente.`
    );
  }

  return out;
}

const spanishName = (map, english) =>
  NAME_ES[normalise(english)] ?? map.get(normalise(english)) ?? "";

/** Nombre traducido que se reutiliza mientras el inglés no cambie. */
async function localizeName(existingData, english) {
  if (!TRANSLATE) return english;
  const hash = hashOf(english);
  if (existingData?.nameHash === hash && existingData?.name) return existingData.name;
  const translated = await translateText(english);
  return translated || english;
}

/** Wikitexto de cada página (25 por petición): infobox y texto completo. */
async function fetchWikitext(names) {
  const details = new Map();
  const unique = [...new Set(names)];

  for (let i = 0; i < unique.length; i += 25) {
    if (i > 0) await sleep(2100); // límite de la API: 1 petición cada 2 s
    const data = await liquipedia({
      action: "query",
      titles: unique.slice(i, i + 25).join("|"),
      prop: "revisions",
      rvslots: "main",
      rvprop: "content",
    });
    for (const page of data?.query?.pages ?? []) {
      const content = page?.revisions?.[0]?.slots?.main?.content ?? "";
      const fields = {};
      const box = content.slice(0, content.indexOf("\n}}\n") + 3);
      for (const line of box.split("\n")) {
        const field = line.match(/^\|\s*([a-z]+)\s*=\s*(.*)$/);
        if (field) fields[field[1]] = field[2].trim();
      }
      details.set(page.title, { fields, text: content });
    }
  }

  return details;
}

/**
 * Rol estimado a partir de las estadísticas del objeto.
 *
 * La wiki no usa siempre el mismo nombre de campo (`haste`, `abilityhaste` y
 * `cdreduction` son la misma estadística) y hay objetos mágicos con el AD mal
 * etiquetado, así que además de los números se miran las palabras del pasivo:
 * quien reparte maná y potencia de habilidad es de Mid, quien acumula crítico,
 * velocidad de ataque o robo de vida es de Cazador y quien compra vida, armadura
 * y resistencia mágica es de Baron.
 */
function itemRole(item, detail) {
  const fields = detail?.fields ?? {};
  const text = detail?.text ?? "";
  const num = (...keys) => {
    for (const key of keys) {
      const value = Number(String(fields[key] ?? "").replace(/[^\d.]/g, ""));
      if (value > 0) return value;
    }
    return 0;
  };

  // Los objetos de soporte curan o escudan a un aliado.
  if (
    /affects\s*=\s*(?:ally|all\s+allies)/i.test(text) ||
    /heal(?:ing)?\s+(?:and|or)\s+shield(?:ing)?\s+power/i.test(text)
  ) {
    return "Support";
  }

  const haste = num("haste", "abilityhaste", "cdreduction");

  // El pasivo delata qué escala el objeto cuando las estadísticas no cuadran.
  const apHint = /bonus\s+ability\s+power/i.test(text) ? 30 : 0;
  const adHint = /bonus\s+attack\s+damage/i.test(text) ? 30 : 0;

  const scores = {
    Mid: num("ap") * 1.1 + num("mana") * 0.05 + num("manaregen") * 3 + haste * 0.5 + apHint,
    Cazador:
      num("ad") * 1.1 +
      num("critchance") * 1.4 +
      num("attackspeed") * 0.8 +
      num("lifesteal") * 1.2 +
      adHint,
    Baron:
      num("hp") * 0.14 +
      num("hpregen") * 2.2 +
      num("armor") * 1.7 +
      num("magicresist") * 1.7 +
      haste * 0.3,
  };

  let role = ITEM_SECTIONS[item.section]?.role ?? "Mid";
  let best = 0;
  for (const [candidate, score] of Object.entries(scores)) {
    if (score > best) {
      best = score;
      role = candidate;
    }
  }
  return role;
}

// Sin datos de uso por objeto, el tier y el winrate se estiman a partir del
// coste y del nombre (estables entre ejecuciones, pero no son estadísticas).
const tierFromCost = (cost) =>
  cost >= 3000 ? "S" : cost >= 2600 ? "A" : cost >= 1200 ? "B" : "C";

function estimateFromName(name, salt, min, max) {
  let hash = 0;
  for (const char of `${salt}:${name}`) hash = (hash * 31 + char.charCodeAt(0)) % 100000;
  return Math.round((min + ((hash % 1000) / 1000) * (max - min)) * 10) / 10;
}

// ── Supabase (Management API) ────────────────────────────────────────────────
// ── planificación ────────────────────────────────────────────────────────────
async function planPatches(current, incoming) {
  const byVersion = new Map();
  for (const row of current) {
    const version = String(row.data.version ?? "").toLowerCase();
    if (version && !byVersion.has(version)) byVersion.set(version, row);
  }

  let nextId = current.reduce((max, row) => Math.max(max, row.id), 0) + 1;
  const writes = [];
  const created = [];
  const updated = [];

  const localized = await mapLimit(incoming, 3, (patch) =>
    localize(byVersion.get(patch.version.toLowerCase())?.data, patch.summaryEn, "summary", "summaryHash")
  );

  incoming.forEach((patch, index) => {
    const existing = byVersion.get(patch.version.toLowerCase());
    const id = existing ? existing.id : nextId++;
    const data = {
      id,
      title: patch.title,
      version: patch.version,
      summary: localized[index].text,
      summaryHash: localized[index].hash,
      date: patch.date,
      type: patch.type,
      image: existing?.data.image ?? patch.image,
      image_url: patch.image_url || existing?.data.image_url || "",
      sourceId: patch.sourceId,
    };

    if (existing) {
      if (sameAs(existing.data, data, ["title", "version", "summary", "date", "type", "image_url"])) {
        return;
      }
      updated.push(patch.version);
    } else {
      created.push(patch.version);
    }

    writes.push({ kind: "patches", id, data, order: index });
  });

  return { writes, created, updated };
}

async function planEvents(current, incoming) {
  const bySource = new Map();
  for (const row of current) {
    const source = row.data.sourceId;
    if (source && !bySource.has(source)) bySource.set(source, row);
  }

  let nextId = current.reduce((max, row) => Math.max(max, row.id), 0) + 1;
  const writes = [];
  const created = [];
  const updated = [];

  const localized = await mapLimit(incoming, 3, async (event) => {
    const existingData = bySource.get(event.sourceId)?.data;
    const [title, description] = await Promise.all([
      event.titleOverride
        ? Promise.resolve({ text: event.titleOverride, hash: hashOf(event.titleEn) })
        : event.titleEn.includes(" w/ ")
          ? Promise.resolve({ text: event.titleEn, hash: hashOf(event.titleEn) })
          : localize(existingData, event.titleEn, "title", "titleHash"),
      localize(existingData, event.descriptionEn, "description", "descriptionHash"),
    ]);
    return { title, description };
  });

  incoming.forEach((event, index) => {
    const existing = bySource.get(event.sourceId);
    const id = existing ? existing.id : nextId++;
    const data = {
      id,
      title: localized[index].title.text,
      titleHash: localized[index].title.hash,
      date: event.date,
      type: event.type,
      color: event.color,
      description: localized[index].description.text,
      descriptionHash: localized[index].description.hash,
      sourceId: event.sourceId,
    };

    if (existing) {
      if (sameAs(existing.data, data, ["title", "date", "type", "color", "description"])) {
        return;
      }
      updated.push(event.title);
    } else {
      created.push(event.title);
    }

    writes.push({ kind: "events", id, data, order: index });
  });

  const keep = new Set(incoming.map((event) => event.sourceId));
  const stale = current
    .filter((row) => row.data.sourceId && !keep.has(row.data.sourceId))
    .map((row) => row.id);

  return { writes, created, updated, stale };
}

async function planChampions(current, roster) {
  const byName = new Map();
  for (const row of current) {
    const key = normalise(row.data.name);
    if (!key) continue;
    const found = byName.get(key);
    // Se conserva la fila base (id más bajo); las variantes "Jade_" sobran.
    if (!found || row.id < found.id) byName.set(key, row);
  }

  let nextId = current.reduce((max, row) => Math.max(max, row.id), 0) + 1;
  const writes = [];
  const created = [];
  const updated = [];
  const removed = [];
  const keepIds = new Set();

  const missing = roster.filter((entry) => !byName.has(normalise(entry.title)));
  const roles = new Map(
    await mapLimit(missing, 4, async (entry) => [entry.slug, await championClass(entry.slug)])
  );

  for (const entry of roster) {
    const key = normalise(entry.title);
    const existing = byName.get(key);
    if (existing) {
      keepIds.add(existing.id);
      const data = {
        ...existing.data,
        id: existing.id,
        image_url: entry.imageUrl || existing.data.image_url || "",
      };
      if (!sameAs(existing.data, data, ["image_url"])) {
        updated.push(data.name);
        writes.push({ kind: "champions", id: existing.id, data });
      }
      continue;
    }

    const name = titleCase(entry.title);
    const id = nextId++;
    keepIds.add(id);
    created.push(name);
    writes.push({
      kind: "champions",
      id,
      data: {
        id,
        name,
        role: roles.get(entry.slug) ?? "Mid",
        tier: "B",
        winrate: 50,
        pickrate: 0,
        banrate: 0,
        icon: initials(name),
        image_url: entry.imageUrl || "",
      },
    });
  }

  for (const row of current) {
    if (!keepIds.has(row.id)) {
      removed.push(row.data.name ?? `#${row.id}`);
    }
  }

  return { writes, created, updated, removed, keepIds };
}

async function planItems(current, incoming, names) {
  const byName = new Map();
  for (const row of current) {
    // El nombre visible ya está en español: se empareja por el inglés guardado.
    const key = normalise(row.data.name_en ?? row.data.name);
    if (!key) continue;
    const found = byName.get(key);
    // Se conserva la fila base (id más bajo) si hubiera duplicados.
    if (!found || row.id < found.id) byName.set(key, row);
  }

  const sorted = [...incoming].sort((a, b) => b.cost - a.cost || a.name.localeCompare(b.name));
  const details = await fetchWikitext(sorted.map((item) => item.name));

  let nextId = current.reduce((max, row) => Math.max(max, row.id), 0) + 1;
  const writes = [];
  const created = [];
  const updated = [];
  const keepIds = new Set();

  for (const [index, item] of sorted.entries()) {
    const existing = byName.get(normalise(item.name));
    const id = existing ? existing.id : nextId++;
    keepIds.add(id);

    const meta = ITEM_SECTIONS[item.section] ?? ITEM_SECTIONS["Top-Tier"];
    const data = {
      id,
      name: spanishName(names.items, item.name) || (await localizeName(existing?.data, item.name)),
      name_en: item.name,
      nameHash: hashOf(item.name),
      role: itemRole(item, details.get(item.name)),
      // El tier, el winrate y el uso que ya hubiera se respetan: los cura el admin.
      tier: existing?.data.tier ?? tierFromCost(item.cost),
      winrate: existing?.data.winrate ?? estimateFromName(item.name, "wr", 47, 56),
      usage: existing?.data.usage ?? estimateFromName(item.name, "use", 3, 28),
      type: meta.type,
      color: ITEM_COLORS[meta.type],
      cost: item.cost,
      // El archivo del icono sigue el nombre inglés, así no se descarga dos veces.
      image_url: itemIconPath(item.name),
    };

    if (existing) {
      if (
        sameAs(existing.data, data, [
          "name",
          "name_en",
          "role",
          "type",
          "color",
          "cost",
          "image_url",
        ])
      )
        continue;
      updated.push(data.name);
    } else {
      created.push(data.name);
    }

    writes.push({ kind: "items", id, data, order: index });
  }

  const stale = current.filter((row) => !keepIds.has(row.id)).map((row) => row.id);
  return { writes, created, updated, stale };
}

// ── runas (Liquipedia) ──────────────────────────────────────────────────────
// El árbol de runas de Wild Rift es propio (9 piedras angulares y 24 runas
// secundarias en tres sendas) y solo la wiki lo mantiene ordenado.
const runeSlug = (name) =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const runeIconFile = (name) => path.join(RUNES_DIR, `${runeSlug(name)}.png`);
const runeIconPath = (name) =>
  existsSync(runeIconFile(name)) ? `${ASSETS_BASE_URL}/runes/${runeSlug(name)}.png` : "";

/** Limpia las plantillas del wikitexto ({{stat|ad|2 AD}} → 2 AD). */
function cleanWikitext(raw) {
  let text = String(raw ?? "");
  text = text.replace(/\{\{abbr\|([^|}]*)\|[^}]*\}\}/g, "$1");
  text = text.replace(/\{\{[a-z]+\|att=([^}]*)\}\}/gi, "$1");

  for (let i = 0; i < 6; i++) {
    const next = text.replace(/\{\{([^{}]*)\}\}/g, (_, inner) => {
      const args = inner.split("|").slice(1).map((part) => part.trim()).filter(Boolean);
      return args.length ? args[args.length - 1] : "";
    });
    if (next === text) break;
    text = next;
  }

  return text
    .replace(/\[\[[^\]|]+\|([^\]]+)\]\]/g, "$1")
    .replace(/\[\[([^\]]+)\]\]/g, "$1")
    .replace(/'''|''/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+([.,;:])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/** Piedras angulares y secundarias tal y como están hoy en el juego. */
async function fetchRuneTree() {
  const data = await liquipedia({ action: "parse", page: "Portal:Runes", prop: "text" });
  const html = data?.parse?.text ?? "";
  const chunks = html.split(/<div class="mw-heading mw-heading([23])"><h\1 id="([^"]+)"/);
  const found = [];
  const seen = new Set();

  for (let i = 1; i < chunks.length; i += 3) {
    const section = chunks[i + 1];
    // "Removed" son runas retiradas y "Secondary_Runes" es solo el título.
    if (!section || section === "Removed" || section === "Secondary_Runes") continue;
    const body = chunks[i + 2] ?? "";
    for (const match of body.matchAll(
      /<a href="\/wildrift\/[^"]+" title="([^"]+)"><img[^>]+src="(\/commons\/images\/[^"]+)"/g
    )) {
      const name = match[1].trim();
      const key = normalise(name);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      found.push({
        name,
        keystone: section === "Keystones",
        image: `https://liquipedia.net${match[2]}`,
      });
    }
  }

  const details = await fetchWikitext(found.map((rune) => rune.name));
  return found.map((rune) => {
    const fields = details.get(rune.name)?.fields ?? {};
    return {
      name: rune.name,
      image: rune.image,
      path: fields.path || (rune.keystone ? "Keystone" : ""),
      slot: rune.keystone ? 0 : Number(fields.slot) || 0,
      description: truncate(cleanWikitext(fields.description ?? ""), 260),
    };
  });
}

/** Descarga los iconos que falten en public/runes (nunca con Referer). */
async function downloadRuneIcons(runes) {
  mkdirSync(RUNES_DIR, { recursive: true });
  let downloaded = 0;
  let failed = 0;

  for (const rune of runes) {
    if (!rune.image || existsSync(runeIconFile(rune.name))) continue;
    try {
      const res = await fetch(rune.image, { headers: { "User-Agent": LIQUIPEDIA_IMAGE_UA } });
      if (!res.ok) throw new Error(`Liquipedia respondió ${res.status}`);
      writeFileSync(runeIconFile(rune.name), Buffer.from(await res.arrayBuffer()));
      downloaded++;
    } catch {
      failed++;
    }
    await sleep(250);
  }

  if (downloaded || failed) {
    console.log(
      `   iconos: ${downloaded} descargados${failed ? ` · ${failed} sin descargar` : ""}`
    );
  }
}

async function planRunes(current, incoming, names) {
  const byName = new Map();
  for (const row of current) {
    const key = normalise(row.data.name_en ?? row.data.name);
    if (!key) continue;
    const found = byName.get(key);
    if (!found || row.id < found.id) byName.set(key, row);
  }

  const ordered = [...incoming].sort(
    (a, b) => a.slot - b.slot || a.path.localeCompare(b.path) || a.name.localeCompare(b.name)
  );

  let nextId = current.reduce((max, row) => Math.max(max, row.id), 0) + 1;
  const writes = [];
  const created = [];
  const updated = [];
  const keepIds = new Set();

  for (const [index, rune] of ordered.entries()) {
    const existing = byName.get(normalise(rune.name));
    const id = existing ? existing.id : nextId++;
    keepIds.add(id);

    const description = await localize(existing?.data, rune.description, "description", "descriptionHash");
    const data = {
      id,
      name: spanishName(names, rune.name) || (await localizeName(existing?.data, rune.name)),
      name_en: rune.name,
      nameHash: hashOf(rune.name),
      path: RUNE_PATHS[rune.path] ?? rune.path,
      path_en: rune.path,
      slot: rune.slot,
      description: description.text,
      descriptionHash: description.hash,
      image_url: runeIconPath(rune.name),
    };

    if (existing) {
      if (
        sameAs(existing.data, data, [
          "name",
          "name_en",
          "path",
          "path_en",
          "slot",
          "description",
          "image_url",
        ])
      )
        continue;
      updated.push(data.name);
    } else {
      created.push(data.name);
    }

    writes.push({ kind: "runes", id, data, order: index });
  }

  const stale = current.filter((row) => !keepIds.has(row.id)).map((row) => row.id);
  return { writes, created, updated, stale };
}

// ── Supabase por REST (sin token personal) ──────────────────────────────────
function supabaseUrl() {
  const url =
    process.env.SUPABASE_URL ??
    process.env.VITE_SUPABASE_URL ??
    `https://${PROJECT_REF}.supabase.co`;
  return url.replace(/\/+$/, "");
}

function anonKey() {
  const key = process.env.SUPABASE_ANON_KEY ?? process.env.VITE_SUPABASE_ANON_KEY ?? "";
  if (!key) throw new Error("Falta SUPABASE_ANON_KEY (o VITE_SUPABASE_ANON_KEY en .env.local).");
  return key;
}

function serviceKey() {
  return (
    process.env.SUPABASE_SERVICE_KEY ??
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    process.env.SUPABASE_SERVICE_ROLE ??
    ""
  );
}

function requireServiceKey() {
  const key = serviceKey();
  if (!key) {
    throw new Error(
      "Falta SUPABASE_SERVICE_KEY (Supabase → Project Settings → API → service_role)."
    );
  }
  return key;
}

/**
 * Llamada a PostgREST. Si hay clave de servicio se usa para todo (lee y
 * escribe); si no, se lee con la clave pública para que --dry-run funcione.
 */
async function rest(pathname, { method = "GET", body, key, prefer } = {}) {
  const token = key ?? (serviceKey() || anonKey());
  const res = await fetch(`${supabaseUrl()}/rest/v1/${pathname}`, {
    method,
    headers: {
      apikey: token,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(prefer ? { Prefer: prefer } : {}),
    },
    body: body == null ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`REST ${method} ${pathname} → ${res.status} ${text.slice(0, 300)}`);
  }
  return text ? JSON.parse(text) : null;
}

/** Contenido actual de la tabla `content` (lectura pública). */
async function loadContent() {
  const rows = await rest(
    "content?select=kind,id,data&kind=in.(patches,events,champions,items,runes)&limit=5000"
  );
  const out = { patches: [], events: [], champions: [], items: [], runes: [] };
  for (const row of rows ?? []) {
    if (out[row.kind]) out[row.kind].push({ id: Number(row.id), data: row.data ?? {} });
  }
  return out;
}

/** Hash de la última lectura de cada fuente. Solo lo lee el bot. */
async function fetchSyncState() {
  if (!serviceKey()) return {};
  try {
    const rows = await rest("sync_state?select=section,hash", { key: serviceKey() });
    const out = {};
    for (const row of rows ?? []) out[row.section] = row.hash;
    return out;
  } catch {
    return {};
  }
}

async function saveSyncState(hashes) {
  const entries = Object.entries(hashes);
  if (!entries.length || !serviceKey()) return;
  try {
    await rest("sync_state?on_conflict=section", {
      method: "POST",
      key: serviceKey(),
      prefer: "resolution=merge-duplicates,return=minimal",
      body: entries.map(([section, hash]) => ({
        section,
        hash,
        updated_at: new Date().toISOString(),
      })),
    });
  } catch (error) {
    console.warn(`⚠ No se pudo guardar la huella de las fuentes (${error.message}).`);
  }
}

/** Guarda el plan de una sección: primero retira, después inserta o actualiza. */
async function writeSection(kind, plan, current) {
  if (DRY_RUN) return;
  const key = requireServiceKey();

  if (plan.stale?.length) {
    await rest(`content?kind=eq.${kind}&id=in.(${plan.stale.join(",")})`, {
      method: "DELETE",
      key,
      prefer: "return=minimal",
    });
  }

  const now = Date.now();
  const rows = (plan.writes ?? []).map((write) => {
    const exists = current.some((row) => row.id === write.id);
    const row = {
      kind,
      id: write.id,
      data: write.data,
      updated_at: new Date(now).toISOString(),
    };
    // `created_at` ordena las listas: solo se pone en las filas nuevas.
    if (!exists) row.created_at = new Date(now - (write.order ?? 0) * 1000).toISOString();
    return row;
  });

  for (let i = 0; i < rows.length; i += 100) {
    await rest("content?on_conflict=kind,id", {
      method: "POST",
      key,
      prefer: "resolution=merge-duplicates,return=minimal",
      body: rows.slice(i, i + 100),
    });
  }
}

function summarize(plan) {
  return {
    created: plan.created ?? [],
    updated: plan.updated ?? [],
    stale: plan.stale ?? plan.removed ?? [],
  };
}

/** Latido: una fila por pasada, para que el panel avise si el bot se para. */
async function recordRun({ ok, durationMs, source, sections, error }) {
  if (!serviceKey()) return;
  try {
    await rest("sync_runs", {
      method: "POST",
      key: serviceKey(),
      prefer: "return=minimal",
      body: [
        {
          run_at: new Date().toISOString(),
          duration_ms: durationMs,
          ok,
          source,
          sections,
          error,
        },
      ],
    });
  } catch (error2) {
    console.warn(
      `⚠ No se pudo guardar el latido (${error2.message}). ¿Ejecutaste supabase/sync-runs.sql?`
    );
  }
}

// ── main ─────────────────────────────────────────────────────────────────────
async function main() {
  loadEnv();

  const started = Date.now();
  const source = process.env.SYNC_SOURCE ?? (process.env.GITHUB_ACTIONS ? "github-actions" : "local");
  const summary = {};
  const hashes = {};
  let failure = null;

  console.log(`→ Sincronizando Wild Rift${DRY_RUN ? " (dry-run, sin escribir)" : ""}…`);

  try {
    const [news, roster] = await Promise.all([
      ONLY.has("patches") || ONLY.has("events") ? fetchNews() : Promise.resolve([]),
      ONLY.has("champions") ? fetchRoster() : Promise.resolve([]),
    ]);
    if (ONLY.has("patches") || ONLY.has("events")) {
      console.log(`   ${news.length} noticias en la web oficial`);
    }

    const localizedNames =
      ONLY.has("items") || ONLY.has("runes")
        ? await fetchLocalizedNames()
        : { items: new Map(), runes: new Map() };

    // Si Liquipedia falla, se mantienen los objetos actuales en vez de borrarlos.
    let itemList = [];
    if (ONLY.has("items")) {
      try {
        console.log("→ Leyendo los objetos de Wild Rift en Liquipedia…");
        itemList = await fetchItemList();
        console.log(`   ${itemList.length} objetos a la venta`);
        if (!DRY_RUN) await downloadItemIcons(itemList);
      } catch (error) {
        console.warn(`⚠ No se pudo leer Liquipedia (${error.message}); se dejan los objetos actuales.`);
        summary.items = { created: [], updated: [], stale: [], skipped: true };
      }
    }

    // Igual con las runas: si el árbol no se puede leer, no se borra nada.
    let runeList = [];
    if (ONLY.has("runes")) {
      try {
        console.log("→ Leyendo el árbol de runas en Liquipedia…");
        runeList = await fetchRuneTree();
        console.log(`   ${runeList.length} runas en el juego`);
        if (!DRY_RUN) await downloadRuneIcons(runeList);
      } catch (error) {
        console.warn(`⚠ No se pudo leer el árbol de runas (${error.message}); se dejan las runas actuales.`);
        summary.runes = { created: [], updated: [], stale: [], skipped: true };
      }
    }

    const current = await loadContent();
    const base = RESET
      ? { patches: [], events: [], champions: [], items: [], runes: [] }
      : current;
    const saved = await fetchSyncState();

    if (RESET && !DRY_RUN) {
      for (const kind of ["patches", "events", "champions", "items", "runes"]) {
        if (!ONLY.has(kind)) continue;
        await rest(`content?kind=eq.${kind}`, {
          method: "DELETE",
          key: requireServiceKey(),
          prefer: "return=minimal",
        });
      }
    }

    // Parches y eventos comparten la misma fuente: un solo hash.
    const cutoff = Date.now() - EVENT_WINDOW_DAYS * 86_400_000;
    const patchItems = news.filter(
      (item) =>
        (item.tags ?? []).some((tag) => tag.machineName === "patch_notes") ||
        /patch notes/i.test(item.title)
    );
    const eventItems = news.filter((item) => new Date(item.publishedAt).getTime() >= cutoff);
    const newsHash = hashOf(
      JSON.stringify(
        news.map((item) => [
          item.publishedAt,
          item.title,
          slugOf(item.action?.payload?.url ?? item.url ?? ""),
        ])
      )
    );
    const newsChanged = FORCE || RESET || saved.news !== newsHash;

    if (ONLY.has("patches")) {
      if (!newsChanged) {
        summary.patches = { created: [], updated: [], stale: [], skipped: true };
        console.log("   parches: sin cambios en la web oficial");
      } else {
        const patches = patchItems.map(toPatch).filter(Boolean);
        const plan = await planPatches(base.patches, patches);
        await writeSection("patches", plan, base.patches);
        summary.patches = summarize(plan);
        console.log(
          `   parches: ${patches.length} en la web · ${plan.created.length} nuevos · ${plan.updated.length} actualizados`
        );
        if (patches[0]) console.log(`     último parche: ${patches[0].version} (${patches[0].date})`);
      }
    }

    if (ONLY.has("events")) {
      if (!newsChanged) {
        summary.events = { created: [], updated: [], stale: [], skipped: true };
        console.log("   eventos: sin cambios en la web oficial");
      } else {
        const events = eventItems.map(toEvent);
        const plan = await planEvents(base.events, events);
        await writeSection("events", plan, base.events);
        summary.events = summarize(plan);
        console.log(
          `   eventos: ${events.length} en los últimos ${EVENT_WINDOW_DAYS} días · ${plan.created.length} nuevos · ${plan.updated.length} actualizados · ${plan.stale.length} retirados`
        );
      }
    }

    if ((ONLY.has("patches") || ONLY.has("events")) && newsChanged) {
      hashes.news = newsHash;
    }

    if (ONLY.has("champions")) {
      const championHash = hashOf(
        JSON.stringify(roster.map((entry) => [entry.slug, entry.title, entry.imageUrl]))
      );
      if (!FORCE && saved.champions === championHash) {
        summary.champions = { created: [], updated: [], stale: [], skipped: true };
        console.log("   campeones: sin cambios en la lista oficial");
      } else {
        console.log(`   ${roster.length} campeones oficiales`);
        const plan = await planChampions(base.champions, roster);
        const removeIds = base.champions
          .filter((row) => !plan.keepIds.has(row.id))
          .map((row) => row.id);
        await writeSection("champions", { writes: plan.writes, stale: removeIds }, base.champions);
        summary.champions = summarize({ ...plan, stale: removeIds });
        console.log(
          `   campeones: ${roster.length} oficiales · ${plan.created.length} nuevos · ${plan.updated.length} actualizados · ${removeIds.length} retirados`
        );
        if (plan.created.length) console.log(`     nuevos: ${plan.created.join(", ")}`);
        if (plan.removed.length) console.log(`     retirados: ${plan.removed.join(", ")}`);
        if (!DRY_RUN) hashes.champions = championHash;
      }
    }

    if (ONLY.has("items") && itemList.length) {
      const itemHash = hashOf(
        JSON.stringify(itemList.map((item) => [item.name, item.cost, item.section]))
      );
      if (!FORCE && saved.items === itemHash) {
        summary.items = { created: [], updated: [], stale: [], skipped: true };
        console.log("   objetos: sin cambios en la wiki");
      } else {
        const plan = await planItems(base.items, itemList, localizedNames);
        await writeSection("items", plan, base.items);
        summary.items = summarize(plan);
        console.log(
          `   objetos: ${itemList.length} a la venta · ${plan.created.length} nuevos · ${plan.updated.length} actualizados · ${plan.stale.length} retirados`
        );
        if (plan.created.length) console.log(`     nuevos: ${plan.created.join(", ")}`);
        if (!DRY_RUN) hashes.items = itemHash;
      }
    }

    if (ONLY.has("runes") && runeList.length) {
      const runeHash = hashOf(
        JSON.stringify(runeList.map((rune) => [rune.name, rune.path, rune.slot ?? 0]))
      );
      if (!FORCE && saved.runes === runeHash) {
        summary.runes = { created: [], updated: [], stale: [], skipped: true };
        console.log("   runas: sin cambios en la wiki");
      } else {
        const plan = await planRunes(base.runes, runeList, localizedNames.runes);
        await writeSection("runes", plan, base.runes);
        summary.runes = summarize(plan);
        console.log(
          `   runas: ${runeList.length} en el juego · ${plan.created.length} nuevas · ${plan.updated.length} actualizadas · ${plan.stale.length} retiradas`
        );
        if (plan.created.length) console.log(`     nuevas: ${plan.created.join(", ")}`);
        if (!DRY_RUN) hashes.runes = runeHash;
      }
    }

    if (!DRY_RUN) await saveSyncState(hashes);
  } catch (error) {
    failure = error;
    console.error("✗", error.message);
  }

  if (!DRY_RUN) {
    await recordRun({
      ok: !failure,
      durationMs: Date.now() - started,
      source,
      sections: summary,
      error: failure ? failure.message : null,
    });
  }

  if (DRY_RUN) {
    console.log("\n--dry-run: no se ha escrito nada.");
  }

  if (failure) process.exit(1);
  console.log("✓ Contenido al día. La web lo verá en la próxima recarga.");
}

main().catch((error) => {
  console.error("✗", error.message);
  process.exit(1);
});
