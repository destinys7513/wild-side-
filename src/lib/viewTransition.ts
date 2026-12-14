/**
 * View Transitions para los cambios de estado que controlamos nosotros
 * (densidad, idioma, filtros, pestañas). La navegación de rutas la sigue
 * animando `.page-enter`: envolver el router necesitaría interceptar el
 * historial y rompería los enlaces.
 */
import { flushSync } from "react-dom";

type DocWithTransitions = Document & {
  startViewTransition?: (callback: () => void | Promise<void>) => { finished: Promise<void> };
};

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true
  );
}

export function withViewTransition(update: () => void) {
  const doc = (typeof document === "undefined" ? null : document) as DocWithTransitions | null;
  if (!doc?.startViewTransition || prefersReducedMotion()) {
    update();
    return;
  }

  doc.startViewTransition(() => {
    // `flushSync` deja el DOM pintado antes de que el navegador tome la
    // instantánea nueva; sin él la transición se queda en el estado anterior.
    flushSync(update);
  });
}
