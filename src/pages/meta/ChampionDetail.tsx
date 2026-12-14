import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Link, useParams } from "wouter";
import {
  ArrowLeft, Bell, BellOff, ChevronRight, Link2, Shield, Star, Swords, Trophy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { setPageMeta } from "@/lib/seo";
import { useAppAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { useLatestPatch } from "@/hooks/useLatestPatch";
import {
  fetchBuilds, fetchChampions, fetchItems, fetchPatches, fetchRunes,
  type BuildEntry, type ChampionEntry, type ItemEntry, type PatchEntry, type RuneEntry,
} from "@/lib/content";
import { castChampionVote, fetchMyChampionVote } from "@/lib/votes";
import { slugify, mentionsChampion, normalizeText } from "@/lib/text";
import { tierAura, tierColor } from "@/lib/tier";
import { Skeleton } from "@/components/visual/Decor";
import { useWatchlist } from "@/lib/watchlist";
import { counterList, fetchMatchups, matchupDisclaimer, type Matchup } from "@/lib/matchups";
import { changeLabel, changesForChampion, parsePatchChanges, type ChangeKind } from "@/lib/patchChanges";
import { itemName, localizeText, roleName } from "@/lib/gameTerms";
import { useI18n } from "@/lib/i18n";

const changeChip: Record<ChangeKind, string> = {
  buff: "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/25",
  nerf: "bg-red-500/15 text-red-300 ring-1 ring-red-400/25",
  adjust: "bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/25",
  new: "bg-sky-500/15 text-sky-300 ring-1 ring-sky-400/25",
  fix: "bg-slate-500/15 text-slate-300 ring-1 ring-slate-400/25",
};

const tierColors: Record<string, string> = {
  "S+": "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  S: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  A: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  B: "bg-green-500/20 text-green-400 border-green-500/30",
  C: "bg-gray-500/20 text-gray-400 border-gray-500/30",
  D: "bg-red-500/20 text-red-400 border-red-500/30",
};

function ItemIcon({ item, className = "w-11 h-11" }: { item: ItemEntry; className?: string }) {
  const [failed, setFailed] = useState(false);

  if (item.image_url && !failed) {
    return (
      <img
        src={item.image_url}
        alt={item.name}
        width={44}
        height={44}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className={`${className} flex-none rounded-lg bg-white/5 object-contain`}
      />
    );
  }

  return (
    <div
      className={`${className} rounded-lg flex items-center justify-center text-xs font-bold flex-none`}
      style={{ backgroundColor: `${item.color}25`, color: item.color }}
    >
      {item.name.slice(0, 2).toUpperCase()}
    </div>
  );
}

export default function ChampionDetail() {
  const { t, lang } = useI18n();
  const params = useParams();
  const slug = params.slug ?? "";
  const patch = useLatestPatch();
  const { user, isAdmin } = useAppAuth();
  const { toast } = useToast();
  const { isWatched, toggle } = useWatchlist();

  const [champions, setChampions] = useState<ChampionEntry[]>([]);
  const [items, setItems] = useState<ItemEntry[]>([]);
  const [runes, setRunes] = useState<RuneEntry[]>([]);
  const [builds, setBuilds] = useState<BuildEntry[]>([]);
  const [patches, setPatches] = useState<PatchEntry[]>([]);
  const [matchups, setMatchups] = useState<Matchup[]>([]);
  const [loading, setLoading] = useState(true);
  const [myVote, setMyVote] = useState<number | null>(null);
  const [voting, setVoting] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      const [c, i, r, b, p, m] = await Promise.all([
        fetchChampions(),
        fetchItems(),
        fetchRunes(),
        fetchBuilds(),
        fetchPatches(),
        fetchMatchups(),
      ]);
      if (!active) return;
      setChampions(c);
      setItems(i);
      setRunes(r);
      setBuilds(b);
      setPatches(p);
      setMatchups(m);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const champion = useMemo(
    () => champions.find((entry) => slugify(entry.name) === slug),
    [champions, slug]
  );

  useEffect(() => {
    if (!champion) return;
    setPageMeta(
      lang === "es"
        ? `${champion.name} – Equipamiento, objetos y runas | WR Hub`
        : `${champion.name} – Build, items and runes | WR Hub`,
      lang === "es"
        ? `Equipamiento recomendado, objetos, runas y cambios de parche de ${champion.name} en Wild Rift. Victorias ${champion.winrate}% en el rol ${roleName(champion.role, lang)}.`
        : `Recommended build, items, runes and patch changes for ${champion.name} in Wild Rift. ${champion.winrate}% winrate in the ${roleName(champion.role, lang)} role.`
    );
  }, [champion, lang]);

  useEffect(() => {
    let active = true;
    void fetchMyChampionVote(patch).then((vote) => {
      if (active) setMyVote(vote);
    });
    return () => {
      active = false;
    };
  }, [patch]);

  const championBuilds = useMemo(() => {
    if (!champion) return [];
    return builds.filter((build) => slugify(build.champion) === slugify(champion.name));
  }, [builds, champion, slug]);

  const roleItems = useMemo(() => {
    if (!champion) return [];
    const tierOrder = ["S+", "S", "A", "B", "C"];
    return items
      .filter((item) => item.role === champion.role)
      .sort((a, b) => tierOrder.indexOf(a.tier) - tierOrder.indexOf(b.tier))
      .slice(0, 6);
  }, [items, champion]);

  const keystones = useMemo(
    () => runes.filter((rune) => rune.path_en === "Keystone").slice(0, 4),
    [runes]
  );

  const counters = useMemo(
    () => (champion ? counterList(champion, champions, matchups, 3, lang) : []),
    [champion, champions, matchups, lang]
  );

  const patchChanges = useMemo(() => {
    if (!champion) return [];
    return patches
      .filter((entry) => mentionsChampion(`${entry.title} ${entry.summary}`, champion.name))
      .slice(0, 4);
  }, [patches, champion]);

  /** Cambios con estructura del campeón en cada parche que lo menciona. */
  const detailedChanges = useMemo(() => {
    if (!champion) return [];
    return patchChanges.map((entry) => ({
      entry,
      changes: changesForChampion(parsePatchChanges(entry.summary), champion.name),
    }));
  }, [patchChanges, champion]);

  const highlightBuild = useMemo(() => {
    const raw = new URLSearchParams(window.location.search).get("build");
    const id = raw ? Number(raw) : NaN;
    return Number.isFinite(id) ? id : null;
  }, []);

  useEffect(() => {
    if (loading || highlightBuild === null) return;
    const timer = window.setTimeout(() => {
      document.getElementById(`build-${highlightBuild}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [loading, highlightBuild]);

  const itemByName = useMemo(() => {
    const map = new Map<string, ItemEntry>();
    for (const item of items) {
      map.set(normalizeText(item.name), item);
      if (item.name_en) map.set(normalizeText(item.name_en), item);
    }
    return map;
  }, [items]);

  async function handleVote() {
    if (!champion) return;
    setVoting(true);
    try {
      const points = await castChampionVote(patch, champion.id);
      setMyVote(champion.id);
      toast({
        title: points > 0 ? t("champ.votePoints", { count: points }) : t("champ.voteUpdated"),
        description: t("champ.voteDesc", { patch, name: champion.name }),
      });
    } catch (err) {
      toast({
        title: t("champ.voteError"),
        description: err instanceof Error ? err.message : t("champ.tryAgain"),
        variant: "destructive",
      });
    } finally {
      setVoting(false);
    }
  }

  async function copyBuildLink(build: BuildEntry) {
    const base = import.meta.env.BASE_URL.replace(/\/$/, "");
    const url = `${window.location.origin}${base}/meta/campeones/${slug}?build=${build.id}`;
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: t("champ.linkCopied"), description: t("champ.shareBuildHint") });
    } catch {
      window.prompt(t("champ.copyBuildLink"), url);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen pt-24 pb-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-40 w-full rounded-2xl" />
          <div className="grid grid-cols-3 gap-3">
            <Skeleton className="h-20 rounded-xl" />
            <Skeleton className="h-20 rounded-xl" />
            <Skeleton className="h-20 rounded-xl" />
          </div>
          <Skeleton className="h-52 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!champion) {
    return (
      <div className="min-h-screen pt-24 pb-16">
        <div className="max-w-3xl mx-auto px-4 text-center surface border border-white/10 rounded-2xl p-12">
          <Swords className="w-10 h-10 mx-auto mb-4 text-[#8E9DCB]" />
          <h1 className="text-2xl font-bold text-white mb-2">{t("champ.notFound")}</h1>
          <p className="text-[#9FAEDC] mb-6">{t("champ.notFoundHint", { slug })}</p>
          <Link href="/meta/campeones">
            <Button className="bg-primary hover:bg-primary/90 text-white">{t("champ.backTierList")}</Button>
          </Link>
        </div>
      </div>
    );
  }

  const watched = isWatched(slug);
  const votedThisChampion = myVote === champion.id;

  return (
    <div className="min-h-screen pt-24 pb-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <Link href="/meta/campeones">
          <span className="inline-flex items-center gap-1 text-sm text-[#B9C6EE] hover:text-white transition-colors cursor-pointer mb-6">
            <ArrowLeft className="w-4 h-4" /> {t("champ.backTierList")}
          </span>
        </Link>

        <div
          className="surface surface-glow relative overflow-hidden rounded-2xl p-6 mb-8"
          style={{ "--glow": tierAura(champion.tier), "--tier": tierColor(champion.tier) } as CSSProperties}
        >
          <span className="rail-left" aria-hidden="true" />
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <div
              className="flex h-24 w-24 flex-none items-center justify-center overflow-hidden rounded-2xl bg-primary/20 text-2xl font-black text-primary"
              style={{ boxShadow: `0 0 0 2px ${tierColor(champion.tier)}, 0 18px 38px -20px ${tierColor(champion.tier)}` }}
            >
              {champion.image_url ? (
                <img
                  src={champion.image_url}
                  alt={champion.name}
                  width={96}
                  height={96}
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              ) : (
                champion.icon
              )}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <h1 className="text-3xl font-bold text-white">{champion.name}</h1>
                <span className={`text-xs px-2.5 py-0.5 rounded-full border font-bold ${tierColors[champion.tier]}`}>
                  {champion.tier}
                </span>
              </div>
              <p className="text-[#AABAEA] text-sm">
                {roleName(champion.role, lang)} · {t("champ.dataPatch", { patch })}
              </p>
              <div className="flex gap-2 mt-4 flex-wrap">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const next = toggle(slug);
                    toast({
                      title: next.includes(slug) ? t("champ.followedToast") : t("champ.unfollowedToast"),
                      description: next.includes(slug) ? t("champ.followToastHint") : t("champ.unfollowToastHint"),
                    });
                  }}
                  className={`border-white/15 ${watched ? "text-primary border-primary/40 bg-primary/10" : "text-[#B9C6EE] hover:text-white"}`}
                  data-testid="champion-watch-toggle"
                >
                  {watched ? <Bell className="w-4 h-4 mr-1.5" /> : <BellOff className="w-4 h-4 mr-1.5" />}
                  {watched ? t("champ.following") : t("champ.follow")}
                </Button>

                {user ? (
                  <Button
                    size="sm"
                    onClick={() => void handleVote()}
                    disabled={voting || votedThisChampion}
                    className={votedThisChampion ? "bg-primary/20 text-primary" : "bg-primary hover:bg-primary/90 text-white"}
                    data-testid="champion-vote-button"
                  >
                    <Trophy className="w-4 h-4 mr-1.5" />
                    {votedThisChampion ? t("champ.voted") : voting ? t("common.loading") : t("champ.vote")}
                  </Button>
                ) : (
                  <Link href="/login">
                    <Button size="sm" variant="outline" className="border-white/15 text-[#B9C6EE] hover:text-white">
                      <Trophy className="w-4 h-4 mr-1.5" /> {t("champ.loginVote")}
                    </Button>
                  </Link>
                )}

                {isAdmin && (
                  <Link href="/admin">
                    <Button size="sm" variant="ghost" className="text-[#B9C6EE] hover:text-white">
                      {t("champ.editAdmin")}
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 mb-8">
          {[
            { label: t("common.winrate"), value: `${champion.winrate}%`, glow: "142 70% 48%" },
            { label: t("common.pickrate"), value: `${champion.pickrate}%`, glow: "217 90% 62%" },
            { label: t("common.banrate"), value: `${champion.banrate}%`, glow: "0 75% 60%" },
          ].map((stat) => (
            <div
              key={stat.label}
              className="surface surface-glow rounded-xl p-4 text-center"
              style={{ "--glow": stat.glow } as CSSProperties}
            >
              <div className="text-2xl font-bold text-white tabular-nums">{stat.value}</div>
              <div className="label mt-1.5">{stat.label}</div>
            </div>
          ))}
        </div>

        <section className="mb-10">
          <div className="flex items-center gap-2.5 mb-4">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15 ring-1 ring-primary/25">
              <Swords className="w-4 h-4 text-primary" />
            </span>
            <h2 className="text-xl font-bold text-white">{t("champ.builds")}</h2>
          </div>

          {championBuilds.length === 0 ? (
            <div className="surface border border-white/10 rounded-xl p-8 text-center">
              <p className="text-[#9FAEDC] text-sm mb-4">{t("meta.noBuilds")}</p>
              <Link href="/meta/items">
                <Button size="sm" variant="outline" className="border-white/15 text-[#B9C6EE] hover:text-white">
                  {t("champ.seeItems")} <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {championBuilds.map((build) => {
                const highlighted = highlightBuild === build.id;
                return (
                  <div
                    key={build.id}
                    id={`build-${build.id}`}
                    className={`surface border rounded-xl p-5 ${highlighted ? "border-primary ring-2 ring-primary/40" : "border-white/10"}`}
                  >
                    <div className="flex items-center gap-3 mb-4 flex-wrap">
                      <span className="text-white font-semibold">{roleName(build.role, lang)}</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-green-500/15 text-green-400 border border-green-500/20">
                        {build.winrate}% {t("common.winrate")}
                      </span>
                      <button
                        onClick={() => void copyBuildLink(build)}
                        className="ml-auto inline-flex items-center gap-1 text-xs text-[#9FAEDC] hover:text-white transition-colors"
                        title={t("common.share")}
                      >
                        <Link2 className="w-3.5 h-3.5" /> {t("common.share")}
                      </button>
                    </div>

                    <div className="flex gap-3 flex-wrap">
                      {build.items.map((rawName, index) => {
                        const item = itemByName.get(normalizeText(rawName));
                        return (
                          <div key={`${build.id}-${index}`} className="w-20 text-center">
                            {item ? (
                              <ItemIcon item={item} className="w-14 h-14 mx-auto" />
                            ) : (
                              <div className="w-14 h-14 mx-auto rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-[#95A4D2] text-xs">
                                ?
                              </div>
                            )}
                            <div className="text-[11px] text-[#AABAEA] mt-1.5 leading-tight line-clamp-2">
                              {item ? itemName(item.name, lang) : itemName(rawName, lang)}
                            </div>
                            {item?.cost ? (
                              <div className="text-[10px] text-[#8E9DCB] mt-0.5 tabular-nums">{item.cost}</div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="mb-10">
          <div className="flex items-center gap-2.5 mb-4">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/15 ring-1 ring-blue-400/25">
              <Star className="w-4 h-4 text-blue-300" />
            </span>
            <h2 className="text-xl font-bold text-white">
              {t("champ.roleItems", { role: roleName(champion.role, lang) })}
            </h2>
          </div>

          {roleItems.length === 0 ? (
            <p className="text-[#95A4D2] text-sm">{t("champ.noRoleItems")}</p>
          ) : (
            <div data-reveal className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {roleItems.map((item) => (
                <div
                  key={item.id}
                  className="surface lift flex items-center gap-3 rounded-xl p-4"
                  style={{ boxShadow: `inset 3px 0 0 0 ${tierColor(item.tier)}` }}
                >
                  <ItemIcon item={item} />
                  <div className="min-w-0 flex-1">
                    <div className="text-white text-sm font-medium truncate">{itemName(item.name, lang)}</div>
                    <div className="text-[#95A4D2] text-xs">
                      {item.cost ? `${item.cost} ${lang === "es" ? "de oro" : "gold"} · ` : ""}
                      {item.winrate}% {t("common.winrate")}
                    </div>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full border font-bold ${tierColors[item.tier]}`}>
                    {item.tier}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="mb-10">
          <div className="flex items-center gap-2.5 mb-4">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 ring-1 ring-emerald-400/25">
              <Shield className="w-4 h-4 text-emerald-300" />
            </span>
            <h2 className="text-xl font-bold text-white">{t("meta.counters", { name: champion.name })}</h2>
          </div>

          {counters.length === 0 ? (
            <p className="text-[#95A4D2] text-sm">{t("meta.noCounters")}</p>
          ) : (
            <>
              <div data-reveal className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {counters.map(({ champion: rival, reasons, origin }) => {
                  const rivalSlug = slugify(rival.name);
                  const following = isWatched(rivalSlug);
                  return (
                    <div key={rival.id} className="surface lift rounded-xl p-4">
                      <div className="flex items-center gap-3">
                        <Link href={`/meta/campeones/${rivalSlug}`}>
                          <span className="flex h-10 w-10 flex-none cursor-pointer items-center justify-center overflow-hidden rounded-lg bg-primary/15 text-xs font-bold text-primary ring-1 ring-white/10">
                            {rival.image_url ? (
                              <img src={rival.image_url} alt={rival.name} loading="lazy" className="h-full w-full object-cover" />
                            ) : (
                              rival.icon
                            )}
                          </span>
                        </Link>
                        <div className="min-w-0 flex-1">
                          <Link href={`/meta/campeones/${rivalSlug}`}>
                            <span className="block cursor-pointer truncate text-sm font-medium text-white hover:text-primary">
                              {rival.name}
                            </span>
                          </Link>
                          <span className="text-[11px] text-[#95A4D2]">
                            {t("common.tier")} {rival.tier} · {roleName(rival.role, lang)} · {rival.winrate}%{" "}
                            {t("common.winrate")}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const next = toggle(rivalSlug);
                            toast({
                              title: next.includes(rivalSlug) ? t("meta.followed") : t("meta.unfollowed"),
                              description: t("meta.alertsBell"),
                            });
                          }}
                          aria-pressed={following}
                          aria-label={`${following ? t("meta.unfollow") : t("meta.follow")} ${rival.name}`}
                          className={`rounded-md border p-1.5 transition-colors ${
                            following
                              ? "border-primary/40 bg-primary/10 text-primary"
                              : "border-white/10 text-[#8593BF] hover:text-white"
                          }`}
                        >
                          {following ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                      <p className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] leading-relaxed text-[#9FAEDC]">
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                            origin === "publicado"
                              ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/25"
                              : "bg-white/[0.06] text-[#9FAEDC] ring-1 ring-white/10"
                          }`}
                        >
                          {origin === "publicado" ? t("meta.realMatchups") : t("meta.estimated")}
                        </span>
                        <span>{reasons.join(" · ")}</span>
                      </p>
                    </div>
                  );
                })}
              </div>
              <p className="mt-2 text-[10px] text-[#8593BF]">{matchupDisclaimer(lang)}</p>
            </>
          )}
        </section>

        <section className="mb-10">
          <div className="flex items-center gap-2.5 mb-4">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-500/15 ring-1 ring-purple-400/25">
              <Star className="w-4 h-4 text-purple-300" />
            </span>
            <h2 className="text-xl font-bold text-white">{t("champ.keystones")}</h2>
          </div>

          {keystones.length === 0 ? (
            <p className="text-[#95A4D2] text-sm">{t("champ.noRunes")}</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {keystones.map((rune) => (
                <div key={rune.id} className="surface border border-white/10 rounded-xl p-4 flex items-start gap-3">
                  {rune.image_url ? (
                    <img
                      src={rune.image_url}
                      alt={rune.name}
                      width={40}
                      height={40}
                      loading="lazy"
                      decoding="async"
                      className="h-10 w-10 flex-none rounded-lg bg-white/5 object-contain"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-purple-500/20 flex items-center justify-center flex-none">
                      <Star className="w-4 h-4 text-purple-300" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-white text-sm font-medium">{rune.name}</div>
                    <p className="text-[#9FAEDC] text-xs mt-1 line-clamp-2">{rune.description}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section>
          <div className="flex items-center gap-2.5 mb-4">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-yellow-500/15 ring-1 ring-yellow-400/25">
              <Trophy className="w-4 h-4 text-yellow-300" />
            </span>
            <h2 className="text-xl font-bold text-white">{t("champ.recentChanges", { name: champion.name })}</h2>
          </div>

          {patchChanges.length === 0 ? (
            <p className="text-[#95A4D2] text-sm">{t("champ.changeHint", { name: champion.name })}</p>
          ) : (
            <div className="surface border border-white/10 rounded-xl divide-y divide-white/5 overflow-hidden">
              {detailedChanges.map(({ entry, changes }) => (
                <Link key={entry.id} href={`/actualizaciones?version=${entry.version}`}>
                  <div className="px-5 py-4 hover:bg-white/5 transition-colors cursor-pointer">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="text-white text-sm font-medium">
                        {t("common.patch")} {entry.version}
                      </span>
                      <span className="text-[#8E9DCB] text-xs">{entry.date}</span>
                    </div>
                    <p className="text-[#9FAEDC] text-xs line-clamp-2">{localizeText(entry.summary, lang)}</p>
                    {changes.length > 0 && (
                      <ul className="mt-2 space-y-1">
                        {changes.map((change, index) => (
                          <li key={`${entry.id}-${index}`} className="flex items-start gap-1.5 text-[11px]">
                            <span className={`flex-none rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${changeChip[change.kind]}`}>
                              {changeLabel(change.kind, lang)}
                            </span>
                            <span className="min-w-0 text-[#C7D3F5]">{localizeText(change.text, lang)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
