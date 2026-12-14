import { useEffect, useState } from "react";
import { Link } from "wouter";
import {
  Clock, Copy, ExternalLink, MapPin, MessageCircle, Plus, Send, Shield, Swords, Users, X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/visual/Decor";
import { setPageMeta } from "@/lib/seo";
import { useAppAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { getProfile } from "@/lib/auth";
import { authorColor, authorTint } from "@/lib/authorColors";
import { parseDiscord, readLocalDiscord } from "@/lib/discord";
import {
  closeLfgPost, createLfgPost, fetchLfgContacts, fetchLfgPosts, LFG_LIMITS, LFG_ROLES, LFG_SERVIDORES,
  type LfgContact, type LfgPost,
} from "@/lib/lfg";
import { roleName } from "@/lib/gameTerms";
import { useI18n } from "@/lib/i18n";

const EMPTY_FORM = { servidor: "EUW", rango: "", rol: "Relleno", horario: "", mensaje: "" };

/** Botón de contacto: el enlace abre el perfil y el nombre se copia. */
function ContactButton({ discord }: { discord: string | null }) {
  const { t } = useI18n();
  const { toast } = useToast();
  const contact = parseDiscord(discord);

  if (!contact) {
    return <span className="text-[11px] text-[#8593BF]">{t("lfg.noContact")}</span>;
  }

  const shell =
    "inline-flex items-center gap-1 rounded-full border border-[#5865F2]/45 bg-[#5865F2]/15 px-2.5 py-1 text-[11px] font-medium text-[#C7D3F5] transition-colors hover:bg-[#5865F2]/25 hover:text-white";

  if (contact.kind === "link") {
    return (
      <a href={contact.url} target="_blank" rel="noopener noreferrer" className={shell} data-testid="lfg-discord-link">
        <ExternalLink className="h-3 w-3" />
        {t("lfg.openDiscord")}
      </a>
    );
  }

  return (
    <button
      type="button"
      data-testid="lfg-discord-copy"
      aria-label={`${t("lfg.copyDiscord")}: ${contact.handle}`}
      onClick={() => {
        const copy = navigator.clipboard?.writeText(contact.handle);
        if (!copy) {
          toast({ title: t("lfg.copyFailed"), variant: "destructive" });
          return;
        }
        void copy
          .then(() => toast({ title: t("lfg.discordCopied"), description: t("lfg.discordCopiedHint") }))
          .catch(() => toast({ title: t("lfg.copyFailed"), variant: "destructive" }));
      }}
      className={shell}
    >
      <Copy className="h-3 w-3" />
      {contact.handle}
    </button>
  );
}

/** Tablón "busco equipo": publica qué necesitas y cierra cuando ya no aplica. */
export default function Equipo() {
  const { t, lang } = useI18n();
  const locale = lang === "es" ? "es-ES" : "en-GB";

  useEffect(() => {
    setPageMeta(t("lfg.seoTitle"), t("lfg.seoDesc"));
  }, [lang, t]);

  const { user, isAdmin } = useAppAuth();
  const { toast } = useToast();
  const [posts, setPosts] = useState<LfgPost[]>([]);
  const [contacts, setContacts] = useState<Map<string, LfgContact>>(new Map());
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState("");
  /** Contacto propio: sin él no hay acceso al tablón. */
  const [myDiscord, setMyDiscord] = useState<string | null>(null);
  const [checkingAccess, setCheckingAccess] = useState(true);

  const userId = user?.id ?? null;
  const hasAccess = Boolean(userId) && Boolean(parseDiscord(myDiscord));

  // Primero se mira si la cuenta tiene Discord: el tablón no se abre sin él.
  useEffect(() => {
    let active = true;
    setCheckingAccess(true);

    if (!userId) {
      setMyDiscord(null);
      setCheckingAccess(false);
      setLoading(false);
      return;
    }

    void getProfile(userId)
      .then((profile) => {
        if (!active) return;
        setMyDiscord(profile?.discord ?? readLocalDiscord(userId));
      })
      .catch(() => {
        if (active) setMyDiscord(readLocalDiscord(userId));
      })
      .finally(() => {
        if (active) setCheckingAccess(false);
      });

    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    if (!hasAccess) {
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    void fetchLfgPosts()
      .then(async (rows) => {
        if (!active) return;
        setPosts(rows);
        if (rows.length === 0) return;
        const found = await fetchLfgContacts(rows.map((row) => row.username));
        if (active) setContacts(found);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [hasAccess]);

  async function handlePublish() {
    setError("");
    setPublishing(true);
    try {
      const created = await createLfgPost(form);
      setPosts((prev) => [created, ...prev]);
      setContacts((prev) => {
        const next = new Map(prev);
        const key = created.username.toLowerCase();
        next.set(key, { avatarUrl: prev.get(key)?.avatarUrl ?? null, discord: myDiscord });
        return next;
      });
      setForm({ ...EMPTY_FORM, servidor: form.servidor });
      setFormOpen(false);
      toast({ title: t("lfg.created"), description: t("lfg.createdHint") });
    } catch (err) {
      setError(err instanceof Error ? err.message : t("lfg.publishError"));
    } finally {
      setPublishing(false);
    }
  }

  async function handleClose(post: LfgPost) {
    if (!confirm(t("lfg.closeConfirm", { name: post.username }))) return;
    try {
      await closeLfgPost(post.id);
      setPosts((prev) => prev.filter((item) => item.id !== post.id));
    } catch (err) {
      toast({
        title: t("lfg.closeError"),
        description: err instanceof Error ? err.message : t("lfg.retry"),
        variant: "destructive",
      });
    }
  }

  return (
    <div className="min-h-screen pt-24 pb-16">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="label mb-1.5">{t("lfg.kicker")}</p>
            <h1 className="text-3xl font-bold text-white">{t("lfg.title")}</h1>
            <p className="mt-1 text-[#AABAEA]">{t("lfg.subtitle")}</p>
          </div>
          {hasAccess && (
            <Button
              onClick={() => setFormOpen((value) => !value)}
              className="bg-primary text-white hover:bg-primary/90"
              data-testid="button-nuevo-lfg"
            >
              {formOpen ? <X className="mr-1 h-4 w-4" /> : <Plus className="mr-1 h-4 w-4" />}
              {formOpen ? t("common.cancel") : t("lfg.new")}
            </Button>
          )}
        </div>

        {checkingAccess ? (
          <Skeleton className="h-40 rounded-2xl" />
        ) : !userId ? (
          <div className="surface rounded-2xl p-10 text-center" data-testid="lfg-gate-login">
            <Users className="mx-auto mb-3 h-10 w-10 text-[#8593BF]" />
            <p className="text-sm font-medium text-white">{t("lfg.gateLoginTitle")}</p>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#95A4D2]">{t("lfg.gateLoginBody")}</p>
            <Link href="/login">
              <Button className="mt-4 bg-primary text-white hover:bg-primary/90">{t("lfg.loginToPost")}</Button>
            </Link>
          </div>
        ) : !hasAccess ? (
          <div className="surface rounded-2xl p-10 text-center" data-testid="lfg-gate-discord">
            <MessageCircle className="mx-auto mb-3 h-10 w-10 text-[#8593BF]" />
            <p className="text-sm font-medium text-white">{t("lfg.gateTitle")}</p>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#95A4D2]">{t("lfg.gateBody")}</p>
            <Link href="/perfil">
              <Button className="mt-4 bg-primary text-white hover:bg-primary/90">{t("lfg.gateButton")}</Button>
            </Link>
          </div>
        ) : (
          <>
            {formOpen && (
              <div className="surface mb-5 rounded-2xl p-5">
                <div data-reveal className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="block">
                    <span className="label mb-1 block">{t("lfg.server")}</span>
                    <select
                      value={form.servidor}
                      onChange={(event) => setForm({ ...form, servidor: event.target.value })}
                      className="w-full rounded-lg border border-white/10 bg-[#080F2A] px-3 py-2 text-sm text-white focus:border-primary/50 focus:outline-none"
                    >
                      {LFG_SERVIDORES.map((server) => (
                        <option key={server} value={server}>
                          {server}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="label mb-1 block">{t("lfg.rank")}</span>
                    <Input
                      value={form.rango}
                      onChange={(event) => setForm({ ...form, rango: event.target.value })}
                      placeholder={t("lfg.rankPlaceholder")}
                      maxLength={LFG_LIMITS.rango}
                      className="border-white/10 bg-[#080F2A] text-sm text-white placeholder:text-[#8593BF]"
                    />
                  </label>
                  <label className="block">
                    <span className="label mb-1 block">{t("lfg.role")}</span>
                    <select
                      value={form.rol}
                      onChange={(event) => setForm({ ...form, rol: event.target.value })}
                      className="w-full rounded-lg border border-white/10 bg-[#080F2A] px-3 py-2 text-sm text-white focus:border-primary/50 focus:outline-none"
                    >
                      {LFG_ROLES.map((role) => (
                        <option key={role} value={role}>
                          {roleName(role, lang)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="mt-3 block">
                  <span className="label mb-1 block">{t("lfg.schedule")}</span>
                  <Input
                    value={form.horario}
                    onChange={(event) => setForm({ ...form, horario: event.target.value })}
                    placeholder={t("lfg.schedulePlaceholder")}
                    maxLength={LFG_LIMITS.horario}
                    className="border-white/10 bg-[#080F2A] text-sm text-white placeholder:text-[#8593BF]"
                  />
                </label>

                <label className="mt-3 block">
                  <span className="label mb-1 block">{t("lfg.what")}</span>
                  <Textarea
                    value={form.mensaje}
                    onChange={(event) => setForm({ ...form, mensaje: event.target.value.slice(0, LFG_LIMITS.mensaje) })}
                    placeholder={t("lfg.whatPlaceholder")}
                    rows={3}
                    className="resize-none border-white/10 bg-[#080F2A] text-sm text-white placeholder:text-[#8593BF]"
                  />
                  <span className="mt-1 block text-right text-[11px] text-[#8593BF]">
                    {form.mensaje.length}/{LFG_LIMITS.mensaje}
                  </span>
                </label>

                {error && <p className="mt-2 text-xs text-red-400">{error}</p>}

                <Button
                  onClick={() => void handlePublish()}
                  disabled={publishing}
                  className="mt-3 w-full bg-primary text-white hover:bg-primary/90"
                  data-testid="button-publicar-lfg"
                >
                  <Send className="mr-1 h-4 w-4" />
                  {publishing ? t("lfg.publishing") : t("lfg.publish")}
                </Button>
              </div>
            )}

            {loading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, index) => (
                  <Skeleton key={index} className="h-32 rounded-2xl" />
                ))}
              </div>
            ) : posts.length === 0 ? (
              <div className="surface rounded-2xl p-12 text-center">
                <Users className="mx-auto mb-3 h-10 w-10 text-[#8593BF]" />
                <p className="text-sm font-medium text-white">{t("lfg.empty")}</p>
                <p className="mt-1 text-xs text-[#95A4D2]">{t("lfg.emptyHint")}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {posts.map((post) => {
                  const accent = authorColor(post.username);
                  const own = user?.username === post.username;
                  const contact = contacts.get(post.username.toLowerCase());
                  return (
                    <article key={post.id} className="surface rounded-2xl p-5" data-testid={`lfg-post-${post.id}`}>
                      <div className="flex items-start gap-3">
                        <div
                          className="h-10 w-10 flex-none overflow-hidden rounded-full text-sm font-bold uppercase leading-10 text-center ring-1 ring-white/10"
                          style={{ background: authorTint(post.username), color: accent }}
                        >
                          {contact?.avatarUrl ? (
                            <img
                              src={contact.avatarUrl}
                              alt={post.username}
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            post.username.slice(0, 1)
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link href={`/perfil/${encodeURIComponent(post.username)}`}>
                              <span className="cursor-pointer text-sm font-semibold transition-colors hover:underline" style={{ color: accent }}>
                                {post.username}
                              </span>
                            </Link>
                            <span className="text-[11px] text-[#8593BF]">
                              {new Date(post.createdAt).toLocaleDateString(locale, { day: "numeric", month: "short" })}
                            </span>
                            {(own || isAdmin) && (
                              <button
                                type="button"
                                onClick={() => void handleClose(post)}
                                className="ml-auto rounded-full border border-white/10 px-2.5 py-0.5 text-[11px] text-[#9FAEDC] transition-colors hover:border-emerald-400/40 hover:text-emerald-300"
                              >
                                {t("lfg.close")}
                              </button>
                            )}
                          </div>

                          <div className="mt-2 flex flex-wrap gap-1.5">
                            <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.05] px-2 py-0.5 text-[11px] text-[#C7D3F5]">
                              <MapPin className="h-3 w-3" />
                              {post.servidor}
                            </span>
                            {post.rango && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.05] px-2 py-0.5 text-[11px] text-[#C7D3F5]">
                                <Shield className="h-3 w-3" />
                                {post.rango}
                              </span>
                            )}
                            {post.rol && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.05] px-2 py-0.5 text-[11px] text-[#C7D3F5]">
                                <Swords className="h-3 w-3" />
                                {roleName(post.rol, lang)}
                              </span>
                            )}
                            {post.horario && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.05] px-2 py-0.5 text-[11px] text-[#C7D3F5]">
                                <Clock className="h-3 w-3" />
                                {post.horario}
                              </span>
                            )}
                          </div>

                          <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[#D9E2FF]">
                            {post.mensaje}
                          </p>

                          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/5 pt-3">
                            <span className="text-[11px] text-[#8593BF]">{t("lfg.contact")}</span>
                            <ContactButton discord={contact?.discord ?? null} />
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}

        <p className="mt-6 text-center text-[11px] text-[#8593BF]">{t("lfg.footer")}</p>
      </div>
    </div>
  );
}
