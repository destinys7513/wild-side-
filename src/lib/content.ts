import { supabase } from "./supabase";
import type { Patch, Event, Champion, Item, Rune, Build } from "./storage";
import {
  PatchSchema,
  EventSchema,
  ChampionSchema,
  ItemSchema,
  RuneSchema,
  BuildSchema,
  DataJsonSchema,
} from "./validation";

export type PatchEntry = Patch;
export type EventEntry = Event;
export type ChampionEntry = Champion;
export type ItemEntry = Item;
export type RuneEntry = Rune;
export type BuildEntry = Build;

export interface PatchSummary {
  id: number;
  title: string;
  version: string;
  date: string;
  type: string;
  image: string;
}

const DEFAULT_EVENTS: Event[] = [
  { id: 1, date: "2026-04-10", title: "Parche 7.1 – Reforma de runas", type: "Parche", color: "#5B21B6", description: "Gran parche con cambios al sistema de runas y balance de campeones." },
  { id: 2, date: "2026-04-15", title: "Torneo abierto de Wild Rift", type: "Torneo", color: "#EAB308", description: "Torneo abierto con $50,000 USD en premios. Inscríbete antes del 10 de Abril." },
  { id: 3, date: "2026-04-17", title: "Rotación de Tienda", type: "Rotación", color: "#3B82F6", description: "Nueva rotación de skins y campeones en la tienda semanal." },
  { id: 4, date: "2026-04-22", title: "Fin de Semana XP Doble", type: "Evento", color: "#22C55E", description: "Gana el doble de XP en todas tus partidas durante el fin de semana." },
  { id: 5, date: "2026-04-28", title: "Avance del parche 7.2", type: "Avance", color: "#6B7280", description: "Notas previas del Patch 7.2. Conoce los cambios antes de que lleguen." },
  { id: 6, date: "2026-05-01", title: "División intermedia de la temporada 7", type: "Temporada", color: "#F97316", description: "Comienza la segunda mitad de la Temporada 7. Nuevas misiones y recompensas." },
  { id: 7, date: "2026-05-12", title: "Lanzamiento del parche 7.2", type: "Parche", color: "#5B21B6", description: "Lanzamiento del Patch 7.2 con nuevos ajustes de balance y contenido." },
  { id: 8, date: "2026-04-05", title: "Inicio de sesión diario especial", type: "Evento", color: "#22C55E", description: "Recompensa especial de inicio de sesión por el comienzo de la semana." },
];

type ContentKey = "patches" | "events" | "champions" | "items" | "runes" | "builds";

interface ContentMap {
  patches: PatchEntry;
  events: EventEntry;
  champions: ChampionEntry;
  items: ItemEntry;
  runes: RuneEntry;
  builds: BuildEntry;
}

const TABLE = "content";
const NOT_CONFIGURED =
  "El contenido compartido no está configurado: faltan las variables de Supabase.";

function client() {
  if (!supabase) throw new Error(NOT_CONFIGURED);
  return supabase;
}

type ContentRow = { id: number; data: Record<string, unknown> };

function parseContent<K extends ContentKey>(type: K, item: ContentMap[K]): ContentMap[K] {
  switch (type) {
    case "patches":
      return PatchSchema.parse(item) as ContentMap[K];
    case "events":
      return EventSchema.parse(item) as ContentMap[K];
    case "champions":
      return ChampionSchema.parse(item) as ContentMap[K];
    case "items":
      return ItemSchema.parse(item) as ContentMap[K];
    case "runes":
      return RuneSchema.parse(item) as ContentMap[K];
    case "builds":
      return BuildSchema.parse(item) as ContentMap[K];
  }
}

async function fetchSection<K extends ContentKey>(type: K): Promise<ContentMap[K][]> {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from(TABLE)
    .select("id, data")
    .eq("kind", type)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });

  if (error || !data) {
    console.error(`[content] No se pudo cargar ${type}:`, error?.message);
    return [];
  }

  return (data as ContentRow[]).map((row) => {
    const item = { ...(row.data ?? {}), id: row.id } as ContentMap[K];
    try {
      return parseContent(type, item);
    } catch {
      return item;
    }
  });
}

