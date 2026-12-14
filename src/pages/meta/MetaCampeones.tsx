import { useEffect, useState } from "react";
import { Link } from "wouter";
import { GitCompare, Search, Star, Trophy, Users } from "lucide-react";
import { fetchChampions, fetchPatches, updateContent, type ChampionEntry } from "@/lib/content";
import Freshness from "@/components/visual/Freshness";
import { setPageMeta } from "@/lib/seo";
import { useAppAuth } from "@/contexts/AuthContext";
import { useLatestPatch } from "@/hooks/useLatestPatch";
import { useToast } from "@/hooks/use-toast";
import {
  castChampionVote, fetchChampionRanking, fetchMyChampionVote, type ChampionVote,
} from "@/lib/votes";
import { slugify } from "@/lib/text";
import { tierAura, tierColor } from "@/lib/tier";
import { Reveal, Skeleton } from "@/components/visual/Decor";
import { Card } from "@/components/visual/Card";
import { withViewTransition } from "@/lib/viewTransition";
import { useWatchlist } from "@/lib/watchlist";
import { useIsMobile } from "@/hooks/use-mobile";
import { roleName } from "@/lib/gameTerms";
import { useI18n } from "@/lib/i18n";

const tierColors: Record<string, string> = {
  "S+": "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  "S": "bg-purple-500/20 text-purple-400 border-purple-500/30",
  "A": "bg-blue-500/20 text-blue-400 border-blue-500/30",
  "B": "bg-green-500/20 text-green-400 border-green-500/30",
  "C": "bg-gray-500/20 text-gray-400 border-gray-500/30",
  "D": "bg-red-500/20 text-red-400 border-red-500/30",
};

const TIERS = ["S+", "S", "A", "B", "C", "D"] as const;

const roles = ["Todos", "Jungla", "Mid", "Baron", "Support", "Cazador"];

function ChampionIcon({ imageUrl, icon, name, tier }: { imageUrl?: string | null; icon: string; name: string; tier?: string }) {
  const [errored, setErrored] = useState(false);
  return (
    <div
      className="w-10 h-10 rounded-xl bg-primary/15 flex items-center justify-center text-xs font-bold text-primary flex-none overflow-hidden ring-1 ring-white/10 transition-transform duration-300 group-hover/champ:scale-105"
      style={tier ? { boxShadow: `0 0 0 1.5px ${tierColor(tier)}, 0 10px 24px -14px ${tierColor(tier)}` } : undefined}
    >
      {imageUrl && !errored ? (
        <img
          key={imageUrl}
          src={imageUrl}
          alt={name}
          width={40}
          height={40}
          decoding="async"
          className="h-full w-full object-cover"
          onError={() => setErrored(true)}
        />
      ) : (
        <span>{icon}</span>
      )}
    </div>
  );
}

