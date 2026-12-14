import type { LucideIcon } from "lucide-react";

/**
 * Línea de etiquetas del perfil (rango, nivel, admin).
 *
 * Antes eran píldoras de color con fondo y borde que competían con el nombre y
 * tapaban el banner. Ahora es una sola línea pequeña: icono de color y texto
 * neutro, separados por puntos. El admin conserva su color porque es el único
 * distintivo de moderación que no se puede quitar.
 */

export type ProfileBadgeTone = "rank" | "level" | "admin";

export type ProfileBadge = {
  icon: LucideIcon;
  label: string;
  tone?: ProfileBadgeTone;
};

const ICON_TONES: Record<ProfileBadgeTone, string> = {
  rank: "text-teal-400",
  level: "text-[#C7A6FF]",
  admin: "text-yellow-400",
};

export default function ProfileBadges({ items }: { items: ProfileBadge[] }) {
  const visible = items.filter((item) => item.label.trim().length > 0);
  if (visible.length === 0) return null;

  return (
    <div
      className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium text-[#B9C6EE]"
      data-testid="profile-badges"
    >
      {visible.map((item, index) => (
        <span key={`${item.label}-${index}`} className="inline-flex items-center gap-1">
          {index > 0 && <span aria-hidden="true" className="mr-1.5 h-1 w-1 rounded-full bg-[#5A6890]" />}
          <item.icon className={`h-3.5 w-3.5 ${ICON_TONES[item.tone ?? "level"]}`} />
          <span className={item.tone === "admin" ? ICON_TONES.admin : undefined}>{item.label}</span>
        </span>
      ))}
    </div>
  );
}
