import type { SVGProps } from "react";

/**
 * Insignia de rango.
 *
 * Trazos geométricos, un solo color y trazo grueso: cada rango se reconoce de
 * un vistazo sin parecer un avatar de juego. Se dibujan en SVG y no como
 * imagen para que hereden el color del rango y pesen casi nada.
 */
const TRAZOS: Record<string, readonly string[]> = {
  // Un solo galón: el primer escalón.
  recluta: ["M7 11.5 12 6.5l5 5", "M7 17.5h10"],
  // Dos galones: ya va en pareja con el grupo.
  integrante: ["M6.5 10 12 4.5 17.5 10", "M6.5 16.5 12 11 17.5 16.5"],
  // Tres barras que suben: aporta al hub.
  colaborador: ["M7 18.5v-5", "M12 18.5v-9.5", "M17 18.5v-7"],
  // Estrella de cuatro puntas: tiene recorrido.
  veterano: ["M12 3.5 14.4 9.6 20.5 12l-6.1 2.4L12 20.5 9.6 14.4 3.5 12l6.1-2.4Z"],
  // Columna con basa y capitel: sostiene la comunidad.
  pilar: ["M8 4.5h8", "M9.75 4.5v15", "M14.25 4.5v15", "M8 19.5h8"],
  // Escudo: cuida del hub.
  guardian: ["M12 3.5 19 6v6.1c0 4.3-2.9 7-7 8.4-4.1-1.4-7-4.1-7-8.4V6Z"],
  // Corona sobria: el nombre ya suena.
  leyenda: ["M4.5 18h15", "M5.8 15.4 4.5 8l4.3 3.2L12 5.5l3.2 5.7L19.5 8l-1.3 7.4"],
  // Luna en conjuro negro.
  eclipse: ["M15.2 3.6a8.6 8.6 0 1 0 5.2 11.2 6.8 6.8 0 0 1-5.2-11.2Z"],
  // Sol naciente: el techo del hub.
  aurora: ["M3.5 18h17", "M7 18a5 5 0 0 1 10 0", "M12 5v2.5", "M5.6 8.4 7.4 10.2", "M18.4 8.4 16.6 10.2"],
};

export default function RankEmblem({
  id,
  className = "",
  strokeWidth = 2.1,
  ...rest
}: { id: string; strokeWidth?: number } & Omit<SVGProps<SVGSVGElement>, "id">) {
  const trazos = TRAZOS[id] ?? TRAZOS.recluta;

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {trazos.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