function TierEditCell({ champ, onRefresh }: { champ: ChampionEntry; onRefresh: () => Promise<void> }) {
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  async function handleTierChange(newTier: string) {
    setSaving(true);
    try {
      await updateContent("champions", champ.id, {
        name: champ.name,
        role: champ.role,
        tier: newTier,
        winrate: champ.winrate,
        pickrate: champ.pickrate,
        banrate: champ.banrate,
        icon: champ.icon,
        image_url: champ.image_url,
      });
      await onRefresh();
    } finally {
      setSaving(false);
      setEditing(false);
    }
  }

  if (editing) {
    return (
      <div className="flex items-center justify-center gap-1">
        <select
          autoFocus
          defaultValue={champ.tier}
          disabled={saving}
          onChange={(e) => void handleTierChange(e.target.value)}
          onBlur={() => setEditing(false)}
          className="bg-[#080F2A] border border-primary/40 text-white text-xs rounded-md px-1.5 py-0.5 focus:outline-none focus:border-primary cursor-pointer"
          data-testid={`tier-select-${champ.id}`}
        >
          {TIERS.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center gap-1.5 group/tier">
      <span className={`inline-block text-xs px-2.5 py-0.5 rounded-full border font-bold ${tierColors[champ.tier]}`}>
        {champ.tier}
      </span>
      <button
        data-testid={`edit-tier-${champ.id}`}
        onClick={() => setEditing(true)}
        title={t("meta.editTier")}
        className="opacity-0 group-hover/tier:opacity-100 transition-opacity text-[#95A4D2] hover:text-primary"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
          <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
        </svg>
      </button>
    </div>
  );
}

export default function MetaCampeones() {
  const { t, lang } = useI18n();
  // Solo se dibuja una de las dos vistas: la tabla (PC) o las filas (móvil).
  const isMobile = useIsMobile();
  const patch = useLatestPatch();

  useEffect(() => {
    setPageMeta(
      lang === "es"
        ? "Meta campeones – WR Hub | Lista de niveles Wild Rift"
        : "Champion meta – WR Hub | Wild Rift tier list",
      lang === "es"
        ? `Lista de niveles de campeones actualizada para Wild Rift parche ${patch}. Consulta victorias, elección y bloqueo de cada campeón por rol: jungla, medio, barón, apoyo y tirador.`
        : `Wild Rift champion tier list updated for patch ${patch}. Check winrate, pickrate and banrate for every champion by role: jungle, mid, baron, support and marksman.`
    );
  }, [patch, lang]);

  const { isAdmin, user } = useAppAuth();
  const { toast } = useToast();
  const { watchlist, isWatched } = useWatchlist();
  const [view, setView] = useState<"tier" | "community">("tier");
  const [selectedRole, setSelectedRole] = useState("Todos");
  const [query, setQuery] = useState("");
  const [onlyWatched, setOnlyWatched] = useState(false);
  const [sortBy, setSortBy] = useState<"tier" | "winrate" | "pickrate">("tier");
  const [champions, setChampions] = useState<ChampionEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [votes, setVotes] = useState<ChampionVote[]>([]);
  const [myVote, setMyVote] = useState<number | null>(null);
  const [votingId, setVotingId] = useState<number | null>(null);
  const [patchDate, setPatchDate] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const [data, patchList] = await Promise.all([fetchChampions(), fetchPatches()]);
        setChampions(data);
        setPatchDate(patchList[0]?.date ?? null);
      } catch {
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  useEffect(() => {
    let active = true;
    void fetchChampionRanking(patch).then((ranking) => {
      if (active) setVotes(ranking);
    });
    void fetchMyChampionVote(patch).then((vote) => {
      if (active) setMyVote(vote);
    });
    return () => {
      active = false;
    };
  }, [patch]);

  async function handleVote(championId: number) {
    setVotingId(championId);
    try {
      const points = await castChampionVote(patch, championId);
      const [ranking, mine] = await Promise.all([
        fetchChampionRanking(patch),
        fetchMyChampionVote(patch),
      ]);
      setVotes(ranking);
      setMyVote(mine);
      toast({
        title: points > 0 ? t("champ.votePoints", { count: points }) : t("champ.voteUpdated"),
        description: t("champ.voteDescPatch", { patch }),
      });
    } catch (err) {
      toast({
        title: t("champ.voteError"),
        description: err instanceof Error ? err.message : t("champ.tryAgain"),
        variant: "destructive",
      });
    } finally {
      setVotingId(null);
    }
  }

  const tierOrder = ["S+", "S", "A", "B", "C", "D"];

  const search = query.trim().toLowerCase();

  /** Cambiar de pestaña o de orden entra con la transición del navegador. */
  function changeView(next: "tier" | "community") {
    if (next === view) return;
    withViewTransition(() => setView(next));
  }

  const filtered = champions
    .filter((c) => selectedRole === "Todos" || c.role === selectedRole)
    .filter((c) => !onlyWatched || isWatched(slugify(c.name)))
    .filter((c) => !search || c.name.toLowerCase().includes(search))
    .sort((a, b) => {
      if (sortBy === "tier") return tierOrder.indexOf(a.tier) - tierOrder.indexOf(b.tier);
      if (sortBy === "winrate") return b.winrate - a.winrate;
      return b.pickrate - a.pickrate;
    });

  const community = votes
    .map((vote) => ({ vote, champ: champions.find((champ) => champ.id === vote.championId) }))
    .filter((entry): entry is { vote: ChampionVote; champ: ChampionEntry } => !!entry.champ);
  const totalVotes = votes.reduce((sum, vote) => sum + vote.votes, 0);

  const top5Winrate = [...champions]
    .sort((a, b) => b.winrate - a.winrate)
    .slice(0, 5);

  // Escala ajustada a los datos reales: antes estaba fijada en [44, 58] y
  // dejaba las barras fuera del área visible.
  const winrates = top5Winrate.map((c) => c.winrate);
  const winrateDomain: [number, number] = winrates.length
    ? [Math.floor(Math.min(...winrates) - 1), Math.ceil(Math.max(...winrates) + 1)]
    : [0, 100];

  if (loading) {
    return (
      <div className="min-h-screen pt-24 pb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-24 w-full rounded-2xl" />
          <div className="space-y-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full rounded-xl" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-24 pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="label mb-1.5">{lang === "es" ? "Temporada en curso" : "Current season"}</p>
            <h1 className="text-3xl font-bold text-white mb-2">{t("meta.championsTitle")}</h1>
            <p className="text-[#AABAEA]">{t("meta.championsSubtitle", { patch })}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Freshness date={patchDate} label={t("nav.meta")} />
            <span className="chip px-3 py-1.5 text-[#C7D3F5]">
              {t("meta.livePatch", { patch })}
            </span>
            <Link href="/meta/comparar">
              <span className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-xs font-medium text-[#C7D3F5] transition-colors hover:bg-white/10 hover:text-white">
                <GitCompare className="h-3.5 w-3.5" />
                {t("nav.compare")}
              </span>
            </Link>
          </div>
        </div>

        <div className="surface-quiet flex gap-1 rounded-xl p-1 mb-6 w-fit max-w-full flex-wrap">
          <button
            onClick={() => changeView("tier")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              view === "tier" ? "bg-primary text-white" : "text-[#B9C6EE] hover:text-white hover:bg-white/5"
            }`}
          >
            {lang === "es" ? "Nivel del equipo" : "Team tier"}
          </button>
          <button
            onClick={() => changeView("community")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              view === "community" ? "bg-primary text-white" : "text-[#B9C6EE] hover:text-white hover:bg-white/5"
            }`}
            data-testid="tab-ranking-comunidad"
          >
            {lang === "es" ? "Ranking de la comunidad" : "Community ranking"}
          </button>
        </div>

        {view === "tier" && (
        <>
        {/* Winrate Chart */}
        <Reveal>
        <Card className="rounded-xl border border-white/10" pad="md">
          <h2 className="text-white font-semibold mb-4">
            {lang === "es" ? "Top 5 por victorias" : "Top 5 by winrate"}
          </h2>
          <div className="space-y-2.5">
            {top5Winrate.map((champ, i) => {
              const pct =
                ((champ.winrate - winrateDomain[0]) / (winrateDomain[1] - winrateDomain[0])) * 100;
              return (
                <div key={champ.id} className="flex items-center gap-3">
                  <span className="w-4 text-xs text-[#8E9DCB] tabular-nums">{i + 1}</span>
                  <Link href={`/meta/campeones/${slugify(champ.name)}`}>
                    <span className="flex cursor-pointer items-center gap-2">
                      <ChampionIcon imageUrl={champ.image_url} icon={champ.icon} name={champ.name} />
                      <span className="w-24 truncate text-sm font-medium text-white/90 hover:text-primary">
                        {champ.name}
                      </span>
                    </span>
                  </Link>
                  <div className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="tone-bar h-full rounded-full transition-[width] duration-700"
                      style={{
                        width: `${Math.min(Math.max(pct, 4), 100)}%`,
                        "--tone": tierAura(champ.tier),
                      } as React.CSSProperties}
                    />
                  </div>
                  <span className="w-12 text-right text-xs font-semibold text-[#C7D0EE] tabular-nums">
                    {champ.winrate}%
                  </span>
                </div>
              );
            })}
          </div>
        </Card>
        </Reveal>

        {/* Filters */}
        <div className="sticky top-16 z-20 -mx-4 mb-4 border-b border-white/[0.06] bg-[#080F2A]/85 px-4 py-3 backdrop-blur-xl sm:mx-0 sm:rounded-xl sm:border sm:px-4">
        <div className="mb-3 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="w-4 h-4 text-[#8E9DCB] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={lang === "es" ? "Buscar campeón…" : "Search champion…"}
              aria-label={lang === "es" ? "Buscar campeón" : "Search champion"}
              className="w-full bg-[#080F2A] border border-white/10 rounded-lg pl-9 pr-3 py-2 text-sm text-white placeholder:text-[#8E9DCB] focus:outline-none focus:border-primary/50"
              data-testid="champion-search"
            />
          </div>
          <button
            onClick={() => setOnlyWatched((value) => !value)}
            disabled={watchlist.length === 0}
            title={
              watchlist.length === 0
                ? lang === "es"
                  ? "Sigue campeones desde su ficha para verlos aquí"
                  : "Follow champions from their page to see them here"
                : lang === "es"
                  ? "Mostrar solo los campeones que sigues"
                  : "Show only the champions you follow"
            }
            className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
              onlyWatched
                ? "bg-primary/20 text-primary border-primary/30"
                : "surface text-[#B9C6EE] border-white/10 hover:bg-white/5 hover:text-white"
            }`}
            data-testid="filter-following"
          >
            <Star className={`w-3.5 h-3.5 ${onlyWatched ? "fill-current" : ""}`} />
            {lang === "es" ? "Siguiendo" : "Following"} ({watchlist.length})
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <div className="flex gap-2 flex-wrap">
            {roles.map((role) => (
              <button
                key={role}
                data-testid={`filter-role-${role.toLowerCase()}`}
                onClick={() => setSelectedRole(role)}
                className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all ${
                  selectedRole === role
                    ? "bg-primary text-white"
                    : "surface text-[#B9C6EE] border border-white/10 hover:bg-white/5 hover:text-white"
                }`}
              >
                {role === "Todos" ? t("updates.all") : roleName(role, lang)}
              </button>
            ))}
          </div>
          <div className="flex gap-2 sm:ml-auto">
            {(["tier", "winrate", "pickrate"] as const).map((s) => (
              <button
                key={s}
                data-testid={`sort-${s}`}
                onClick={() => setSortBy(s)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all capitalize ${
                  sortBy === s
                    ? "bg-primary/20 text-primary border border-primary/30"
                    : "text-[#95A4D2] hover:text-[#B9C6EE]"
                }`}
              >
                {s === "tier" ? t("common.tier") : s === "winrate" ? t("common.winrate") : t("common.pickrate")}
              </button>
            ))}
          </div>
        </div>

        </div>

        {/* Table */}
        <Reveal delay={70}>
        <div className="surface overflow-hidden rounded-xl">
          {!isMobile && (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.03]">
                  <th className="text-left px-4 py-3 text-[11px] font-semibold text-[#9FAEDC] uppercase tracking-[0.14em]">#</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[#9FAEDC] uppercase tracking-wider">{t("common.champion")}</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[#9FAEDC] uppercase tracking-wider">{t("common.role")}</th>
                  <th className="text-center px-4 py-3 text-xs font-semibold text-[#9FAEDC] uppercase tracking-wider">{t("common.tier")}</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-[#9FAEDC] uppercase tracking-wider">{t("common.winrate")}</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-[#9FAEDC] uppercase tracking-wider">{t("common.pickrate")}</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-[#9FAEDC] uppercase tracking-wider">{t("common.banrate")}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((champ, i) => (
                  <tr
                    key={champ.id}
                    data-testid={`champion-row-${champ.id}`}
                    className="border-b border-white/5 transition-colors hover:bg-white/[0.05]"
                    style={{ boxShadow: `inset 3px 0 0 0 ${tierColor(champ.tier)}` }}
                  >
                    <td className="px-4 py-3 text-[#8E9DCB] text-sm tabular-nums">{i + 1}</td>
                    <td className="px-4 py-3">
                      <Link href={`/meta/campeones/${slugify(champ.name)}`}>
                        <div className="flex items-center gap-3 cursor-pointer group/champ">
                          <ChampionIcon imageUrl={champ.image_url} icon={champ.icon} name={champ.name} tier={champ.tier} />
                          <span className="text-white font-medium text-sm group-hover/champ:text-primary transition-colors">
                            {champ.name}
                          </span>
                        </div>
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-[#AABAEA] text-sm">{roleName(champ.role, lang)}</td>
                    <td className="px-4 py-3 text-center">
                      {isAdmin ? (
                        <TierEditCell champ={champ} onRefresh={async () => { const data = await fetchChampions(); setChampions(data); }} />
                      ) : (
                        <span className={`inline-block text-xs px-2.5 py-0.5 rounded-full border font-bold ${tierColors[champ.tier]}`}>
                          {champ.tier}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="ml-auto w-20">
                        <div
                          className={`text-right text-sm font-semibold tabular-nums ${
                            champ.winrate >= 52 ? "text-green-400" : champ.winrate >= 49 ? "text-[#D5DEF8]" : "text-red-400"
                          }`}
                        >
                          {champ.winrate}%
                        </div>
                        <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(100, Math.max(4, (champ.winrate - 40) * 5))}%`,
                              background:
                                champ.winrate >= 52
                                  ? "linear-gradient(90deg,#1F9D63,#34D399)"
                                  : champ.winrate >= 49
                                    ? "linear-gradient(90deg,#5B3FA8,#8B6BE8)"
                                    : "linear-gradient(90deg,#9F1239,#F87171)",
                            }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right text-[#B9C6EE] text-sm">{champ.pickrate}%</td>
                    <td className="px-4 py-3 text-right text-[#9FAEDC] text-sm">{champ.banrate}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}

          {/* En móvil cada campeón va en una fila ancha: se ve todo sin arrastrar de lado. */}
          {isMobile && (
          <div className="divide-y divide-white/5" data-testid="champion-cards-movil">
            {filtered.map((champ, i) => (
              <div
                key={champ.id}
                className="flex items-center gap-2.5 px-3 py-2.5"
                style={{ boxShadow: `inset 3px 0 0 0 ${tierColor(champ.tier)}` }}
              >
                <span className="w-4 flex-none text-xs text-[#8E9DCB] tabular-nums">{i + 1}</span>
                <Link href={`/meta/campeones/${slugify(champ.name)}`}>
                  <span className="flex min-w-0 cursor-pointer items-center gap-2.5">
                    <ChampionIcon imageUrl={champ.image_url} icon={champ.icon} name={champ.name} tier={champ.tier} />
                  </span>
                </Link>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Link href={`/meta/campeones/${slugify(champ.name)}`}>
                      <span className="cursor-pointer truncate text-sm font-medium text-white">
                        {champ.name}
                      </span>
                    </Link>
                    {isAdmin ? (
                      <TierEditCell champ={champ} onRefresh={async () => { const data = await fetchChampions(); setChampions(data); }} />
                    ) : (
                      <span className={`inline-block flex-none rounded-full border px-2 py-0.5 text-[10px] font-bold ${tierColors[champ.tier]}`}>
                        {champ.tier}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-[#8E9DCB]">{roleName(champ.role, lang)}</div>
                </div>
                <div className="w-[72px] flex-none text-right text-[11px] leading-4 text-[#8E9DCB] tabular-nums">
                  <div className="truncate">{champ.pickrate}% {t("common.pickrateShort")}</div>
                  <div className="truncate">{champ.banrate}% {t("common.banrateShort")}</div>
                </div>
                <div className="w-14 flex-none text-right">
                  <div
                    className={`text-sm font-semibold tabular-nums ${
                      champ.winrate >= 52 ? "text-green-400" : champ.winrate >= 49 ? "text-[#D5DEF8]" : "text-red-400"
                    }`}
                  >
                    {champ.winrate}%
                  </div>
                  <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, Math.max(4, (champ.winrate - 40) * 5))}%`,
                        background:
                          champ.winrate >= 52
                            ? "linear-gradient(90deg,#1F9D63,#34D399)"
                            : champ.winrate >= 49
                              ? "linear-gradient(90deg,#5B3FA8,#8B6BE8)"
                              : "linear-gradient(90deg,#9F1239,#F87171)",
                      }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
          )}
          {filtered.length === 0 && (
            <div className="py-12 text-center text-[#8E9DCB]">
              {onlyWatched && !search
                ? lang === "es"
                  ? "Todavía no sigues a ningún campeón. Entra en su ficha y pulsa Seguir."
                  : "You do not follow any champion yet. Open a champion page and press Follow."
                : lang === "es"
                  ? "No hay campeones para este filtro"
                  : "No champions match this filter"}
            </div>
          )}
        </div>
        </Reveal>

        </>
        )}

        {view === "community" && (
          <div className="space-y-4">
            <div className="surface rounded-xl border border-white/10 p-5 flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-yellow-500/15 flex items-center justify-center">
                  <Trophy className="w-5 h-5 text-yellow-400" />
                </div>
                <div>
                  <h2 className="text-white font-semibold">
                    {lang === "es" ? "Clasificación de la comunidad" : "Community ranking"}
                  </h2>
                  <p className="text-[#95A4D2] text-xs mt-0.5">
                    {lang === "es"
                      ? `${totalVotes} ${totalVotes === 1 ? "voto" : "votos"} en el parche ${patch} · +5 puntos por votar`
                      : `${totalVotes} ${totalVotes === 1 ? "vote" : "votes"} in patch ${patch} · +5 points per vote`}
                  </p>
                </div>
              </div>
              <p className="sm:ml-auto text-xs text-[#8E9DCB] max-w-xs">
                {lang === "es"
                  ? "Un voto por cuenta y parche. Puedes cambiar tu pick cuando quieras."
                  : "One vote per account and patch. You can change your pick whenever you want."}
              </p>
            </div>

            <div className="surface rounded-xl border border-white/10 overflow-hidden">
              {community.length === 0 ? (
                <div className="py-16 text-center text-[#8E9DCB]">
                  <Users className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">
                    {lang === "es" ? "Todavía no hay votos este parche. ¡Sé el primero!" : "No votes in this patch yet. Be the first!"}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-white/5">
                  {community.map(({ vote, champ }, index) => {
                    const pct = totalVotes > 0 ? Math.round((vote.votes / totalVotes) * 100) : 0;
                    const isMine = myVote === champ.id;
                    return (
                      <div key={champ.id} className="flex items-center gap-3 sm:gap-4 px-4 sm:px-5 py-3.5">
                        <span className="w-6 text-[#8E9DCB] text-sm tabular-nums">{index + 1}</span>
                        <ChampionIcon imageUrl={champ.image_url} icon={champ.icon} name={champ.name} />
                        <div className="min-w-0 flex-1">
                          <Link href={`/meta/campeones/${slugify(champ.name)}`}>
                            <span className="text-white text-sm font-medium hover:text-primary cursor-pointer">
                              {champ.name}
                            </span>
                          </Link>
                          <div className="text-[#8E9DCB] text-xs">{roleName(champ.role, lang)}</div>
                          <div className="mt-1.5 h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                            <div
                              className="tone-bar h-full rounded-full"
                              style={{
                                width: `${Math.max(pct, 3)}%`,
                                "--tone": tierAura(champ.tier),
                              } as React.CSSProperties}
                            />
                          </div>
                        </div>
                        <div className="text-right flex-none">
                          <div className="text-white text-sm font-bold tabular-nums">{vote.votes}</div>
                          <div className="text-[#8E9DCB] text-[11px]">{pct}%</div>
                        </div>
                        {user ? (
                          <button
                            onClick={() => void handleVote(champ.id)}
                            disabled={votingId !== null || isMine}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex-none ${
                              isMine
                                ? "bg-primary/20 text-primary border border-primary/30"
                                : "bg-white/5 text-[#B9C6EE] border border-white/10 hover:bg-primary/20 hover:text-primary"
                            }`}
                          >
                            {isMine
                              ? lang === "es"
                                ? "Tu voto"
                                : "Your vote"
                              : votingId === champ.id
                                ? "..."
                                : lang === "es"
                                  ? "Votar"
                                  : "Vote"}
                          </button>
                        ) : (
                          <Link href="/login">
                            <span className="px-3 py-1.5 rounded-lg text-xs bg-white/5 text-[#B9C6EE] border border-white/10 cursor-pointer flex-none">
                              {lang === "es" ? "Votar" : "Vote"}
                            </span>
                          </Link>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        <p className="text-[#8593BF] text-xs text-center mt-4">
          {t("meta.updatedAuto", { patch })}
        </p>
      </div>
    </div>
  );
}