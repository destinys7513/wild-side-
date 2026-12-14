import { Link } from "wouter";
import { BookOpen, Swords, Trophy, Users } from "lucide-react";
import { useI18n, type MessageKey } from "@/lib/i18n";

const navigation: { key: MessageKey; href: string }[] = [
  { key: "nav.home", href: "/" },
  { key: "nav.updates", href: "/actualizaciones" },
  { key: "nav.calendar", href: "/calendario" },
  { key: "footer.points", href: "/puntos" },
];

const meta: { key: MessageKey; href: string }[] = [
  { key: "nav.champions", href: "/meta/campeones" },
  { key: "nav.items", href: "/meta/items" },
  { key: "nav.runes", href: "/meta/runas" },
  { key: "nav.compare", href: "/meta/comparar" },
];

const community: { key: MessageKey; href: string; icon: typeof BookOpen }[] = [
  { key: "nav.guides", href: "/guias", icon: BookOpen },
  { key: "nav.lfg", href: "/equipo", icon: Users },
  { key: "nav.tournaments", href: "/torneos", icon: Trophy },
];

export default function Footer() {
  const { t } = useI18n();

  return (
    <footer className="relative mt-16 border-t border-white/[0.07] bg-[#050A1B]/70 pt-12 pb-6">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#A78BFA]/45 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 -top-24 h-24 bg-[radial-gradient(ellipse_at_50%_100%,rgba(124,92,214,0.18),transparent_70%)]" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-10">
          <div className="md:col-span-1">
            <div className="flex items-center gap-2 mb-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#6E4BC8] to-[#46379A] ring-1 ring-white/10 shadow-[0_10px_24px_-14px_rgba(124,92,214,0.9)]">
                <Swords className="w-4 h-4 text-white" />
              </div>
              <span className="text-white font-bold text-lg">WR Hub</span>
            </div>
            <p className="text-[#9FAEDC] text-sm leading-relaxed">{t("footer.tagline")}</p>
          </div>

          <div>
            <h4 className="label mb-3">{t("footer.navigation")}</h4>
            <ul className="space-y-2">
              {navigation.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} data-testid={`footer-link-${link.href.replace(/\//g, "-") || "-home"}`}>
                    <span className="text-[#9FAEDC] hover:text-white text-sm transition-colors cursor-pointer">
                      {t(link.key)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="label mb-3">{t("footer.meta")}</h4>
            <ul className="space-y-2">
              {meta.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} data-testid={`footer-link-${link.href.replace(/\//g, "-")}`}>
                    <span className="text-[#9FAEDC] hover:text-white text-sm transition-colors cursor-pointer">
                      {t(link.key)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="label mb-3">{t("footer.community")}</h4>
            <ul className="space-y-2">
              {community.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} data-testid={`footer-link-${link.href.replace(/\//g, "-")}`}>
                    <span className="flex cursor-pointer items-center gap-2 text-sm text-[#9FAEDC] transition-colors hover:text-white">
                      <link.icon className="h-4 w-4" />
                      {t(link.key)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="border-t border-white/5 pt-6 space-y-3">
          <p className="text-[#8593BF] text-xs text-center max-w-3xl mx-auto leading-relaxed">
            {t("footer.legal")}
          </p>
          <div className="flex flex-col sm:flex-row justify-between items-center gap-2">
            <p className="text-[#8E9DCB] text-xs">{t("footer.rights")}</p>
            <p className="text-[#8593BF] text-xs">{t("footer.notAffiliated")}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
