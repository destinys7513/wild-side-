import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Link, useParams } from "wouter";
import {
  ArrowLeft, Bell, BellOff, GitCompare, Package, Share2, Shield, Star, Swords, ThumbsDown, ThumbsUp,
  Trash2, Trophy, Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/visual/Decor";
import Freshness from "@/components/visual/Freshness";
import BuildEditor from "@/components/meta/BuildEditor";
import { setPageMeta } from "@/lib/seo";
import {
  fetchBuilds, fetchChampions, fetchItems, fetchPatches, fetchRunes,
  type BuildEntry, type ChampionEntry, type ItemEntry, type RuneEntry,
} from "@/lib/content";
import { tierColor } from "@/lib/tier";
import { slugify } from "@/lib/text";
import { useToast } from "@/hooks/use-toast";
import { useWatchlist } from "@/lib/watchlist";
import {
  compareChampions, compareItems, type MetricRow,
} from "@/lib/metaCompare";
import { counterList, fetchMatchups, matchupDisclaimer, type Matchup } from "@/lib/matchups";
import { buildShareUrl, decodeBuild, type SharedBuild } from "@/lib/buildShare";
import { listCustomItems } from "@/lib/customItems";
import { listBuilds, removeBuild, saveBuild, type SavedBuild } from "@/lib/userBuilds";
import { itemName, metricLabel, roleName, typeName } from "@/lib/gameTerms";
import { readVotes, voteBuild, type VoteDirection } from "@/lib/buildVotes";
import { claimTask } from "@/lib/pointTasks";
import { useI18n } from "@/lib/i18n";

type Tab = "campeones" | "objetos" | "builds" | "comunidad";

const TIER_BY_WEIGHT = ["", "D", "C", "B", "A", "S", "S+"];

function Portrait({ champ, className = "h-14 w-14" }: { champ: ChampionEntry; className?: string }) {
  if (champ.image_url) {
    return (
      <img
        src={champ.image_url}
        alt={champ.name}
        loading="lazy"
        className={`${className} flex-none rounded-xl object-cover object-top ring-1 ring-white/10`}
      />
    );
  }
  return (
    <div
      className={`${className} flex flex-none items-center justify-center rounded-xl bg-primary/20 text-xl font-black text-primary ring-1 ring-white/10`}
      aria-label={champ.name}
    >
      {champ.icon}
    </div>
  );
}

function ItemArt({ item, className = "h-10 w-10" }: { item: ItemEntry | null; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (item?.image_url && !failed) {
    return (
      <img
        src={item.image_url}
        alt={item.name}
        loading="lazy"
        onError={() => setFailed(true)}
        className={`${className} flex-none rounded-lg bg-white/5 object-contain ring-1 ring-white/10`}
      />
    );
  }
  return (
    <span
      className={`${className} flex flex-none items-center justify-center rounded-lg text-xs font-bold`}
      style={{
        backgroundColor: `${item?.color ?? "#8B9CD6"}25`,
        color: item?.color ?? "#8B9CD6",
      }}
    >
      {(item?.name ?? "?").slice(0, 2).toUpperCase()}
    </span>
  );
}

function formatMetric(metric: MetricRow, value: number | null) {
  if (value === null) return "—";
  if (metric.key === "tier") return TIER_BY_WEIGHT[value] ?? "—";
  return `${value}${metric.suffix}`;
}

function barWidth(metric: MetricRow, value: number | null) {
  if (value === null) return 0;
  if (metric.key === "tier") return Math.min(100, (value / 6) * 100);
  return Math.min(100, Math.max(0, value));
}

function CompareRows({ metrics, leftName, rightName }: { metrics: MetricRow[]; leftName: string; rightName: string }) {
  const { t, lang } = useI18n();
  return (
    <div className="divide-y divide-white/[0.06]">
      {metrics.map((metric) => (
        <div key={metric.key} className="px-4 py-3">
          <div className="mb-1.5 flex items-center justify-between text-xs text-[#95A4D2]">
            <span className={metric.winner === "a" ? "font-semibold text-emerald-300" : ""}>
              {formatMetric(metric, metric.a)}
            </span>
            <span className="text-[10px] uppercase tracking-[0.16em] text-[#8593BF]">
              {metricLabel(metric.label, lang)}
              {metric.lowerIsBetter ? " ↓" : ""}
            </span>
            <span className={metric.winner === "b" ? "font-semibold text-emerald-300" : ""}>
              {formatMetric(metric, metric.b)}
            </span>
          </div>
          <div className="flex items-center gap-2" aria-hidden="true">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="ml-auto h-full rounded-full bg-gradient-to-l from-primary to-[#6E8FE0]"
                style={{ width: `${barWidth(metric, metric.a)}%` }}
              />
            </div>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#6E8FE0] to-primary"
                style={{ width: `${barWidth(metric, metric.b)}%` }}
              />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function CounterPanel({
  target,
  champions,
  matchups,
}: {
  target: ChampionEntry | null;
  champions: ChampionEntry[];
  matchups: Matchup[];
}) {
  const { t, lang } = useI18n();
  const { toast } = useToast();
  const { isWatched, toggle } = useWatchlist();
  const suggestions = useMemo(
    () => (target ? counterList(target, champions, matchups, 3, lang) : []),
    [target, champions, matchups, lang]
  );

  if (!target) return null;

  return (
    <div className="surface rounded-xl p-4">
      <div className="mb-3 flex items-center gap-2">
        <Shield className="h-4 w-4 text-emerald-300" />
        <h3 className="text-sm font-semibold text-white">{t("meta.counters", { name: target.name })}</h3>
      </div>

      {suggestions.length === 0 ? (
        <p className="text-xs text-[#95A4D2]">{t("meta.noCounters")}</p>
      ) : (
        <ul className="space-y-2">
          {suggestions.map(({ champion, reasons, origin }) => {
            const watched = isWatched(slugify(champion.name));
            return (
              <li key={champion.id} className="rounded-lg border border-white/[0.07] bg-white/[0.02] p-2.5">
                <div className="flex items-center gap-2">
                  <Portrait champ={champion} className="h-9 w-9" />
                  <div className="min-w-0 flex-1">
                    <Link href={`/meta/campeones/${slugify(champion.name)}`}>
                      <span className="block cursor-pointer truncate text-sm font-medium text-white hover:text-primary">
                        {champion.name}
                      </span>
                    </Link>
                    <span className="text-[11px] text-[#95A4D2]">
                      {t("common.tier")} {champion.tier} · {champion.winrate}% {t("common.winrate")}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const next = toggle(slugify(champion.name));
                      toast({
                        title: next.includes(slugify(champion.name)) ? t("meta.followed") : t("meta.unfollowed"),
                        description: t("meta.alertsBell"),
                      });
                    }}
                    aria-pressed={watched}
                    aria-label={`${watched ? t("meta.unfollow") : t("meta.follow")} ${champion.name}`}
                    className={`rounded-md border p-1.5 transition-colors ${
                      watched
                        ? "border-primary/40 bg-primary/10 text-primary"
                        : "border-white/10 text-[#8593BF] hover:text-white"
                    }`}
                  >
                    {watched ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
                  </button>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                      origin === "publicado"
                        ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/25"
                        : "bg-white/[0.06] text-[#9FAEDC] ring-1 ring-white/10"
                    }`}
                  >
                    {origin === "publicado" ? t("meta.realMatchups") : t("meta.estimated")}
                  </span>
                  <p className="min-w-0 flex-1 text-[11px] leading-relaxed text-[#9FAEDC]">
                    {reasons.join(" · ")}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-3 text-[10px] leading-relaxed text-[#8593BF]">{matchupDisclaimer(lang)}</p>
    </div>
  );
}

function SavedBuildCard({ build, champ, onShare, onRemove }: {
  build: SavedBuild;
  champ: ChampionEntry | null;
  onShare: (build: SavedBuild) => void;
  onRemove: (build: SavedBuild) => void;
}) {
  const { t, lang } = useI18n();
  return (
    <article className="surface rounded-xl p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          {champ && <Portrait champ={champ} className="h-11 w-11" />}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate text-sm font-semibold text-white">{build.champion}</span>
            <span className="chip text-[10px]">{roleName(build.role, lang)}</span>
            {build.source && (
              <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] text-primary">
                {build.source}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[11px] text-[#8593BF]">
            {new Date(build.createdAt).toLocaleDateString(lang === "es" ? "es-ES" : "en-GB")}
          </p>
        </div>
        </div>
        <div className="flex flex-none items-center gap-1">
          <button
            type="button"
            onClick={() => onShare(build)}
            aria-label={`${t("common.share")} ${build.champion}`}
            className="rounded-lg p-1.5 text-[#8593BF] transition-colors hover:bg-white/10 hover:text-white"
          >
            <Share2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onRemove(build)}
            aria-label={`${t("common.delete")} ${build.champion}`}
            className="rounded-lg p-1.5 text-[#8593BF] transition-colors hover:bg-red-500/10 hover:text-red-400"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {build.items.map((item) => (
          <span key={item} className="rounded-md bg-white/[0.05] px-2 py-0.5 text-[11px] text-[#C7D3F5]">
            {itemName(item, lang)}
          </span>
        ))}
      </div>

      {build.runes.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {build.runes.map((rune) => (
            <span key={rune} className="rounded-md border border-purple-400/20 bg-purple-500/10 px-2 py-0.5 text-[11px] text-purple-200">
              {rune}
            </span>
          ))}
        </div>
      )}

      {build.note && <p className="mt-2 text-xs text-[#9FAEDC]">{build.note}</p>}
    </article>
  );
}

function CommunityBuildCard({ build, champ, onCopy, onFollow, onVote }: {
  build: BuildEntry;
  champ: ChampionEntry | null;
  onCopy: (build: BuildEntry) => void;
  onFollow: (build: BuildEntry) => void;
  onVote: (build: BuildEntry, direction: VoteDirection) => void;
}) {
  const { t, lang } = useI18n();
  const [votes, setVotes] = useState(() => readVotes());
  const base = build.votes ?? 0;
  const score = Math.max(0, base + (votes[String(build.id)] ?? 0));

  return (
    <article className="surface rounded-xl p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          {champ && (
            <Link href={`/meta/campeones/${slugify(champ.name)}`}>
              <Portrait champ={champ} className="h-11 w-11 cursor-pointer" />
            </Link>
          )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/meta/campeones/${slugify(build.champion)}`}>
              <span className="cursor-pointer truncate text-sm font-semibold text-white hover:text-primary">
                {build.champion}
              </span>
            </Link>
            <span className="chip text-[10px]">{roleName(build.role, lang)}</span>
          </div>
          <p className="mt-0.5 text-[11px] text-[#95A4D2]">
            {build.winrate}% {t("common.winrate")}
            {build.author ? ` · ${build.author}` : ""}
            {build.patch ? ` · ${t("common.patch")} ${build.patch}` : ""}
          </p>
        </div>
        </div>
        <div className="flex flex-none gap-1.5">
          <Button
            size="sm"
            variant="outline"
            onClick={() => onFollow(build)}
            className="border-white/15 text-[#C7D3F5] hover:text-white"
          >
            <Bell className="mr-1 h-3.5 w-3.5" /> {t("meta.follow")}
          </Button>
          <Button size="sm" onClick={() => onCopy(build)} className="bg-primary text-white hover:bg-primary/90">
            {t("common.copy")}
          </Button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {build.items.map((item, index) => (
          <span key={`${build.id}-${index}`} className="rounded-md bg-white/[0.05] px-2 py-0.5 text-[11px] text-[#C7D3F5]">
            {itemName(item, lang)}
          </span>
        ))}
      </div>

      <div className="mt-3 flex items-center gap-2 border-t border-white/[0.06] pt-2">
        <button
          type="button"
          onClick={() => {
            onVote(build, 1);
            setVotes(readVotes());
          }}
          aria-pressed={votes[String(build.id)] === 1}
          aria-label={t("meta.voteUp")}
          className={`flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] transition-colors ${
            votes[String(build.id)] === 1
              ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-300"
              : "border-white/10 text-[#8593BF] hover:text-white"
          }`}
        >
          <ThumbsUp className="h-3 w-3" />
        </button>
        <button
          type="button"
          onClick={() => {
            onVote(build, -1);
            setVotes(readVotes());
          }}
          aria-pressed={votes[String(build.id)] === -1}
          aria-label={t("meta.voteDown")}
          className={`flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] transition-colors ${
            votes[String(build.id)] === -1
              ? "border-red-400/40 bg-red-500/10 text-red-300"
              : "border-white/10 text-[#8593BF] hover:text-white"
          }`}
        >
          <ThumbsDown className="h-3 w-3" />
        </button>
        <span className="text-[11px] tabular-nums text-[#9FAEDC]">{t("meta.votes", { count: score })}</span>
        {build.votes !== undefined && (
          <span className="text-[10px] text-[#6F7CA8]">
            ({base} {lang === "es" ? "del equipo" : "team"})
          </span>
        )}
      </div>
    </article>
  );
}

function BuildDiff({ builds }: { builds: SavedBuild[] }) {
  const { t, lang } = useI18n();
  const [aId, setAId] = useState<string>(builds[0]?.id ?? "");
  const [bId, setBId] = useState<string>(builds[1]?.id ?? builds[0]?.id ?? "");

  const a = builds.find((build) => build.id === aId) ?? builds[0];
  const b = builds.find((build) => build.id === bId) ?? builds[1];

  if (!a || !b) return null;

  const aItems = new Set(a.items.map((item) => item.toLowerCase()));
  const bItems = new Set(b.items.map((item) => item.toLowerCase()));
  const aRunes = new Set(a.runes.map((rune) => rune.toLowerCase()));
  const bRunes = new Set(b.runes.map((rune) => rune.toLowerCase()));

  const onlyA = a.items.filter((item) => !bItems.has(item.toLowerCase())).map((item) => itemName(item, lang));
  const onlyB = b.items.filter((item) => !aItems.has(item.toLowerCase())).map((item) => itemName(item, lang));
  const onlyARunes = a.runes.filter((rune) => !bRunes.has(rune.toLowerCase()));
  const onlyBRunes = b.runes.filter((rune) => !aRunes.has(rune.toLowerCase()));

  const selectClass =
    "w-full rounded-lg border border-white/10 bg-[#080F2A] px-3 py-2 text-sm text-white focus:border-primary/50 focus:outline-none";

  return (
    <div className="surface rounded-xl p-4">
      <div className="mb-3 flex items-center gap-2">
        <GitCompare className="h-4 w-4 text-primary" />
        <h2 className="text-sm font-semibold text-white">{t("meta.compareBuilds")}</h2>
      </div>
      <p className="mb-3 text-[11px] text-[#8593BF]">{t("meta.compareBuildsHint")}</p>

      <div className="grid grid-cols-2 gap-2">
        <select value={a.id} onChange={(event) => setAId(event.target.value)} aria-label="A" className={selectClass}>
          {builds.map((build) => (
            <option key={build.id} value={build.id}>
              {build.champion} · {roleName(build.role, lang)}
            </option>
          ))}
        </select>
        <select value={b.id} onChange={(event) => setBId(event.target.value)} aria-label="B" className={selectClass}>
          {builds.map((build) => (
            <option key={build.id} value={build.id}>
              {build.champion} · {roleName(build.role, lang)}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-3 space-y-1.5 text-[11px]">
        <p className="text-[#C7D3F5]">
          <span className="font-semibold text-white">{t("meta.buildDiffRemoved")}: </span>
          {onlyA.length ? onlyA.join(", ") : t("meta.buildDiffSame")}
        </p>
        <p className="text-[#C7D3F5]">
          <span className="font-semibold text-white">{t("meta.buildDiffAdded")}: </span>
          {onlyB.length ? onlyB.join(", ") : t("meta.buildDiffSame")}
        </p>
        {onlyARunes.length > 0 || onlyBRunes.length > 0 ? (
          <p className="text-purple-200">
            <span className="font-semibold text-white">{t("common.runes")}: </span>
            {[...onlyARunes, ...onlyBRunes].join(", ")}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export default function MetaComparar() {
  const { t, lang } = useI18n();
  const params = useParams<{ a?: string; b?: string }>();
  const { toast } = useToast();
  const { toggle } = useWatchlist();
  const [champions, setChampions] = useState<ChampionEntry[]>([]);
  const [items, setItems] = useState<ItemEntry[]>([]);
  const [runes, setRunes] = useState<RuneEntry[]>([]);
  const [community, setCommunity] = useState<BuildEntry[]>([]);
  const [matchups, setMatchups] = useState<Matchup[]>([]);
  const [customItems, setCustomItems] = useState<ItemEntry[]>(() => listCustomItems());
  const [patchDate, setPatchDate] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("campeones");

  const [leftId, setLeftId] = useState<number | null>(null);
  const [rightId, setRightId] = useState<number | null>(null);
  const [itemAId, setItemAId] = useState<number | null>(null);
  const [itemBId, setItemBId] = useState<number | null>(null);

  const [builds, setBuilds] = useState<SavedBuild[]>([]);
  const [shared, setShared] = useState<SharedBuild | null>(null);
  const [sharedError, setSharedError] = useState("");

  const allItems = useMemo(() => [...customItems, ...items], [customItems, items]);

  useEffect(() => {
    setBuilds(listBuilds());
    setCustomItems(listCustomItems());

    const token = new URLSearchParams(window.location.search).get("build");
    if (token) {
      const result = decodeBuild(token);
      if (result.ok) {
        setShared(result.build);
        setTab("builds");
      } else {
        setSharedError(result.error);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all([
      fetchChampions(),
      fetchItems(),
      fetchRunes(),
      fetchPatches(),
      fetchBuilds(),
      fetchMatchups(),
    ])
      .then(([champList, itemList, runeList, patchList, buildList, matchupList]) => {
        if (!active) return;
        setChampions(champList);
        setItems(itemList);
        setRunes(runeList);
        setCommunity(buildList);
        setMatchups(matchupList);
        setPatchDate(patchList[0]?.date ?? null);

        const bySlug = (slug?: string) =>
          slug ? champList.find((champ) => slugify(champ.name) === slug.toLowerCase()) : undefined;

        setLeftId(bySlug(params?.a)?.id ?? champList[0]?.id ?? null);
        setRightId(bySlug(params?.b)?.id ?? champList[1]?.id ?? null);
        setItemAId(itemList[0]?.id ?? null);
        setItemBId(itemList[1]?.id ?? null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
    // Solo la primera carga: después manda la selección del usuario.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const left = useMemo(() => champions.find((champ) => champ.id === leftId) ?? null, [champions, leftId]);
  const right = useMemo(() => champions.find((champ) => champ.id === rightId) ?? null, [champions, rightId]);

  /** Imagen del campeón para cada equipamiento, buscada por nombre. */
  const championByName = useMemo(() => {
    const map = new Map<string, ChampionEntry>();
    for (const champ of champions) map.set(slugify(champ.name), champ);
    return map;
  }, [champions]);

  const champOf = (name: string) => championByName.get(slugify(name)) ?? null;

  const championComparison = useMemo(
    () => (left && right ? compareChampions(left, right, lang) : null),
    [left, right, lang]
  );

  const itemA = useMemo(() => allItems.find((item) => item.id === itemAId) ?? null, [allItems, itemAId]);
  const itemB = useMemo(() => allItems.find((item) => item.id === itemBId) ?? null, [allItems, itemBId]);
  const itemComparison = useMemo(
    () => (itemA && itemB ? compareItems(itemA, itemB, lang) : null),
    [itemA, itemB, lang]
  );

  // Comparar algo consigo mismo no aporta nada: se avisa en vez de mostrar un empate falso.
  const sameChampion = !!left && !!right && left.id === right.id;
  const sameItem = !!itemA && !!itemB && itemA.id === itemB.id;

  // Cada pareja comparada tiene su propia URL: sirve para compartir y para buscar.
  useEffect(() => {
    if (!left || !right) return;
    setPageMeta(
      t("meta.vsTitle", { a: left.name, b: right.name }),
      t("meta.vsDescription", { a: left.name, b: right.name })
    );
  }, [left, right, t]);

  useEffect(() => {
    if (loading || !left || !right) return;
    const base = import.meta.env.BASE_URL.replace(/\/$/, "");
    const url = `${base}/meta/comparar/${slugify(left.name)}/vs/${slugify(right.name)}`;
    if (window.location.pathname !== url) {
      window.history.replaceState(null, "", url);
    }
  }, [loading, left, right]);

  function handleShare(build: SavedBuild) {
    const url = buildShareUrl(window.location.origin, import.meta.env.BASE_URL, {
      champion: build.champion,
      role: build.role,
      items: build.items,
      runes: build.runes,
      note: build.note,
    });
    void navigator.clipboard
      .writeText(url)
      .then(() => toast({ title: t("common.copied"), description: t("meta.shareHint") }))
      .catch(() => window.prompt(t("meta.shareHint"), url));
  }

  function handleRemove(build: SavedBuild) {
    setBuilds(removeBuild(build.id));
  }

  function handleSaved(build: SavedBuild) {
    setBuilds(listBuilds());
    setShared(null);
    toast({
      title: t("meta.itemSaved"),
      description: `${build.champion} · ${roleName(build.role, lang)}`,
    });
  }

  function handleCopyCommunity(build: BuildEntry) {
    const result = saveBuild({
      champion: build.champion,
      role: build.role,
      items: build.items,
      note: `${build.winrate}% ${t("common.winrate")}`,
      source: build.author ? `${lang === "es" ? "Comunidad" : "Community"} · ${build.author}` : "Comunidad",
    });
    if (!result.ok) {
      toast({ title: t("common.none"), description: result.error, variant: "destructive" });
      return;
    }
    setBuilds(result.builds);
    // Crear una build suma puntos (el servidor limita a una vez al día).
    void claimTask("build");
    toast({
      title: t("meta.saveToMine"),
      description: `${build.champion} · ${roleName(build.role, lang)}`,
    });
  }

  function handleFollowCommunity(build: BuildEntry) {
    const slug = slugify(build.champion);
    const next = toggle(slug);
    toast({
      title: next.includes(slug) ? t("meta.followed") : t("meta.unfollowed"),
      description: t("meta.alertsBell"),
    });
  }

  function handleVote(build: BuildEntry, direction: VoteDirection) {
    voteBuild(build.id, direction);
    // Dar me gusta suma puntos (una vez al día); el voto negativo no suma.
    if (direction === 1) void claimTask("me-gusta-build");
  }

  if (loading) {
    return (
      <div className="min-h-screen pt-24 pb-16">
        <div className="mx-auto max-w-5xl space-y-4 px-4 sm:px-6 lg:px-8">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-72 w-full rounded-2xl" />
          <Skeleton className="h-48 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  const tabs: { id: Tab; label: string; icon: typeof GitCompare }[] = [
    { id: "campeones", label: t("meta.tabChampions"), icon: Swords },
    { id: "objetos", label: t("meta.tabItems"), icon: Star },
    { id: "builds", label: t("meta.tabBuilds"), icon: Package },
    { id: "comunidad", label: t("meta.tabCommunity"), icon: Users },
  ];

  return (
    <div className="min-h-screen pt-24 pb-16">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <Link href="/meta/campeones">
          <span className="mb-4 inline-flex cursor-pointer items-center gap-1.5 text-sm text-[#9FAEDC] transition-colors hover:text-white">
            <ArrowLeft className="h-4 w-4" />
            {t("champ.backTierList")}
          </span>
        </Link>

        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="label mb-1.5">{t("meta.tools")}</p>
            <h1 className="text-3xl font-bold text-white">{t("meta.compareTitle")}</h1>
            <p className="mt-1 text-[#AABAEA]">{t("meta.compareSubtitle")}</p>
          </div>
          <Freshness date={patchDate} label={t("nav.meta")} />
        </div>

        <div className="mb-6 inline-flex flex-wrap rounded-xl border border-white/10 bg-[#080F2A]/60 p-1">
          {tabs.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setTab(option.id)}
              aria-pressed={tab === option.id}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                tab === option.id
                  ? "bg-primary/20 text-white ring-1 ring-primary/40"
                  : "text-[#9FAEDC] hover:text-white"
              }`}
            >
              <option.icon className="h-4 w-4" />
              {option.label}
            </button>
          ))}
        </div>

        {sharedError && (
          <p className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {sharedError}
          </p>
        )}

        {tab === "campeones" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {[
                { label: t("meta.championA"), value: leftId, set: setLeftId },
                { label: t("meta.championB"), value: rightId, set: setRightId },
              ].map((picker) => (
                <label key={picker.label} className="block">
                  <span className="label mb-1.5 block">{picker.label}</span>
                  <select
                    value={picker.value ?? ""}
                    onChange={(event) => picker.set(event.target.value ? Number(event.target.value) : null)}
                    aria-label={picker.label}
                    className="w-full rounded-lg border border-white/10 bg-[#080F2A] px-3 py-2.5 text-sm text-white focus:border-primary/50 focus:outline-none"
                  >
                    <option value="">{t("meta.chooseChampion")}</option>
                    {champions.map((champ) => (
                      <option key={champ.id} value={champ.id}>
                        {champ.name} · {champ.tier} ({roleName(champ.role, lang)})
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>

            <div
              className="surface surface-glow overflow-hidden rounded-2xl"
              style={{ "--glow": "263 62% 55%" } as CSSProperties}
            >
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-white/[0.07] p-4 sm:gap-6 sm:p-5">
                <div className="min-w-0 text-left">
                  <div className="mb-2 flex items-center gap-3">
                    {left && <Portrait champ={left} className="h-14 w-14 sm:h-16 sm:w-16" />}
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-white sm:text-base">
                        {left?.name ?? t("meta.notChosen")}
                      </div>
                      <div className="text-xs text-[#95A4D2]">{left ? roleName(left.role, lang) : "—"}</div>
                    </div>
                  </div>
                  {left && (
                    <span
                      className="chip"
                      style={{
                        color: tierColor(left.tier),
                        borderColor: `${tierColor(left.tier)}55`,
                        background: `${tierColor(left.tier)}1f`,
                      }}
                    >
                      {t("common.tier")} {left.tier}
                    </span>
                  )}
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.05]">
                  <Swords className="h-4 w-4 text-[#B9C6EE]" />
                </div>
                <div className="min-w-0 text-right">
                  <div className="mb-2 flex flex-row-reverse items-center gap-3">
                    {right && <Portrait champ={right} className="h-14 w-14 sm:h-16 sm:w-16" />}
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-white sm:text-base">
                        {right?.name ?? t("meta.notChosen")}
                      </div>
                      <div className="text-xs text-[#95A4D2]">{right ? roleName(right.role, lang) : "—"}</div>
                    </div>
                  </div>
                  {right && (
                    <span
                      className="chip"
                      style={{
                        color: tierColor(right.tier),
                        borderColor: `${tierColor(right.tier)}55`,
                        background: `${tierColor(right.tier)}1f`,
                      }}
                    >
                      {t("common.tier")} {right.tier}
                    </span>
                  )}
                </div>
              </div>

              {championComparison && left && right && !sameChampion ? (
                <>
                  <div className="border-b border-white/[0.07] px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Trophy className="h-4 w-4 text-yellow-400" />
                      <p className="text-xs text-[#C7D3F5]">{championComparison.verdict}</p>
                    </div>
                  </div>
                  <CompareRows metrics={championComparison.metrics} leftName={left.name} rightName={right.name} />
                </>
              ) : (
                <p className="px-4 py-6 text-center text-sm text-[#95A4D2]">
                  {sameChampion ? t("meta.pickTwoDifferent") : t("meta.chooseTwo")}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <CounterPanel target={left} champions={champions} matchups={matchups} />
              <CounterPanel target={right} champions={champions} matchups={matchups} />
            </div>
          </div>
        )}

        {tab === "objetos" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {[
                { label: t("meta.itemA"), value: itemAId, set: setItemAId },
                { label: t("meta.itemB"), value: itemBId, set: setItemBId },
              ].map((picker) => (
                <label key={picker.label} className="block">
                  <span className="label mb-1.5 block">{picker.label}</span>
                  <select
                    value={picker.value ?? ""}
                    onChange={(event) => picker.set(Number(event.target.value))}
                    className="w-full rounded-lg border border-white/10 bg-[#080F2A] px-3 py-2.5 text-sm text-white focus:border-primary/50 focus:outline-none"
                  >
                    <option value="" disabled>
                      {t("meta.chooseItem")}
                    </option>
                    {allItems.map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {itemName(entry.name, lang)}
                        {entry.id >= 900000 ? ` ${t("common.mine")}` : ""} · {entry.tier}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>

            <div className="surface overflow-hidden rounded-2xl">
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-white/[0.07] p-4">
                <div className="flex min-w-0 items-center gap-2 text-left">
                  {itemA && <ItemArt item={itemA} />}
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-white">
                      {itemA ? itemName(itemA.name, lang) : t("meta.notChosen")}
                    </div>
                    <div className="text-[11px] text-[#95A4D2]">
                      {itemA
                        ? `${roleName(itemA.role, lang)} · ${t("common.type")} ${typeName(itemA.type, lang)}`
                        : "—"}
                    </div>
                  </div>
                </div>
                <div className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.05]">
                  <GitCompare className="h-4 w-4 text-[#B9C6EE]" />
                </div>
                <div className="flex min-w-0 flex-row-reverse items-center gap-2 text-right">
                  {itemB && <ItemArt item={itemB} />}
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-white">
                      {itemB ? itemName(itemB.name, lang) : t("meta.notChosen")}
                    </div>
                    <div className="text-[11px] text-[#95A4D2]">
                      {itemB
                        ? `${roleName(itemB.role, lang)} · ${t("common.type")} ${typeName(itemB.type, lang)}`
                        : "—"}
                    </div>
                  </div>
                </div>
              </div>

              {itemComparison && itemA && itemB && !sameItem ? (
                <>
                  <div className="border-b border-white/[0.07] px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Trophy className="h-4 w-4 text-yellow-400" />
                      <p className="text-xs text-[#C7D3F5]">{itemComparison.verdict}</p>
                    </div>
                  </div>
                  <CompareRows metrics={itemComparison.metrics} leftName={itemName(itemA.name, lang)} rightName={itemName(itemB.name, lang)} />
                </>
              ) : (
                <p className="px-4 py-6 text-center text-sm text-[#95A4D2]">
                  {sameItem ? t("meta.pickTwoDifferent") : t("meta.chooseTwoItems")}
                </p>
              )}
            </div>

            <div className="surface flex flex-wrap items-center gap-3 rounded-xl p-4">
              <Star className="h-5 w-5 flex-none text-primary" />
              <p className="min-w-0 flex-1 text-xs text-[#AABAEA]">{t("meta.missingItem")}</p>
              <Link href="/meta/items">
                <Button size="sm" variant="outline" className="border-white/15 text-[#C7D3F5] hover:text-white">
                  {t("meta.addOwnItem")}
                </Button>
              </Link>
            </div>
          </div>
        )}

        {tab === "builds" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.1fr_1fr]">
            <BuildEditor
              champions={champions}
              items={allItems}
              runes={runes}
              initial={shared}
              onSaved={handleSaved}
            />

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">{t("meta.myBuilds", { count: builds.length })}</h2>
                <button
                  type="button"
                  onClick={() => setTab("comunidad")}
                  className="text-[11px] text-[#8593BF] hover:text-white"
                >
                  {t("meta.seeCommunity")}
                </button>
              </div>

              {builds.length === 0 ? (
                <div className="surface rounded-xl p-8 text-center">
                  <Package className="mx-auto mb-2 h-8 w-8 text-[#8593BF]" />
                  <p className="text-sm text-[#C7D3F5]">{t("meta.noBuilds")}</p>
                  <p className="mt-1 text-xs text-[#8593BF]">{t("meta.noBuildsHint")}</p>
                </div>
              ) : (
                builds.map((build) => (
                  <SavedBuildCard
                    key={build.id}
                    build={build}
                    champ={champOf(build.champion)}
                    onShare={handleShare}
                    onRemove={handleRemove}
                  />
                ))
              )}

              {builds.length > 1 && <BuildDiff builds={builds} />}

              <div className="surface flex items-center gap-3 rounded-xl p-4">
                <Trophy className="h-5 w-5 flex-none text-yellow-400" />
                <p className="text-xs text-[#AABAEA]">{t("meta.shareHint")}</p>
                <Star className="ml-auto h-4 w-4 flex-none text-primary/60" />
              </div>
            </div>
          </div>
        )}

        {tab === "comunidad" && (
          <div className="space-y-3">
            <div className="surface flex flex-wrap items-center gap-3 rounded-xl p-4">
              <Users className="h-5 w-5 flex-none text-primary" />
              <p className="min-w-0 flex-1 text-xs text-[#AABAEA]">{t("meta.communityHint")}</p>
            </div>

            {community.length === 0 ? (
              <div className="surface rounded-xl p-8 text-center">
                <Package className="mx-auto mb-2 h-8 w-8 text-[#8593BF]" />
                <p className="text-sm text-[#C7D3F5]">{t("meta.noCommunity")}</p>
                <p className="mt-1 text-xs text-[#8593BF]">{t("meta.noCommunityHint")}</p>
              </div>
            ) : (
              community.map((build) => (
                <CommunityBuildCard
                  key={build.id}
                  build={build}
                  champ={champOf(build.champion)}
                  onCopy={handleCopyCommunity}
                  onFollow={handleFollowCommunity}
                  onVote={handleVote}
                />
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
