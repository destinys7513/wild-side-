import { Link, useLocation } from "wouter";
import { Bell, CalendarDays, Home, Swords } from "lucide-react";
import { useI18n, type MessageKey } from "@/lib/i18n";

const TABS: { key: MessageKey; href: string; Icon: typeof Home }[] = [
  { key: "nav.home", href: "/", Icon: Home },
  { key: "nav.updates", href: "/actualizaciones", Icon: Bell },
  { key: "nav.champions", href: "/meta/campeones", Icon: Swords },
  { key: "nav.calendar", href: "/calendario", Icon: CalendarDays },
];

/**
 * Barra de accesos para el pulgar. Solo se muestra en móvil: en escritorio
 * el menú de la cabecera ya está siempre a la vista.
 */
export default function MobileTabBar() {
  const [location] = useLocation();
  const { t } = useI18n();

  return (
    <nav
      data-testid="mobile-tabbar"
      aria-label={t("nav.menu")}
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-white/10 bg-[#080F2A]/95 backdrop-blur-xl md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="mx-auto grid max-w-md grid-cols-4">
        {TABS.map(({ key, href, Icon }) => {
          const activo = location === href || (href !== "/" && location.startsWith(href));
          return (
            <Link key={href} href={href} data-testid={`tab-${href}`}>
              <span
                data-active={activo}
                className={`flex cursor-pointer flex-col items-center gap-1 px-1 pb-2 pt-2.5 text-[11px] font-medium transition-colors ${
                  activo ? "text-white" : "text-[#93A2D0] active:text-white"
                }`}
              >
                <Icon className={`h-5 w-5 ${activo ? "text-primary" : ""}`} />
                <span className="truncate">{t(key)}</span>
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
