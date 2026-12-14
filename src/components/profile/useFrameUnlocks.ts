import { useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { takeFrameUnlocks } from "@/lib/profileStyle";

/**
 * Avisa de los marcos que se desbloquearon al subir de puntos.
 *
 * El registro se guarda en `localStorage`, así que el aviso sale una sola vez:
 * da igual si el usuario entra primero a su perfil o a la página de puntos.
 */
export function useFrameUnlockNotice(userId: string | undefined, points: number, ready: boolean) {
  const { toast } = useToast();

  useEffect(() => {
    if (!ready || !userId) return;

    const unlocked = takeFrameUnlocks(userId, points);
    if (unlocked.length === 0) return;

    const names = unlocked.map((frame) => frame.label).join(", ");
    toast({
      title:
        unlocked.length === 1
          ? `Marco desbloqueado: ${unlocked[0].label}`
          : `${unlocked.length} marcos desbloqueados`,
      description: `${names}. ${unlocked.length === 1 ? "Elígelo" : "Elígelos"} en Mi Perfil → Personaliza tu tarjeta.`,
    });
  }, [points, ready, toast, userId]);
}