export function fetchPatches(): Promise<PatchEntry[]> {
  return fetchSection("patches");
}

export async function fetchEvents(): Promise<EventEntry[]> {
  const events = await fetchSection("events");
  return events.length > 0 ? events : DEFAULT_EVENTS;
}

export function fetchChampions(): Promise<ChampionEntry[]> {
  return fetchSection("champions");
}

export function fetchItems(): Promise<ItemEntry[]> {
  return fetchSection("items");
}

export function fetchRunes(): Promise<RuneEntry[]> {
  return fetchSection("runes");
}

export function fetchBuilds(): Promise<BuildEntry[]> {
  return fetchSection("builds");
}

export async function addContent<K extends ContentKey>(
  type: K,
  data: Omit<ContentMap[K], "id">
): Promise<{ id: number }> {
  const db = client();

  const { data: last, error: readError } = await db
    .from(TABLE)
    .select("id")
    .eq("kind", type)
    .order("id", { ascending: false })
    .limit(1);

  if (readError) throw new Error("No se pudo leer el contenido actual.");

  const id = ((last?.[0] as { id: number } | undefined)?.id ?? 0) + 1;
  const item = parseContent(type, { ...data, id } as ContentMap[K]);

  const { error } = await db.from(TABLE).insert({ kind: type, id, data: item });
  if (error) throw new Error("No se pudo guardar en el servidor. Revisa tu sesión de admin.");

  return { id };
}

export async function updateContent<K extends ContentKey>(
  type: K,
  id: number,
  data: Partial<ContentMap[K]>
): Promise<void> {
  const db = client();

  const { data: row, error } = await db
    .from(TABLE)
    .select("data")
    .eq("kind", type)
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error("No se pudo leer el contenido.");
  if (!row) return;

  const merged = parseContent(type, {
    ...((row as ContentRow).data ?? {}),
    ...data,
    id,
  } as unknown as ContentMap[K]);

  const { error: updateError } = await db
    .from(TABLE)
    .update({ data: merged, updated_at: new Date().toISOString() })
    .eq("kind", type)
    .eq("id", id);

  if (updateError) throw new Error("No se pudo guardar en el servidor. Revisa tu sesión de admin.");
}

export async function deleteContent<K extends ContentKey>(type: K, id: number): Promise<void> {
  const { error } = await client().from(TABLE).delete().eq("kind", type).eq("id", id);
  if (error) throw new Error("No se pudo eliminar en el servidor. Revisa tu sesión de admin.");
}

export async function seedContent<K extends ContentKey>(type: K): Promise<void> {
  const db = client();

  let rows: ContentMap[K][];
  if (type === "events") {
    rows = DEFAULT_EVENTS as ContentMap[K][];
  } else {
    const res = await fetch("/data.json", { cache: "no-cache" });
    if (!res.ok) throw new Error("No se pudo leer data.json.");
    const parsed = DataJsonSchema.safeParse(await res.json());
    if (!parsed.success) throw new Error("data.json no es válido.");

    const source = parsed.data;
    const list =
      type === "patches"
        ? source.patches
        : type === "champions"
          ? source.champions
          : type === "items"
            ? source.items
            : type === "builds"
              ? source.builds
              : [];
    rows = list as ContentMap[K][];
  }

  const { error: deleteError } = await db.from(TABLE).delete().eq("kind", type);
  if (deleteError) throw new Error("No se pudo limpiar el contenido actual.");

  const now = Date.now();
  const payload = rows.map((row, index) => {
    const stamp = new Date(now - index * 1000).toISOString();
    return { kind: type, id: row.id, data: row, created_at: stamp, updated_at: stamp };
  });

  for (let i = 0; i < payload.length; i += 100) {
    const { error } = await db.from(TABLE).insert(payload.slice(i, i + 100));
    if (error) throw new Error("No se pudo guardar el contenido restaurado.");
  }
}

export async function fetchLatestPatchVersion(): Promise<string> {
  const patches = await fetchPatches();
  return patches[0]?.version ?? "0.0";
}
