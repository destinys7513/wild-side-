import { useEffect, useRef } from "react";
import { useLocation } from "wouter";

const STORAGE_KEY = "wr-hub-scroll";

function readPositions(): Record<string, number> {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "{}") as Record<string, number>;
  } catch {
    return {};
  }
}

function writePositions(positions: Record<string, number>) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(positions));
  } catch {
    /* almacenamiento no disponible: se ignora */
  }
}

/**
 * Recuerda dónde estaba el usuario en cada ruta: al volver a una lista se
 * recupera la posición y al entrar por primera vez se empieza arriba.
 */
export function ScrollMemory() {
  const [location] = useLocation();
  const scrollY = useRef(0);

  useEffect(() => {
    const onScroll = () => {
      scrollY.current = window.scrollY;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Guarda la posición de la página que se abandona.
  useEffect(() => {
    const path = location;
    return () => {
      const positions = readPositions();
      positions[path] = scrollY.current;
      writePositions(positions);
    };
  }, [location]);

  // Restaura la posición guardada de la ruta actual (0 si es nueva).
  useEffect(() => {
    const target = readPositions()[location] ?? 0;
    const html = document.documentElement;
    const previous = html.style.scrollBehavior;
    html.style.scrollBehavior = "auto";
    window.scrollTo(0, target);
    html.style.scrollBehavior = previous;
  }, [location]);

  return null;
}
