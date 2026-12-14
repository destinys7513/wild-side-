import { useCallback, useEffect, useRef, useState } from "react";
import { useAppAuth } from "@/contexts/AuthContext";
import { fetchChampions, fetchPatches } from "@/lib/content";
import { appendSeenKeys, collectChampionAlerts } from "@/lib/championAlerts";
import { useWatchlist } from "@/lib/watchlist";

export type NotificationKind = "patch";

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  description: string;
  href: string;
  createdAt: string;
}

function seenKey(username: string): string {
  return `wr-notif-seen:${username.toLowerCase()}`;
}

function alertKeysKey(username: string): string {
  return `wr-notif-alert-keys:${username.toLowerCase()}`;
}

function readSeenAlertKeys(username: string): string[] {
  try {
    const raw = localStorage.getItem(alertKeysKey(username));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((key): key is string => typeof key === "string") : [];
  } catch {
    return [];
  }
}

function readSeen(username: string): string {
  try {
    const key = seenKey(username);
    const stored = localStorage.getItem(key);
    if (stored) return stored;
    // Primera visita: no avisamos de todo el historial.
    const now = new Date().toISOString();
    localStorage.setItem(key, now);
    return now;
  } catch {
    return new Date().toISOString();
  }
}

/**
 * Avisos del hub: parches que tocan los campeones de tu lista de seguimiento.
 * Se calculan con datos que ya existen, sin tablas nuevas.
 */
export function useNotifications() {
  const { user } = useAppAuth();
  const { watchlist } = useWatchlist();
  const [items, setItems] = useState<AppNotification[]>([]);
  const shownAlertKeys = useRef<string[]>([]);

  useEffect(() => {
    if (!user) {
      setItems([]);
      return;
    }

    let active = true;
    const since = new Date(readSeen(user.username)).getTime();

    void Promise.all([fetchPatches(), fetchChampions()])
      .then(([patches, champions]) => {
        if (!active) return;

        const seenAlertKeys = readSeenAlertKeys(user.username);
        const alerts = collectChampionAlerts(patches, champions, watchlist, 8).filter(
          (alert) =>
            !seenAlertKeys.includes(alert.key) &&
            new Date(`${alert.date}T00:00:00`).getTime() > since
        );
        shownAlertKeys.current = alerts.map((alert) => alert.key);

        const found: AppNotification[] = alerts.map((alert) => ({
          id: `patch-${alert.key}`,
          kind: "patch",
          title: `Parche ${alert.version} toca a ${alert.championName}`,
          description: alert.title,
          href: alert.href,
          createdAt: `${alert.date}T00:00:00`,
        }));

        found.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setItems(found.slice(0, 8));
      })
      .catch(() => {
        if (active) setItems([]);
      });

    return () => {
      active = false;
    };
  }, [user, watchlist]);

  const markAllRead = useCallback(() => {
    if (!user) return;
    try {
      localStorage.setItem(seenKey(user.username), new Date().toISOString());
      const current = readSeenAlertKeys(user.username);
      localStorage.setItem(
        alertKeysKey(user.username),
        JSON.stringify(appendSeenKeys(current, shownAlertKeys.current))
      );
    } catch {
      /* se ignora */
    }
    setItems([]);
  }, [user]);

  return { items, unread: items.length, markAllRead };
}
