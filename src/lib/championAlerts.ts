/**
 * Avisos de campeones seguidos: qué parches publicados tocan a esos campeones.
 * Se guardan las claves ya leídas para no repetir el mismo aviso.
 */
import type { Champion, Patch } from "./storage";
import { mentionsChampion, slugify } from "./text";

export interface ChampionAlert {
  key: string;
  patchId: number;
  version: string;
  date: string;
  title: string;
  summary: string;
  championName: string;
  championSlug: string;
  href: string;
}

export function alertKey(patchId: number, slug: string): string {
  return `${patchId}:${slug}`;
}

export function collectChampionAlerts(
  patches: Patch[],
  champions: Champion[],
  watched: string[],
  limit = 6
): ChampionAlert[] {
  if (watched.length === 0) return [];

  const bySlug = new Map(champions.map((champion) => [slugify(champion.name), champion]));
  const alerts: ChampionAlert[] = [];

  for (const patch of patches) {
    const haystack = `${patch.title} ${patch.summary}`;
    for (const slug of watched) {
      const champion = bySlug.get(slug);
      if (!champion) continue;
      if (!mentionsChampion(haystack, champion.name)) continue;

      alerts.push({
        key: alertKey(patch.id, slug),
        patchId: patch.id,
        version: patch.version,
        date: patch.date,
        title: patch.title,
        summary: patch.summary,
        championName: champion.name,
        championSlug: slug,
        href: `/actualizaciones?version=${patch.version}&campeon=${slug}`,
      });
    }
  }

  return alerts
    .sort((left, right) => right.date.localeCompare(left.date) || left.championName.localeCompare(right.championName))
    .slice(0, Math.max(1, limit));
}

export function unseenChampionAlerts(alerts: ChampionAlert[], seenKeys: string[]): ChampionAlert[] {
  const seen = new Set(seenKeys);
  return alerts.filter((alert) => !seen.has(alert.key));
}

export function appendSeenKeys(current: string[], keys: string[], max = 200): string[] {
  const merged = [...current];
  for (const key of keys) {
    if (!merged.includes(key)) merged.push(key);
  }
  return merged.slice(-max);
}
