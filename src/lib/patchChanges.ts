/**
 * Cambios de parche con estructura. El resumen del parche se publica como texto
 * libre; aquí se separa por campeón u objeto y se marca si es mejora, ajuste a
 * la baja, ajuste, novedad o corrección.
 */
export type ChangeKind = "buff" | "nerf" | "adjust" | "new" | "fix";

export interface PatchChange {
  target: string;
  kind: ChangeKind;
  text: string;
}

const KIND_PATTERNS: [RegExp, ChangeKind][] = [
  [/\b(mejora|aumenta|aument[oó]|sube|buff|buffe\w*|up)\b/i, "buff"],
  [/\b(reduce|reduce|baja|nerf|nerfe\w*|disminuye|down)\b/i, "nerf"],
  [/\b(nuevo|nueva|añad\w+|agreg\w+|new)\b/i, "new"],
  [/\b(arregl\w+|corrig\w+|fix|bug)\b/i, "fix"],
  [/\b(ajuste|ajusta|cambia|rework|rehace)\b/i, "adjust"],
];

const CHANGE_LABELS_ES: Record<ChangeKind, string> = {
  buff: "Mejora",
  nerf: "Ajuste a la baja",
  adjust: "Ajuste",
  new: "Nuevo",
  fix: "Corrección",
};

const CHANGE_LABELS_EN: Record<ChangeKind, string> = {
  buff: "Buff",
  nerf: "Nerf",
  adjust: "Adjust",
  new: "New",
  fix: "Fix",
};

export function changeLabel(kind: ChangeKind, lang: "es" | "en" = "es"): string {
  return (lang === "es" ? CHANGE_LABELS_ES : CHANGE_LABELS_EN)[kind];
}

function detectKind(text: string): ChangeKind {
  for (const [pattern, kind] of KIND_PATTERNS) {
    if (pattern.test(text)) return kind;
  }
  return "adjust";
}

/**
 * Separa líneas tipo "Jinx: +5 de daño" o "Nerfeado el escudo de Karma".
 * Devuelve una lista vacía si el texto no trae cambios con detalle.
 */
export function parsePatchChanges(summary: string): PatchChange[] {
  if (!summary) return [];

  const lines = summary
    .split(/\r?\n|;|•/)
    .map((line) => line.trim().replace(/^[-*]\s*/, ""))
    .filter((line) => line.length > 3);

  // Un párrafo suelto no es una lista de cambios: se muestra como texto, sin
  // repetirlo en el bloque de cambios.
  if (lines.length < 2 && !lines[0]?.includes(":")) return [];

  return lines
    .map((line) => {
      const colon = line.indexOf(":");
      const target = colon > 0 ? line.slice(0, colon).trim() : "";
      const text = colon > 0 ? line.slice(colon + 1).trim() : line;
      return {
        target: target.length > 24 ? "" : target,
        kind: detectKind(line),
        text,
      };
    })
    .filter((change) => change.text.length > 0)
    .slice(0, 12);
}

/** Cambios de un campeón concreto dentro del parche. */
export function changesForChampion(changes: PatchChange[], championName: string): PatchChange[] {
  const needle = championName.trim().toLowerCase();
  if (!needle) return [];
  return changes.filter(
    (change) =>
      change.target.toLowerCase() === needle || change.text.toLowerCase().includes(needle)
  );
}
