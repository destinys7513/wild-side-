import { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "wouter";
import {
  Swords, Menu, X, ChevronDown, PlusCircle, Check, Search, Bell, BookOpen, Users, Trophy,
  GitCompare, Languages,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { saveContribution } from "@/lib/auth";
import { useAppAuth } from "@/contexts/AuthContext";
import { usePatchNotification } from "@/hooks/usePatchNotification";
import { useNotifications } from "@/hooks/useNotifications";
import { authorColor, authorTint } from "@/lib/authorColors";
import { readLocalMedia } from "@/lib/profileMedia";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { withViewTransition } from "@/lib/viewTransition";

const navLinks: { key: MessageKey; href: string }[] = [
  { key: "nav.home", href: "/" },
  { key: "nav.updates", href: "/actualizaciones" },
  { key: "nav.calendar", href: "/calendario" },
  { key: "nav.points", href: "/puntos" },
];

const comunidadLinks: { key: MessageKey; href: string; icon: typeof BookOpen }[] = [
  { key: "nav.guides", href: "/guias", icon: BookOpen },
  { key: "nav.lfg", href: "/equipo", icon: Users },
  { key: "nav.tournaments", href: "/torneos", icon: Trophy },
];

const metaLinks: { key: MessageKey; href: string; icon?: typeof GitCompare }[] = [
  { key: "nav.champions", href: "/meta/campeones" },
  { key: "nav.items", href: "/meta/items" },
  { key: "nav.runes", href: "/meta/runas" },
  { key: "nav.compare", href: "/meta/comparar", icon: GitCompare },
];

export default function Navbar() {
  const { t, lang, setLang } = useI18n();
  const [location] = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [metaOpen, setMetaOpen] = useState(false);
  const [comunidadOpen, setComunidadOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [contribuirOpen, setContribuirOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const { user, profile } = useAppAuth();
  const { hasNewPatch } = usePatchNotification();
  const { items: notifications, unread, markAllRead } = useNotifications();
  const bellRef = useRef<HTMLDivElement>(null);

  const [form, setForm] = useState({
    tipo: "Estadística de campeón",
    titulo: "",
    descripcion: "",
    fecha: new Date().toISOString().slice(0, 10),
  });
  const [formError, setFormError] = useState("");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onContribute = () => setContribuirOpen(true);
    window.addEventListener("wr-open-contribute", onContribute);
    return () => window.removeEventListener("wr-open-contribute", onContribute);
  }, []);

  useEffect(() => {
    if (!notificationsOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!bellRef.current?.contains(event.target as Node)) setNotificationsOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [notificationsOpen]);

  useEffect(() => {
    if (!contribuirOpen) {
      setSubmitted(false);
      setFormError("");
    }
  }, [contribuirOpen]);

  async function handleSubmitContribuir() {
    setFormError("");
    if (!form.titulo.trim()) { setFormError(t("contribute.titleRequired")); return; }
    if (!form.descripcion.trim()) { setFormError(t("contribute.descRequired")); return; }

    const result = await saveContribution({
      title: form.titulo.trim(),
      description: form.descripcion.trim(),
      date: form.fecha,
      author: user?.username ?? t("contribute.anonymousName"),
      type: form.tipo,
    });

    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    setSubmitted(true);
    setForm({ tipo: "Estadística de campeón", titulo: "", descripcion: "", fecha: new Date().toISOString().slice(0, 10) });
    setTimeout(() => setContribuirOpen(false), 2200);
  }

  const loggedIn = !!user;
  const avatarUrl = profile?.avatarUrl ?? (user ? readLocalMedia(user.id).avatarUrl : null);
  const accent = user ? authorColor(user.username) : "#C7A6FF";

  const navItems = navLinks.map((link) => ({ ...link, label: t(link.key) }));
  const communityItems = comunidadLinks.map((link) => ({ ...link, label: t(link.key) }));
  const metaItems = metaLinks.map((link) => ({ ...link, label: t(link.key) }));
  const activeCommunity = comunidadLinks.some((link) => location === link.href);

  /** Cambia entre español e inglés desde cualquier página. */
  function toggleLanguage() {
    withViewTransition(() => setLang(lang === "es" ? "en" : "es"));
  }

  return (
    <>
      <header
        data-testid="navbar"
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          scrolled
            ? "bg-[#080F2A]/85 backdrop-blur-xl border-b border-white/10 shadow-[0_18px_40px_-30px_rgba(0,0,0,0.95)]"
            : "bg-[#080F2A]/55 backdrop-blur-md border-b border-white/[0.06]"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <Link href="/" data-testid="link-logo">
              <div className="flex items-center gap-2 cursor-pointer group">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#6E4BC8] to-[#46379A] shadow-[0_8px_20px_-10px_rgba(110,75,200,0.9)] flex items-center justify-center transition-all group-hover:from-[#8A63E8] group-hover:to-[#5A46C4] group-hover:shadow-[0_10px_26px_-8px_rgba(138,99,232,0.95)]">
                  <Swords className="w-4 h-4 text-white" />
                </div>
                <span className="text-white font-bold text-lg tracking-tight transition-colors group-hover:text-[#D9E2FF]">WR Hub</span>
              </div>
            </Link>

            <nav className="hidden md:flex items-center gap-1">
              {navItems.map((link) => (
                <Link key={link.href} href={link.href} data-testid={`link-${link.label.toLowerCase()}`}>
                  <span
                    data-active={location === link.href}
                    className={`nav-link relative px-3 py-2 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                      location === link.href
                        ? "text-white bg-white/[0.07]"
                        : "text-[#B9C6EE] hover:text-white hover:bg-white/5"
                    }`}
                  >
                    {link.label}
                    {link.href === "/actualizaciones" && hasNewPatch && (
                      <span
                        data-testid="badge-new-patch"
                        className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-red-500 ring-2 ring-[#080F2A]"
                      />
                    )}
                  </span>
                </Link>
              ))}
              <div className="relative" onMouseLeave={() => setComunidadOpen(false)}>
                <button
                  onMouseEnter={() => setComunidadOpen(true)}
                  onClick={() => setComunidadOpen((v) => !v)}
                  data-testid="button-comunidad-dropdown"
                  aria-expanded={comunidadOpen}
                  className={`nav-link flex items-center gap-1 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    activeCommunity
                      ? "text-white bg-white/[0.07]"
                      : "text-[#B9C6EE] hover:text-white hover:bg-white/5"
                  }`}
                >
                  {t("nav.community")}
                  <ChevronDown className={`w-4 h-4 transition-transform ${comunidadOpen ? "rotate-180" : ""}`} />
                </button>
                {comunidadOpen && (
                  /* Sin `.surface`: esa clase fija `position: relative` y el menú
                     entraría en el flujo de la fila, empujando los demás enlaces. */
                  <div className="absolute top-full left-0 z-50 w-52 pt-1">
                    <div className="overflow-hidden rounded-lg border border-white/10 bg-[#101A38] shadow-[0_24px_60px_-24px_rgba(0,0,0,0.9)]">
                    {communityItems.map((link) => (
                      <Link key={link.href} href={link.href} data-testid={`link-comunidad-${link.label.toLowerCase().replace(/\s+/g, "-")}`}>
                        <span
                          className={`flex items-center gap-2 px-4 py-2.5 text-sm transition-colors cursor-pointer ${
                            location === link.href
                              ? "bg-white/10 text-white"
                              : "text-[#B9C6EE] hover:text-white hover:bg-white/10"
                          }`}
                          onClick={() => setComunidadOpen(false)}
                        >
                          <link.icon className="h-4 w-4 text-[#9FAEDC]" />
                          {link.label}
                        </span>
                      </Link>
                    ))}
                    </div>
                  </div>
                )}
              </div>
              <div className="relative" onMouseLeave={() => setMetaOpen(false)}>
                <button
                  onMouseEnter={() => setMetaOpen(true)}
                  onClick={() => setMetaOpen((v) => !v)}
                  data-testid="button-meta-dropdown"
                  className={`nav-link flex items-center gap-1 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    location.startsWith("/meta")
                      ? "text-white bg-white/[0.07]"
                      : "text-[#B9C6EE] hover:text-white hover:bg-white/5"
                  }`}
                >
                  {t("nav.meta")}
                  <ChevronDown className={`w-4 h-4 transition-transform ${metaOpen ? "rotate-180" : ""}`} />
                </button>
                {metaOpen && (
                  <div className="absolute top-full left-0 z-50 w-40 pt-1">
                    <div className="overflow-hidden rounded-lg border border-white/10 bg-[#101A38] shadow-[0_24px_60px_-24px_rgba(0,0,0,0.9)]">
                    {metaItems.map((link) => (
                      <Link key={link.href} href={link.href} data-testid={`link-meta-${link.label.toLowerCase()}`}>
                        <span
                          className="block px-4 py-2.5 text-sm text-[#B9C6EE] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                          onClick={() => setMetaOpen(false)}
                        >
                          {link.label}
                        </span>
                      </Link>
                    ))}
                    </div>
                  </div>
                )}
              </div>
            </nav>

            <div className="hidden md:flex items-center gap-2">
              <button
                type="button"
                onClick={toggleLanguage}
                title={`${t("nav.language")}: ${lang === "es" ? "Español" : "English"}`}
                aria-label={`${t("nav.language")}: ${lang === "es" ? "Español" : "English"}`}
                data-testid="button-language"
                className="flex items-center gap-1.5 rounded-md border border-white/10 px-2.5 py-1.5 text-[#B9C6EE] transition-colors hover:bg-white/5 hover:text-white"
              >
                <Languages className="w-4 h-4" />
                <span className="text-[11px] font-semibold uppercase">{lang}</span>
              </button>
              <button
                onClick={() => window.dispatchEvent(new Event("wr-open-search"))}
                title={`${t("nav.search")} (Ctrl+K)`}
                data-testid="button-search"
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-md text-[#B9C6EE] hover:text-white hover:bg-white/5 border border-white/10 transition-colors"
              >
                <Search className="w-4 h-4" />
                <span className="text-xs hidden lg:inline">{t("nav.search")}</span>
                <kbd className="hidden lg:inline text-[10px] px-1.5 py-0.5 rounded bg-white/5 border border-white/10">Ctrl K</kbd>
              </button>
                              <div ref={bellRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotificationsOpen((value) => !value);
                  }}
                  aria-label={`${t("nav.notifications")}${unread > 0 ? ` (${t("nav.unreadCount", { count: unread })})` : ""}`}
                  aria-expanded={notificationsOpen}
                  data-testid="button-notificaciones"
                  className="relative flex h-9 w-9 items-center justify-center rounded-md border border-white/10 text-[#B9C6EE] transition-colors hover:bg-white/5 hover:text-white"
                >
                  <Bell className="h-4 w-4" />
                  {unread > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white ring-2 ring-[#080F2A]">
                      {unread > 9 ? "9+" : unread}
                    </span>
                  )}
                </button>

                {notificationsOpen && (
                  <div className="absolute right-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-white/10 bg-[#0B142E] shadow-[0_24px_60px_-24px_rgba(0,0,0,0.9)]">
                    <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-2.5">
                      <span className="text-sm font-semibold text-white">{t("nav.alerts")}</span>
                      {unread > 0 && (
                        <button
                          type="button"
                          onClick={markAllRead}
                          className="text-[11px] text-primary transition-colors hover:underline"
                        >
                          {t("nav.markRead")}
                        </button>
                      )}
                    </div>
                    {notifications.length === 0 ? (
                      <p className="px-4 py-6 text-center text-xs leading-relaxed text-[#95A4D2]">
                        {loggedIn ? t("nav.noAlerts") : t("nav.loginForAlerts")}
                      </p>
                    ) : (
                      <ul className="max-h-80 divide-y divide-white/[0.06] overflow-y-auto">
                        {notifications.map((item) => (
                          <li key={item.id}>
                            <Link href={item.href}>
                              <span
                                onClick={() => setNotificationsOpen(false)}
                                className="flex cursor-pointer gap-3 px-4 py-3 transition-colors hover:bg-white/[0.05]"
                              >
                                <span className="mt-0.5 flex h-7 w-7 flex-none items-center justify-center rounded-lg bg-white/[0.06] text-[#C7A6FF] ring-1 ring-white/10">
                                  <Trophy className="h-3.5 w-3.5" />
                                </span>
                                <span className="min-w-0">
                                  <span className="block truncate text-xs font-semibold text-white">{item.title}</span>
                                  <span className="mt-0.5 block truncate text-[11px] text-[#9FAEDC]">{item.description}</span>
                                </span>
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setContribuirOpen(true)}
                data-testid="button-contribuir"
                className="sheen border-primary text-primary hover:bg-primary hover:text-white transition-all"
              >
                <PlusCircle className="w-4 h-4 lg:mr-1" />
                <span className="hidden lg:inline">{t("nav.contribute")}</span>
              </Button>
              {loggedIn ? (
                <Link href="/perfil" data-testid="link-perfil">
                  <span className="flex cursor-pointer items-center gap-2 rounded-full border border-white/10 py-1 pl-1 pr-2.5 transition-colors hover:bg-white/5">
                    <span
                      className="flex h-7 w-7 items-center justify-center overflow-hidden rounded-full text-[11px] font-bold uppercase ring-1 ring-white/10"
                      style={{ background: avatarUrl ? "#0B142E" : authorTint(user!.username), color: accent }}
                    >
                      {avatarUrl ? (
                        <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        user!.username.slice(0, 1)
                      )}
                    </span>
                    <span className="hidden max-w-[7rem] truncate text-xs font-medium text-[#D9E2FF] lg:inline">
                      {user!.username}
                    </span>
                  </span>
                </Link>
              ) : (
                <Link href="/login" data-testid="link-login">
                  <Button size="sm" className="sheen bg-primary hover:bg-primary/90 text-white shadow-[0_10px_28px_-14px_rgba(124,92,214,0.95)]">
                    {t("nav.login")}
                  </Button>
                </Link>
              )}
            </div>

            <button
              className="md:hidden p-2 text-[#B9C6EE] hover:text-white transition-colors"
              onClick={() => setMobileOpen(!mobileOpen)}
              data-testid="button-mobile-menu"
            >
              {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="md:hidden max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain bg-[#080F2A]/98 backdrop-blur-xl border-t border-white/10 px-4 py-4 space-y-1">
            {navItems.map((link) => (
              <Link key={link.href} href={link.href} data-testid={`mobile-link-${link.label.toLowerCase()}`}>
                <span
                  data-active={location === link.href}
                  className={`nav-link relative block rounded-md px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${
                    location === link.href
                      ? "bg-white/[0.07] text-white"
                      : "text-[#B9C6EE] hover:bg-white/5 hover:text-white"
                  }`}
                  onClick={() => setMobileOpen(false)}
                >
                  {link.label}
                  {link.href === "/actualizaciones" && hasNewPatch && (
                    <span className="absolute top-2.5 right-3 w-2 h-2 rounded-full bg-red-500" />
                  )}
                </span>
              </Link>
            ))}
            <div className="pl-3 text-xs text-[#9FAEDC] uppercase tracking-wider pt-2 pb-1">{t("nav.community")}</div>
            {communityItems.map((link) => (
              <Link key={link.href} href={link.href} data-testid={`mobile-link-${link.label.toLowerCase().replace(/\s+/g, "-")}`}>
                <span
                  data-active={location === link.href}
                  className={`nav-link relative flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${
                    location === link.href
                      ? "bg-white/[0.07] text-white"
                      : "text-[#B9C6EE] hover:bg-white/5 hover:text-white"
                  }`}
                  onClick={() => setMobileOpen(false)}
                >
                  <link.icon className="h-4 w-4 text-[#9FAEDC]" />
                  {link.label}
                </span>
              </Link>
            ))}
            <div className="pl-3 text-xs text-[#9FAEDC] uppercase tracking-wider pt-2 pb-1">{t("nav.meta")}</div>
            {metaItems.map((link) => (
              <Link key={link.href} href={link.href} data-testid={`mobile-link-meta-${link.label.toLowerCase()}`}>
                <span
                  data-active={location === link.href}
                  className={`nav-link relative block rounded-md px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${
                    location === link.href
                      ? "bg-white/[0.07] text-white"
                      : "text-[#B9C6EE] hover:bg-white/5 hover:text-white"
                  }`}
                  onClick={() => setMobileOpen(false)}
                >
                  {link.label}
                </span>
              </Link>
            ))}
            <div className="pt-2 flex flex-col gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => { setContribuirOpen(true); setMobileOpen(false); }}
                className="border-primary text-primary w-full"
              >
                <PlusCircle className="w-4 h-4 mr-1" />
                {t("nav.contribute")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={toggleLanguage}
                className="border-white/15 text-[#C7D3F5] w-full"
              >
                <Languages className="w-4 h-4 mr-1" />
                {t("nav.language")}: {lang === "es" ? "Español" : "English"}
              </Button>
              {loggedIn ? (
                <Link href="/perfil">
                  <Button size="sm" className="bg-primary text-white w-full" onClick={() => setMobileOpen(false)}>
                    {user!.username}
                  </Button>
                </Link>
              ) : (
                <Link href="/login">
                  <Button size="sm" className="bg-primary text-white w-full" onClick={() => setMobileOpen(false)}>
                    {t("nav.login")}
                  </Button>
                </Link>
              )}
            </div>
          </div>
        )}
      </header>

      <Dialog open={contribuirOpen} onOpenChange={setContribuirOpen}>
        <DialogContent className="surface border-white/10 text-white max-w-md">
          <DialogHeader>
            <DialogTitle className="text-white text-xl">{t("contribute.title")}</DialogTitle>
          </DialogHeader>
          {submitted ? (
            <div className="text-center py-10">
              <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-4">
                <Check className="w-8 h-8 text-green-400" />
              </div>
              <p className="text-white font-semibold text-lg">{t("contribute.sent")}</p>
              <p className="text-[#9FAEDC] text-sm mt-1">{t("contribute.sentHint")}</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-[#B9C6EE] mb-1.5">{t("common.type")}</label>
                <select
                  data-testid="select-contribuir-tipo"
                  value={form.tipo}
                  onChange={(e) => setForm({ ...form, tipo: e.target.value })}
                  className="w-full bg-[#080F2A] border border-white/10 rounded-md px-3 py-2 text-white text-sm focus:outline-none focus:border-primary/50"
                >
                  <option value="Estadística de campeón">{t("contribute.optChampionStats")}</option>
                  <option value="Equipamiento recomendado">{t("contribute.optBuild")}</option>
                  <option value="Datamine / Información filtrada">{t("contribute.optDatamine")}</option>
                  <option value="Corrección de datos">{t("contribute.optFix")}</option>
                  <option value="Parche">{t("contribute.optPatch")}</option>
                  <option value="Evento">{t("contribute.optEvent")}</option>
                  <option value="Otro">{t("contribute.optOther")}</option>
                </select>
              </div>
              <div>
                <label className="block text-sm text-[#B9C6EE] mb-1.5">{t("contribute.fieldTitle")}</label>
                <Input
                  data-testid="input-contribuir-titulo"
                  value={form.titulo}
                  onChange={(e) => setForm({ ...form, titulo: e.target.value })}
                  className="bg-[#080F2A] border-white/10 text-white"
                  placeholder={t("contribute.titlePlaceholder")}
                />
              </div>
              <div>
                <label className="block text-sm text-[#B9C6EE] mb-1.5">{t("contribute.fieldDescription")}</label>
                <Textarea
                  data-testid="input-contribuir-descripcion"
                  value={form.descripcion}
                  onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
                  className="bg-[#080F2A] border-white/10 text-white resize-none"
                  rows={4}
                  placeholder={t("contribute.descPlaceholder")}
                />
              </div>
              <div>
                <label className="block text-sm text-[#B9C6EE] mb-1.5">{t("contribute.fieldDate")}</label>
                <Input
                  data-testid="input-contribuir-fecha"
                  type="date"
                  value={form.fecha}
                  onChange={(e) => setForm({ ...form, fecha: e.target.value })}
                  className="bg-[#080F2A] border-white/10 text-white"
                />
              </div>
              {formError && (
                <p className="text-red-400 text-xs">{formError}</p>
              )}
              <Button
                data-testid="button-contribuir-submit"
                className="w-full bg-primary hover:bg-primary/90"
                onClick={handleSubmitContribuir}
              >
                {t("contribute.send")}
              </Button>
              {!loggedIn && (
                <p className="text-center text-[#8E9DCB] text-xs">{t("contribute.anonymous")}</p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
