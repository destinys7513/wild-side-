import type { CSSProperties } from "react";
import { useI18n } from "@/lib/i18n";
import type { RankOption } from "@/lib/levels";

/**
 * Nombre del rango con el color de su rareza y el movimiento de su rareza.
 *
 * Los dos tonos del rango viajan como variables CSS (`--rank-c1`, `--rank-c2`)
 * para no repetir nueve degradados en la hoja de estilos. El movimiento lo
 * pone `.rank-title--<rareza>` en `index.css`.
 */
export default function RankTitle({
  rank,
  className = "",
}: {
  rank: RankOption;
  className?: string;
}) {
  const { lang } = useI18n();
  const label = lang === "en" ? rank.nameEn : rank.name;
  const style = { "--rank-c1": rank.color, "--rank-c2": rank.color2 } as CSSProperties;

  return (
    <span className={`rank-title rank-title--${rank.rarity} ${className}`} style={style}>
      {label}
    </span>
  );
}
