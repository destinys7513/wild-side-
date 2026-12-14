import type { CSSProperties } from "react";
import { useI18n } from "@/lib/i18n";
import { rankAt, rankRarityLabel } from "@/lib/levels";
import { withAlpha } from "@/lib/profileStyle";
import RankEmblem from "./RankEmblem";
import RankTitle from "./RankTitle";

/**
 * Distintivo de rango del hub.
 *
 * Lleva la insignia del rango, el nombre con el color y el movimiento de su
 * rareza y, si se pide, el nombre de la rareza. Es un solo componente para
 * todas las pantallas, así el tablón, el perfil y la tienda no pintan cuatro
 * versiones distintas del mismo distintivo.
 */
export default function RankBadge({
  points,
  size = "sm",
  showRarity = false,
  className = "",
}: {
  points: number;
  size?: "xs" | "sm" | "md";
  /** Añade el nombre de la rareza junto al del rango. */
  showRarity?: boolean;
  className?: string;
}) {
  const { lang } = useI18n();
  const rank = rankAt(points);
  const spell = rank.rarity === "mitico";
  const glow = rank.rarity === "epico" || rank.rarity === "legendario";

  const sizes: Record<"xs" | "sm" | "md", string> = {
    xs: "gap-1 px-2 py-0.5 text-[10px]",
    sm: "gap-1.5 px-2.5 py-0.5 text-xs",
    md: "gap-2 px-3 py-1 text-sm",
  };

  const emblems: Record<"xs" | "sm" | "md", string> = {
    xs: "h-3 w-3",
    sm: "h-3.5 w-3.5",
    md: "h-4 w-4",
  };

  const style: CSSProperties = spell
    ? {
        background: "linear-gradient(120deg, #0A0614, #1B1030)",
        borderColor: withAlpha(rank.color2, 0.55),
      }
    : {
        background: `linear-gradient(120deg, ${withAlpha(rank.color, 0.26)}, ${withAlpha(rank.color2, 0.16)})`,
        borderColor: withAlpha(rank.color, 0.45),
        boxShadow: glow ? `0 0 20px -12px ${withAlpha(rank.color, 0.95)}` : undefined,
      };

  return (
    <span
      data-testid={`rank-badge-${rank.id}`}
      className={`inline-flex items-center rounded-full border font-semibold ${sizes[size]} ${
        spell ? "rank-spell" : ""
      } ${className}`}
      style={style}
    >
      <RankEmblem
        id={rank.id}
        className={`${emblems[size]} flex-none`}
        style={spell ? { color: "#E9D5FF" } : { color: rank.color }}
      />
      <RankTitle rank={rank} />
      {showRarity && <span className="text-white/45">· {rankRarityLabel(rank, lang)}</span>}
    </span>
  );
}
