import { useEffect, useState, type CSSProperties, type MouseEvent } from "react";
import { Link } from "wouter";
import { ArrowRight, CalendarDays, ChevronRight, Flame, Shield, Star, Swords } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CountUp, Reveal, Skeleton } from "@/components/visual/Decor";
import { Card } from "@/components/visual/Card";
import { tierAura, tierColor } from "@/lib/tier";
import { setPageMeta } from "@/lib/seo";
import {
  fetchPatches,
  fetchChampions,
  fetchItems,
  fetchEvents,
  fetchRunes,
  type PatchEntry,
  type ChampionEntry,
  type ItemEntry,
  type EventEntry,
  type RuneEntry,
} from "@/lib/content";
import { useAppAuth } from "@/contexts/AuthContext";
import { useWatchlist } from "@/lib/watchlist";
import { mentionsChampion, slugify } from "@/lib/text";
import { itemName, localizeText, pathName, roleName } from "@/lib/gameTerms";
import { useI18n } from "@/lib/i18n";

const patchGradients = {
  "gradient-purple": "from-purple-600 to-indigo-700",
  "gradient-blue": "from-blue-600 to-cyan-700",
  "gradient-gold": "from-yellow-500 to-amber-700",
  "gradient-red": "from-red-600 to-rose-700",
  "gradient-orange": "from-orange-500 to-amber-700",
  "gradient-teal": "from-teal-600 to-emerald-700",
  "gradient-yellow": "from-yellow-400 to-lime-600",
  "gradient-green": "from-green-600 to-teal-700",
};

const tierColors: Record<string, string> = {
  "S+": "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  "S": "bg-purple-500/20 text-purple-400 border-purple-500/30",
  "A": "bg-blue-500/20 text-blue-400 border-blue-500/30",
  "B": "bg-green-500/20 text-green-400 border-green-500/30",
  "C": "bg-gray-500/20 text-gray-400 border-gray-500/30",
  "D": "bg-red-500/20 text-red-400 border-red-500/30",
};

/** Retrato de campeón con degradado de respaldo si falta la imagen. */
function ChampionArt({ champ }: { champ: ChampionEntry }) {
  const [failed, setFailed] = useState(false);
  if (champ.image_url && !failed) {
    return (
      <img
        src={champ.image_url}
        alt={champ.name}
        width={400}
        height={533}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-cover object-top"
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_50%_18%,rgba(124,92,214,0.42),rgba(8,15,42,0.92))]">
      <span className="text-4xl font-black text-white/25">{champ.icon}</span>
    </div>
  );
}

