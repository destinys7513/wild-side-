/** Utilidades de texto compartidas por buscador, fichas y avisos de parche. */

/** Minúsculas y sin acentos, para comparar nombres de forma tolerante. */
export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Identificador estable para URLs: "Kai'Sa" → "kai-sa". */
export function slugify(value: string): string {
  return normalizeText(value)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** ¿Aparece el nombre del campeón como palabra suelta en el texto? */
export function mentionsChampion(text: string, championName: string): boolean {
  const haystack = normalizeText(text);
  const needle = normalizeText(championName).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (!needle) return false;
  const pattern = needle.split(/\s+/).join("\\s+");
  return new RegExp(`(^|[^a-z0-9])${pattern}([^a-z0-9]|$)`, "i").test(haystack);
}
