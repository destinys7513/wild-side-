import { useEffect, useMemo, useState } from "react";
import { Sparkles } from "lucide-react";
import { NIVELES } from "@/lib/levels";
import { ACCENT_SWATCHES } from "@/lib/profileStyle";

const SEEN_PREFIX = "wr-level-seen:v1";

function levelIndex(points: number): number {
  const total = Number.isNaN(points) ? 0 : Math.max(0, points);
  const index = NIVELES.findIndex((level) => total < level.max);
  return index === -1 ? NIVELES.length - 1 : index;
}

/**
 * Celebración discreta la primera vez que se abre el perfil tras subir de nivel.
 * Se recuerda en `localStorage` para no repetirla en cada visita.
 */
export default function LevelUpSplash({ username, points }: { username: string; points: number }) {
  const [level, setLevel] = useState<string | null>(null);
  const current = useMemo(() => levelIndex(points), [points]);
  const key = `${SEEN_PREFIX}:${username.toLowerCase()}`;

  useEffect(() => {
    if (!username) return;
    try {
      const stored = window.localStorage.getItem(key);
      if (stored === null) {
        window.localStorage.setItem(key, String(current));
        return;
      }
      const seen = Number(stored);
      if (Number.isFinite(seen) && current > seen) {
        setLevel(NIVELES[current]?.name ?? null);
        window.localStorage.setItem(key, String(current));
      }
    } catch {
      /* almacenamiento bloqueado: no hay celebración */
    }
  }, [current, key, username]);

  useEffect(() => {
    if (!level) return;
    const timer = window.setTimeout(() => setLevel(null), 4200);
    return () => window.clearTimeout(timer);
  }, [level]);

  if (!level) return null;

  // Confeti determinista: mismas piezas en cada render, sin `Math.random`.
  const pieces = Array.from({ length: 28 }, (_, index) => {
    const left = (index * 37) % 100;
    const drift = ((index % 7) - 3) * 26;
    const delay = (index % 9) * 0.12;
    const duration = 2.4 + ((index * 13) % 14) / 10;
    return {
      left,
      drift,
      delay,
      duration,
      color: ACCENT_SWATCHES[index % ACCENT_SWATCHES.length],
      size: 6 + (index % 4) * 2,
    };
  });

  return (
    <div
      className="pointer-events-none fixed inset-0 z-[95] overflow-hidden"
      role="status"
      aria-live="polite"
      data-testid="level-up-splash"
    >
      {pieces.map((piece, index) => (
        <span
          key={index}
          aria-hidden="true"
          className="pl-confetti-piece absolute top-0 rounded-[2px]"
          style={
            {
              left: `${piece.left}%`,
              width: piece.size,
              height: piece.size * 1.6,
              background: piece.color,
              animationDelay: `${piece.delay}s`,
              "--pl-drift": `${piece.drift}px`,
              "--pl-fall": `${piece.duration}s`,
            } as React.CSSProperties
          }
        />
      ))}

      <div className="absolute left-1/2 top-1/3 -translate-x-1/2 -translate-y-1/2">
        <div className="fade-up flex items-center gap-3 rounded-2xl border border-white/15 bg-[#0B142E]/90 px-6 py-4 shadow-2xl backdrop-blur">
          <Sparkles className="h-6 w-6 text-[#C7A6FF]" />
          <div>
            <p className="text-sm font-semibold text-white">¡Subiste de nivel!</p>
            <p className="text-xs text-[#9FAEDC]">
              Ahora eres <span className="font-semibold text-[#C7A6FF]">{level}</span> · revisa los marcos nuevos.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