export default function Home() {
  const { t, lang } = useI18n();

  useEffect(() => {
    setPageMeta(
      lang === "es"
        ? "WR Hub – Meta Wild Rift, estadísticas, parches y guías"
        : "WR Hub – Wild Rift meta, stats, patches and guides",
      lang === "es"
        ? "Tu hub definitivo para Wild Rift. Meta actual, tier lists de campeones y objetos, equipamientos recomendados, parches, eventos y estadísticas en tiempo real."
        : "Your Wild Rift hub: current meta, champion and item tier lists, recommended builds, patches, events and live stats."
    );
  }, [lang]);

  const [patches, setPatches] = useState<PatchEntry[]>([]);
  const [champions, setChampions] = useState<ChampionEntry[]>([]);
  const [items, setItems] = useState<ItemEntry[]>([]);
  const [events, setEvents] = useState<EventEntry[]>([]);
  const [runes, setRunes] = useState<RuneEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const { user, profile } = useAppAuth();
  const { watchlist } = useWatchlist();

  useEffect(() => {
    async function load() {
      try {
        const [p, c, i, e, r] = await Promise.all([
          fetchPatches(),
          fetchChampions(),
          fetchItems(),
          fetchEvents(),
          fetchRunes(),
        ]);
        setPatches(p);
        setChampions(c);
        setItems(i);
        setEvents(e);
        setRunes(r);
      } catch {
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const patchList = patches.slice(0, 8);
  const latestPatch = patches[0]?.version ?? null;
  const season = latestPatch?.split(".")[0] ?? "7";
  const championCount = champions.length;
  const tierRank = Object.keys(tierColors);
  const topChampions = [...champions]
    .sort((a, b) => {
      const byTier = tierRank.indexOf(a.tier) - tierRank.indexOf(b.tier);
      return byTier !== 0 ? byTier : b.winrate - a.winrate;
    })
    .slice(0, 5);
  const topItems = items.slice(0, 5);

  const keystones = runes.filter((rune) => rune.path_en === "Keystone").slice(0, 3);

  const watchedChampions = champions.filter((champ) => watchlist.includes(slugify(champ.name)));
  const watchAlerts = patches
    .map((entry) => ({
      patch: entry,
      champions: watchedChampions.filter((champ) =>
        mentionsChampion(`${entry.title} ${entry.summary}`, champ.name)
      ),
    }))
    .filter((alert) => alert.champions.length > 0)
    .slice(0, 4);

  function handleHeroMove(event: MouseEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--mx", `${event.clientX - rect.left}px`);
    event.currentTarget.style.setProperty("--my", `${event.clientY - rect.top}px`);
  }

  if (loading) {
    return (
      <div className="min-h-screen pt-24 pb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <Skeleton className="h-64 w-full rounded-3xl" />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
          </div>
          <Skeleton className="h-40 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-24 pb-16">
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        {/* Key art de fondo con veladuras para que el texto respire */}
        <div className="absolute inset-0" aria-hidden="true">
          <img
            src="/img/hero-rift.jpg"
            alt=""
            className="h-full w-full object-cover object-center opacity-60"
          />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_75%_65%_at_50%_0%,rgba(8,15,42,0.2),rgba(8,15,42,0.85)_70%,#080F2A_100%)]" />
          <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-b from-transparent to-[#080F2A]" />
        </div>
        <div className="aurora" aria-hidden="true"><span className="w-[34rem] h-[34rem] -top-40 -left-24 bg-[#5B3FA8]/45" /><span className="w-[28rem] h-[28rem] -top-28 -right-16 bg-[#2C4CA6]/40 [animation-delay:-9s]" /><span className="w-[24rem] h-[24rem] -bottom-40 left-1/3 bg-[#7A4BD0]/30 [animation-delay:-16s]" /></div>
        <div className="hairline-grid" aria-hidden="true" />
        <div
          onMouseMove={handleHeroMove}
          className="spotlight relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24"
        >
          <div className="text-center mb-12">
            <div className="pill fade-up mb-6 px-4 py-2 text-sm font-medium text-[#B9C6EE]">
              <CalendarDays className="h-3.5 w-3.5" />
              {t("home.seasonOn", { season })}
            </div>
            <h1 className="h-display fade-up d1 text-5xl sm:text-6xl font-black text-white mb-6 leading-[1.05] drop-shadow-[0_18px_45px_rgba(0,0,0,0.55)]">
              {t("home.title1")} <span className="text-primary">Wild Rift</span>
            </h1>
            <p className="fade-up d2 text-[#AABAEA] text-lg sm:text-xl max-w-2xl mx-auto mb-10">
              {t("home.subtitle")}
            </p>

            <div className="fade-up d3 flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/meta/campeones" data-testid="hero-cta-meta">
                <Button size="lg" className="bg-primary hover:bg-primary/90 text-white px-8 h-12 text-base font-semibold">
                  {t("home.ctaMeta")}
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </Link>
              <Link href="/actualizaciones" data-testid="hero-cta-updates">
                <Button size="lg" variant="outline" className="border-white/20 text-white hover:bg-white/5 px-8 h-12 text-base">
                  {t("home.ctaUpdates")}
                </Button>
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-3 max-w-md sm:max-w-xl mx-auto mt-14 fade-up d4">
              {[
                { key: "home.statChampions" as const, value: championCount, icon: Swords, glow: "263 62% 55%" },
                { key: "home.statPatch" as const, value: latestPatch ?? "–", icon: Flame, glow: "45 93% 52%" },
                { key: "home.statEvents" as const, value: events.length, icon: CalendarDays, glow: "217 90% 62%" },
              ].map((stat) => {
                const Icon = stat.icon;
                return (
                  <Card
                    key={stat.key}
                    glow={stat.glow}
                    className="rounded-2xl px-3 py-5 min-h-[112px] flex flex-col items-center justify-center text-center"
                    data-testid={`stat-${stat.key.replace("home.stat", "").toLowerCase()}`}
                  >
                    <span className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.07] text-[#C7D3F5] ring-1 ring-white/10">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="text-lg sm:text-2xl font-bold text-white tabular-nums leading-tight break-words">
                      {typeof stat.value === "number" ? <CountUp value={stat.value} /> : stat.value}
                    </div>
                    <div className="label mt-1">{t(stat.key)}</div>
                  </Card>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Banda de campeones top */}
      <section className="relative -mt-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="label mb-1">{t("home.topPatch", { patch: latestPatch ?? "…" })}</p>
              <h2 className="text-2xl font-bold text-white">{t("home.topTitle")}</h2>
            </div>
            <Link href="/meta/campeones" data-testid="link-band-tierlist">
              <span className="flex items-center gap-1 text-sm text-[#B4C3F0] hover:text-white transition-colors cursor-pointer">
                {t("home.fullTierList")} <ChevronRight className="w-4 h-4" />
              </span>
            </Link>
          </div>

          <Reveal>
          <div className="flex gap-4 overflow-x-auto pb-4 snap-x snap-mandatory scrollbar-thin">
            {topChampions.map((champ) => (
              <Link
                key={champ.id}
                href={`/meta/campeones/${slugify(champ.name)}`}
                className="snap-start"
              >
                <Card
                  as="article"
                  data-testid={`hero-champ-${slugify(champ.name)}`}
                  tilt
                  spotlight
                  glow={tierAura(champ.tier)}
                  beamColor={tierColor(champ.tier)}
                  className="group relative w-[172px] flex-none overflow-hidden rounded-2xl cursor-pointer"
                  style={{ "--tier": tierColor(champ.tier) } as CSSProperties}
                >
                  <div className="media-frame aspect-[3/4]">
                    <ChampionArt champ={champ} />
                  </div>
                  <span className="rail-left" aria-hidden="true" />
                  <div className="absolute inset-x-0 bottom-0 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-white">{champ.name}</span>
                      <span
                        className="chip flex-none"
                        style={{
                          color: tierColor(champ.tier),
                          borderColor: `${tierColor(champ.tier)}55`,
                          background: `${tierColor(champ.tier)}1f`,
                        }}
                      >
                        {champ.tier}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-[#AABAEA]">
                      <span>{roleName(champ.role, lang)}</span>
                      <span className="tabular-nums">{champ.winrate}% {t("common.winrate")}</span>
                    </div>
                    <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, Math.max(6, champ.winrate))}%`,
                          background: `linear-gradient(90deg, ${tierColor(champ.tier)}99, ${tierColor(champ.tier)})`,
                        }}
                      />
                    </div>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
          </Reveal>
        </div>
      </section>

      {/* Últimas Actualizaciones */}
      <section className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <div className="min-w-0">
              <p className="label mb-1">{t("home.log")}</p>
              <h2 className="text-2xl font-bold text-white">{t("home.latestUpdates")}</h2>
              <p className="text-[#9FAEDC] text-sm mt-1">{t("home.updatesSubtitle")}</p>
            </div>
            <Link href="/actualizaciones" data-testid="link-ver-todo-actualizaciones">
              <span className="flex items-center gap-1 text-primary text-sm hover:underline cursor-pointer">
                {t("home.seeAll")} <ChevronRight className="w-4 h-4" />
              </span>
            </Link>
          </div>

          <Reveal delay={80}>
          <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-thin">
            {patchList.length === 0 && (
              <p className="text-[#8E9DCB] text-sm py-8">{t("home.noPatches")}</p>
            )}
            {patchList.map((patch: PatchEntry, idx: number) => {
              const gradientKeys = Object.keys(patchGradients);
              const gradient = gradientKeys[idx % gradientKeys.length];
              const formattedDate = new Date(`${patch.date}T00:00:00`).toLocaleDateString(
                lang === "es" ? "es-ES" : "en-GB",
                {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                }
              );
              return (
                <Link key={patch.version} href={`/actualizaciones?version=${patch.version}`}>
                  <Card
                    data-testid={`patch-card-${patch.version}`}
                    beam={idx === 0}
                    beamColor="263 85% 62%"
                    beamColorTo="217 92% 62%"
                    lift
                    className="flex-none w-72 rounded-2xl overflow-hidden cursor-pointer"
                  >
                    <div className={`media-frame h-36 ${patch.image_url ? "" : `bg-gradient-to-br ${patchGradients[gradient as keyof typeof patchGradients]}`}`}>
                      {patch.image_url && (
                        <img
                          src={patch.image_url}
                          alt={`${t("common.patch")} ${patch.version}`}
                          width={640}
                          height={360}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                        />
                      )}
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="text-6xl font-black text-white/80 drop-shadow-[0_10px_30px_rgba(0,0,0,0.75)]">{patch.version}</span>
                      </div>
                      <div className="absolute left-3 top-3">
                        <span className="chip bg-black/35 text-white/90 backdrop-blur-sm">{t("common.patch")}</span>
                      </div>
                    </div>
                    <div className="p-4">
                      <h3 className="text-white font-semibold text-sm mb-1 group-hover:text-[#C7D3F5] transition-colors">
                        {localizeText(patch.title, lang)}
                      </h3>
                      <p className="text-[#9FAEDC] text-xs line-clamp-2">{localizeText(patch.summary, lang)}</p>
                      <div className="mt-3 flex items-center gap-1.5 text-[#8E9DCB] text-xs">
                        <CalendarDays className="h-3 w-3" />
                        {formattedDate}
                      </div>
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
          </Reveal>
        </div>
      </section>

      {/* Avisos de mis campeones */}
      {watchedChampions.length > 0 && (
        <section className="py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between mb-6 gap-3 flex-wrap">
              <div>
                <p className="label mb-1">{t("home.watch")}</p>
                <h2 className="text-2xl font-bold text-white">{t("home.myChampion")}</h2>
                <p className="text-[#9FAEDC] text-sm mt-1">{t("home.watchSubtitle")}</p>
              </div>
              <div className="flex gap-2 flex-wrap">
                {watchedChampions.slice(0, 4).map((champ) => (
                  <Link key={champ.id} href={`/meta/campeones/${slugify(champ.name)}`}>
                    <span className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-primary/15 text-primary border border-primary/25 hover:bg-primary/25 transition-colors cursor-pointer">
                      {champ.image_url && (
                        <img
                          src={champ.image_url}
                          alt=""
                          loading="lazy"
                          className="h-4 w-4 flex-none rounded-full object-cover object-top"
                        />
                      )}
                      {champ.name}
                    </span>
                  </Link>
                ))}
              </div>
            </div>

            {watchAlerts.length === 0 ? (
              <div className="surface border border-white/10 rounded-xl px-5 py-6 text-sm text-[#9FAEDC]">
                {t("home.noWatchChanges")}
              </div>
            ) : (
              <Reveal>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {watchAlerts.map((alert) => (
                  <Link key={alert.patch.id} href={`/actualizaciones?version=${alert.patch.version}`}>
                    <div className="surface lift border border-white/10 rounded-xl p-4 cursor-pointer h-full">
                      <div className="flex items-center justify-between mb-2 gap-2">
                        <span className="text-white text-sm font-semibold">
                          {t("common.patch")} {alert.patch.version}
                        </span>
                        <span className="text-[#8E9DCB] text-xs">{alert.patch.date}</span>
                      </div>
                      <p className="text-[#9FAEDC] text-xs line-clamp-2 mb-3">{localizeText(alert.patch.summary, lang)}</p>
                      <div className="flex gap-1.5 flex-wrap">
                        {alert.champions.map((champ) => (
                          <span key={champ.id} className="flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-primary/15 text-primary">
                            {champ.image_url && (
                              <img
                                src={champ.image_url}
                                alt=""
                                loading="lazy"
                                className="h-3.5 w-3.5 flex-none rounded-full object-cover object-top"
                              />
                            )}
                            {champ.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
              </Reveal>
            )}
          </div>
        </section>
      )}

      {/* Quick Meta Preview */}
      <section className="py-16 bg-[#050A1B]/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <p className="label mb-1.5">{t("home.liveTier")}</p>
            <h2 className="text-2xl font-bold text-white">{t("home.currentMeta", { patch: latestPatch ?? "..." })}</h2>
            <p className="text-[#9FAEDC] text-sm mt-1">{t("home.metaSubtitle")}</p>
          </div>

          <Reveal>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Top Items */}
            <Card glow="217 90% 62%" pad="md" className="rounded-2xl">
              <div className="flex items-center gap-2.5 mb-5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/15 ring-1 ring-blue-400/25">
                  <Shield className="w-4 h-4 text-blue-300" />
                </span>
                <h3 className="text-white font-bold">{t("home.topItems")}</h3>
              </div>
              <ul className="space-y-3">
                {topItems.slice(0, 3).map((item, i) => (
                  <li key={item.id} className="flex items-center gap-3" data-testid={`top-item-${i}`}>
                    <span className="text-[#8E9DCB] text-sm w-4">{i + 1}</span>
                    {item.image_url ? (
                      <img src={item.image_url} alt={itemName(item.name, lang)} loading="lazy" className="w-8 h-8 rounded-lg object-contain bg-white/5 flex-none" />
                    ) : (
                      <div className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold flex-none" style={{ backgroundColor: `${item.color}30`, color: item.color }}>
                        {itemName(item.name, lang).slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="text-white text-sm font-medium truncate">{itemName(item.name, lang)}</div>
                      <div className="text-[#95A4D2] text-xs">{roleName(item.role, lang)}</div>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full border font-bold ${tierColors[item.tier]}`}>
                      {item.tier}
                    </span>
                  </li>
                ))}
              </ul>
              <Link href="/meta/items" data-testid="link-meta-items">
                <Button variant="ghost" size="sm" className="w-full mt-4 text-primary hover:bg-primary/10">
                  {t("home.seeItemTier")} <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </Link>
            </Card>

            {/* Top Runes */}
            <Card glow="270 70% 60%" pad="md" className="rounded-2xl flex flex-col">
              <div className="flex items-center gap-2.5 mb-5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-500/15 ring-1 ring-purple-400/25">
                  <Star className="w-4 h-4 text-purple-300" />
                </span>
                <h3 className="text-white font-bold">{t("common.runes")}</h3>
                <span className="ml-auto text-xs px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-400 font-medium">
                  {runes.length > 0 ? `${runes.length} ${t("meta.runesUnit")}` : "—"}
                </span>
              </div>
              <ul className="space-y-3 flex-1">
                {keystones.map((rune, i) => (
                  <li key={rune.id} className="flex items-center gap-3" data-testid={`home-rune-${i}`}>
                    <span className="text-[#8E9DCB] text-sm w-4">{i + 1}</span>
                    {rune.image_url ? (
                      <img
                        src={rune.image_url}
                        alt={rune.name}
                        loading="lazy"
                        className="w-8 h-8 rounded-lg object-contain bg-white/5 flex-none"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-lg bg-purple-500/20 flex items-center justify-center flex-none">
                        <Star className="w-4 h-4 text-purple-300" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="text-white text-sm font-medium truncate">{rune.name}</div>
                      <div className="text-[#95A4D2] text-xs">{pathName(rune.path, lang)}</div>
                    </div>
                  </li>
                ))}
                {keystones.length === 0 && (
                  <li className="text-[#8E9DCB] text-sm py-4">{t("home.noRunes")}</li>
                )}
              </ul>
              <Link href="/meta/runas" data-testid="link-meta-runas">
                <Button variant="ghost" size="sm" className="w-full mt-4 text-primary hover:bg-primary/10">
                  {t("home.seeAllRunes")} <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </Link>
            </Card>
          </div>
          </Reveal>
        </div>
      </section>

      {/* CTA Login */}
      <section className="py-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <Reveal>
          <div className="surface relative overflow-hidden rounded-3xl p-10">
            <div className="aurora" aria-hidden="true"><span className="w-[26rem] h-[26rem] -top-40 left-1/2 -translate-x-1/2 bg-[#5B3FA8]/35" /></div>
            <h2 className="relative text-3xl font-bold text-white mb-3">
              {user ? t("home.progressTitle") : t("home.createTitle")}
            </h2>
            <p className="relative text-[#C7D3F5] mb-8 text-lg">
              {user
                ? t("home.progressBody", {
                    points: (profile?.puntosTotales ?? 0).toLocaleString(lang === "es" ? "es-ES" : "en-GB"),
                    rank: profile?.rango ?? (lang === "es" ? "sin clasificar" : "unranked"),
                  })
                : t("home.createBody")}
            </p>
            <Link href={user ? "/perfil" : "/login"} data-testid="cta-login">
              <Button size="lg" className="bg-primary hover:bg-primary/90 text-white px-10 h-12 text-base font-semibold">
                {user ? t("home.goProfile") : t("home.createFree")}
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </Link>
            <p className="text-[#8E9DCB] text-sm mt-4">{t("home.free")}</p>
          </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}
