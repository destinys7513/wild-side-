import { useEffect } from "react";
import { supabase } from "@/lib/supabase";

const CONTENT_STAMP_KEY = "wildside_content_stamp";

async function fetchContentStamp(): Promise<string | null> {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("content")
    .select("updated_at")
    .order("updated_at", { ascending: false })
    .limit(1);

  if (error || !data || data.length === 0) return null;
  return (data[0] as { updated_at: string }).updated_at;
}

/**
 * Cuando el admin guarda un cambio de contenido, todos los navegadores abiertos
 * se recargan solos en la siguiente comprobación (cada 5 minutos).
 */
export function useUpdateChecker() {
  useEffect(() => {
    let mounted = true;

    async function checkForUpdates() {
      try {
        const stamp = await fetchContentStamp();
        if (!stamp || !mounted) return;

        const stored = localStorage.getItem(CONTENT_STAMP_KEY);
        if (!stored) {
          localStorage.setItem(CONTENT_STAMP_KEY, stamp);
          return;
        }

        if (stamp !== stored) {
          localStorage.setItem(CONTENT_STAMP_KEY, stamp);
          if (mounted) window.location.reload();
        }
      } catch (error) {
        console.error("[UpdateChecker] Error comprobando cambios de contenido:", error);
      }
    }

    checkForUpdates();

    const interval = setInterval(checkForUpdates, 5 * 60 * 1000);

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);
}

export function getCurrentVersion(): string | null {
  return localStorage.getItem(CONTENT_STAMP_KEY);
}

export function forceUpdate() {
  window.location.reload();
}
