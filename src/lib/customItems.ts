/**
 * Objetos propios del usuario. Viven en el navegador y sirven para comparar y
 * armar builds con datos que el hub todavía no publica.
 */
import type { Item } from "./storage";
import { ItemSchema } from "./validation";

export const MAX_CUSTOM_ITEMS = 30;
export const ITEM_ROLES = ["Mid", "Cazador", "Baron", "Support", "Jungla"] as const;
export const ITEM_TIERS = ["S+", "S", "A", "B", "C"] as const;
export const ITEM_TYPES = ["legendary", "epic", "basic"] as const;

const STORAGE_KEY = "wr-hub-custom-items:v1";
const BASE_ID = 900000;

export interface CustomItemInput {
  name: string;
  role: string;
  tier: string;
  type: string;
  cost?: number;
  color?: string;
}

export type CustomItemResult =
  | { ok: true; item: Item; items: Item[] }
  | { ok: false; error: string };

function storage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

function isCustomItem(value: unknown): value is Item {
  return ItemSchema.safeParse(value).success;
}

export function listCustomItems(): Item[] {
  const store = storage();
  if (!store) return [];
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isCustomItem);
  } catch {
    return [];
  }
}

function persist(items: Item[]): void {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_CUSTOM_ITEMS)));
  } catch {
    /* almacenamiento lleno: se ignora */
  }
}

function nextId(items: Item[]): number {
  const highest = items.reduce((max, item) => (item.id > max ? item.id : max), BASE_ID);
  return highest + 1;
}

export function addCustomItem(input: CustomItemInput, existing: Item[] = []): CustomItemResult {
  const name = input.name.trim();
  const items = existing.length > 0 ? existing : listCustomItems();

  if (name.length < 2) return { ok: false, error: "El nombre necesita al menos 2 letras." };
  if (name.length > 40) return { ok: false, error: "El nombre no puede pasar de 40 caracteres." };
  if (items.some((item) => item.name.toLowerCase() === name.toLowerCase())) {
    return { ok: false, error: "Ya tienes un objeto con ese nombre." };
  }
  if (items.length >= MAX_CUSTOM_ITEMS) {
    return { ok: false, error: `Solo puedes guardar ${MAX_CUSTOM_ITEMS} objetos propios.` };
  }

  const candidate = {
    id: nextId(items),
    name,
    role: input.role,
    tier: input.tier,
    type: input.type,
    cost: typeof input.cost === "number" && input.cost > 0 ? Math.round(input.cost) : 0,
    winrate: 0,
    usage: 0,
    color: /^#[0-9A-Fa-f]{6}$/.test(input.color ?? "") ? (input.color as string) : "#8B9CD6",
    image_url: null,
  };

  const parsed = ItemSchema.safeParse(candidate);
  if (!parsed.success) {
    return { ok: false, error: "Revisa el rol, el tier y el tipo del objeto." };
  }

  const next = [...items, parsed.data];
  persist(next);
  return { ok: true, item: parsed.data, items: next };
}

export function removeCustomItem(id: number, existing: Item[] = []): Item[] {
  const items = existing.length > 0 ? existing : listCustomItems();
  const next = items.filter((item) => item.id !== id);
  persist(next);
  return next;
}

export function isCustomItemId(id: number): boolean {
  return id >= BASE_ID;
}
