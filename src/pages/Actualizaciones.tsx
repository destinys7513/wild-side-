import { useEffect, useMemo, useState } from "react";
import { Link, useSearch } from "wouter";
import {
  ArrowRight,
  Bell,
  Search,
  Calendar,
  ChevronDown,
  LayoutGrid,
  List,
  TrendingDown,
  TrendingUp,
  Minus,
  Sparkles,
  Wrench,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/visual/Decor";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  fetchChampions,
  fetchEvents,
  fetchPatches,
  type ChampionEntry,
  type EventEntry,
  type PatchEntry,
} from "@/lib/content";
import { fetchTournaments, type Tournament } from "@/lib/tournaments";
import { useWatchlist } from "@/lib/watchlist";
import { collectChampionAlerts } from "@/lib/championAlerts";
import { mentionsChampion, slugify } from "@/lib/text";
import { localizeText, patchTypeName } from "@/lib/gameTerms";
import { changeLabel, parsePatchChanges, type ChangeKind } from "@/lib/patchChanges";
import { patchCover, type PatchCover } from "@/lib/patchArt";
import { useI18n } from "@/lib/i18n";
import { useIsMobile } from "@/hooks/use-mobile";

const patchGradients: Record<string, string> = {
  "gradient-purple": "from-purple-900/80 to-indigo-900/80",
  "gradient-blue": "from-blue-900/80 to-cyan-900/80",
  "gradient-gold": "from-yellow-900/80 to-amber-900/80",
  "gradient-red": "from-red-900/80 to-rose-900/80",
  "gradient-orange": "from-orange-900/80 to-amber-900/80",
  "gradient-teal": "from-teal-900/80 to-emerald-900/80",
  "gradient-yellow": "from-yellow-900/80 to-lime-900/80",
  "gradient-green": "from-green-900/80 to-teal-900/80",
};

const patchTypeColors: Record<string, string> = {
  "Parche": "bg-purple-500/20 text-purple-300 ring-1 ring-purple-400/25",
  "Temporada": "bg-orange-500/20 text-orange-300 ring-1 ring-orange-400/25",
  "Campeón": "bg-red-500/20 text-red-300 ring-1 ring-red-400/25",
  "Evento": "bg-green-500/20 text-green-300 ring-1 ring-green-400/25",
  "Torneo": "bg-yellow-500/20 text-yellow-300 ring-1 ring-yellow-400/25",
};

const patchTypeHex: Record<string, string> = {
  "Parche": "#A855F7",
  "Temporada": "#FB923C",
  "Campeón": "#F87171",
  "Evento": "#34D399",
  "Torneo": "#FACC15",
};

const allTypes = ["Todos", "Parche", "Temporada", "Campeón", "Evento", "Torneo"];

const changeStyles: Record<ChangeKind, { chip: string; icon: typeof TrendingUp }> = {
  buff: { chip: "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/25", icon: TrendingUp },
  nerf: { chip: "bg-red-500/15 text-red-300 ring-1 ring-red-400/25", icon: TrendingDown },
  adjust: { chip: "bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/25", icon: Minus },
  new: { chip: "bg-sky-500/15 text-sky-300 ring-1 ring-sky-400/25", icon: Sparkles },
  fix: { chip: "bg-slate-500/15 text-slate-300 ring-1 ring-slate-400/25", icon: Wrench },
};

function formatMonth(ym: string, lang: "es" | "en") {
  const [year, month] = ym.split("-");
  const label = new Intl.DateTimeFormat(lang === "es" ? "es-ES" : "en-GB", {
    month: "long",
    year: "numeric",
  }).format(new Date(`${year}-${month}-01T00:00:00`));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

type DisplayItem = {
  id: string | number;
  title: string;
  summary: string;
  date: string;
  version: string;
  type: string;
  image: string;
  image_url?: string | null;
  /** De dónde viene: los parches abren su ficha, los demás llevan a su página. */
  kind: "patch" | "event" | "tournament";
  href?: string;
  tint?: string;
};

/** Color de cada tipo, para portadas y chips. */
const typeTint: Record<string, string> = {
  Parche: "#A855F7",
  Temporada: "#FB923C",
  Campeón: "#F87171",
  Evento: "#34D399",
  Torneo: "#FACC15",
};

/** Los eventos del calendario usan sus propios nombres; aquí se unifican. */
function eventDisplayType(type: string): string {
  const value = type.trim();
  if (value === "Torneo" || value === "Temporada" || value === "Campeón" || value === "Parche") {
    return value;
  }
  return "Evento";
}

type TournamentLike = Pick<
  Tournament,
  "id" | "titulo" | "equipos" | "estado" | "campeon" | "fecha" | "createdAt"
>;

/** El título ya cita la versión: no la repetimos al pie de la tarjeta. */
function titleHasVersion(item: DisplayItem) {
  return item.title.toLowerCase().includes(item.version.toLowerCase());
}

function PatchImage({ cover, imageUrl, version, versionClassName, zoom = false }: {
  cover?: PatchCover;
  imageUrl?: string | null;
  version: string;
  versionClassName: string;
  zoom?: boolean;
}) {
  // Primero el arte del campeón, luego la imagen del parche, luego el degradado.
  const sources = [cover?.url, imageUrl].filter(Boolean) as string[];
  const [attempt, setAttempt] = useState(0);
  const source = sources[attempt];
  if (source) {
    return (
      <img
        key={source}
        src={source}
        alt={cover?.championName ?? ""}
        width={640}
        height={360}
        loading="lazy"
        decoding="async"
        className={`absolute inset-0 h-full w-full object-cover object-[center_30%] ${
          zoom ? "transition-transform duration-700 ease-out group-hover:scale-105" : ""
        }`}
        onError={() => setAttempt((value) => value + 1)}
      />
    );
  }
  return (
    <div className="absolute inset-0 flex items-center justify-center">
      <span className={versionClassName}>{version}</span>
    </div>
  );
}

export default function Actualizaciones() {
  const { t, lang } = useI18n();
  const search = useSearch();
  // El buscador global enlaza a /actualizaciones?version=7.3g: antes se ignoraba.
  const initialVersion = useMemo(() => new URLSearchParams(search).get("version") ?? "", [search]);
  const [searchQuery, setSearchQuery] = useState(initialVersion);
  const [selectedType, setSelectedType] = useState("Todos");
  const [sortBy, setSortBy] = useState<"date" | "type">("date");
  const [viewMode, setViewMode] = useState<"cards" | "list">("cards");
  const isMobile = useIsMobile();
  const [mobileLimit, setMobileLimit] = useState(20);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<DisplayItem | null>(null);

  const [patches, setPatches] = useState<PatchEntry[]>([]);
  const [champions, setChampions] = useState<ChampionEntry[]>([]);
  const [events, setEvents] = useState<EventEntry[]>([]);
  const [tournaments, setTournaments] = useState<TournamentLike[]>([]);
  const [loading, setLoading] = useState(true);
  const [onlyWatched, setOnlyWatched] = useState(false);
  const { watchlist } = useWatchlist();

  // Al cambiar de filtro se vuelve a empezar por las 20 primeras.
  useEffect(() => {
    setMobileLimit(20);
  }, [searchQuery, selectedType, sortBy, onlyWatched]);

  useEffect(() => {
    async function load() {
      try {
        const [patchList, champList, eventList, tournamentList] = await Promise.all([
          fetchPatches(),
          fetchChampions(),
          fetchEvents(),
          fetchTournaments().catch(() => []),
        ]);
        setPatches(patchList);
        setChampions(champList);
        setEvents(eventList);
        setTournaments(tournamentList);
      } catch {
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  // Al cambiar la URL desde el buscador, se aplica la versión pedida.
  useEffect(() => {
    setSearchQuery(initialVersion);
  }, [initialVersion]);

  const watchedChampions = useMemo(
    () => champions.filter((champ) => watchlist.includes(slugify(champ.name))),
    [champions, watchlist]
  );

  const alerts = useMemo(
    () => collectChampionAlerts(patches, champions, watchlist, 5),
    [patches, champions, watchlist]
  );

  // Un solo flujo: parches, eventos del calendario y torneos del hub. Los
  // eventos de tipo "Parche" se omiten porque ya están como parche.
  const displayItems: DisplayItem[] = useMemo(() => {
    const patchItems: DisplayItem[] = patches.map((p) => ({
      id: p.id,
      title: p.title,
      summary: p.summary,
      date: p.date,
      version: p.version,
      type: p.type,
      image: p.image,
      image_url: p.image_url,
      kind: "patch",
    }));

    const eventItems: DisplayItem[] = events
      .filter((event) => eventDisplayType(event.type) !== "Parche")
      .map((event) => {
        const type = eventDisplayType(event.type);
        return {
          id: `event-${event.id}`,
          title: event.title,
          summary: event.description || t("cal.subtitle"),
          date: event.date,
          version: "",
          type,
          image: "",
          image_url: null,
          kind: "event" as const,
          href: "/calendario",
          tint: event.color || typeTint[type],
        };
      });

    const tournamentItems: DisplayItem[] = tournaments.map((tournament) => {
      const state =
        tournament.estado === "finalizado"
          ? t("tour.stateFinalizado")
          : tournament.estado === "en_curso"
            ? t("tour.stateEnCurso")
            : t("tour.stateInscripcion");
      return {
        id: `tournament-${tournament.id}`,
        title: tournament.titulo,
        summary: `${t("tour.teamsLabel", { count: tournament.equipos.length })} · ${state}${
          tournament.campeon ? ` · ${t("tour.champion")}: ${tournament.campeon}` : ""
        }`,
        date: tournament.fecha ?? tournament.createdAt.slice(0, 10),
        version: "",
        type: "Torneo",
        image: "",
        image_url: null,
        kind: "tournament" as const,
        href: "/torneos",
        tint: typeTint.Torneo,
      };
    });

    return [...patchItems, ...eventItems, ...tournamentItems];
  }, [patches, events, tournaments, t]);

  // Búsqueda y campeones primero: los contadores salen de aquí, no del tipo elegido.
  const searchMatches = displayItems.filter((item) => {
    if (
      onlyWatched &&
      !watchedChampions.some((champ) => mentionsChampion(`${item.title} ${item.summary}`, champ.name))
    ) {
      return false;
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const haystack = `${item.title} ${item.summary} ${item.version} ${item.type}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  const typeCounts = useMemo(
    () =>
      searchMatches.reduce<Record<string, number>>((acc, item) => {
        acc[item.type] = (acc[item.type] ?? 0) + 1;
        return acc;
      }, {}),
    [searchMatches]
  );

  const filtered = searchMatches
    .filter((item) => selectedType === "Todos" || item.type === selectedType)
    .sort((a, b) => {
      if (sortBy === "date") return new Date(b.date).getTime() - new Date(a.date).getTime();
      return a.type.localeCompare(b.type);
    });

  // En móvil la lista se carga de 20 en 20: 111 tarjetas seguidas son 44.000 px
  // de scroll. En escritorio se ven todas, como siempre.
  const visible = isMobile ? filtered.slice(0, mobileLimit) : filtered;

  const grouped = visible.reduce((acc, item) => {
    const monthKey = item.date.slice(0, 7);
    if (!acc[monthKey]) acc[monthKey] = [];
    acc[monthKey].push(item);
    return acc;
  }, {} as Record<string, DisplayItem[]>);

  const monthKeys = Object.keys(grouped).sort((a, b) => b.localeCompare(a));

  const covers = useMemo(() => {
    const map = new Map<string | number, PatchCover>();
    for (const patch of patches) map.set(patch.id, patchCover(patch, champions));
    return map;
  }, [patches, champions]);

  const dialogChanges = useMemo(
    () => (selectedItem?.kind === "patch" ? parsePatchChanges(selectedItem.summary) : []),
    [selectedItem]
  );

  function handleOpen(item: DisplayItem) {
    setSelectedItem(item);
    setDialogOpen(true);
  }

  function resetFilters() {
    setSearchQuery("");
    setSelectedType("Todos");
    setOnlyWatched(false);
  }

  const dayFormat = (date: string, withYear = false) =>
    new Date(`${date}T00:00:00`).toLocaleDateString(lang === "es" ? "es-ES" : "en-GB", {
      day: "numeric",
      month: withYear ? "long" : "short",
      ...(withYear ? { year: "numeric" as const } : {}),
    });

  if (loading) {
    return (
      <div className="min-h-screen pt-24 pb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <Skeleton className="h-10 w-80" />
          <Skeleton className="h-24 w-full rounded-2xl" />
          <div data-reveal className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-64 rounded-2xl" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-24 pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="label fade-up mb-1.5">{t("updates.eyebrow")}</p>
            <h1 className="h-display fade-up text-3xl font-bold text-white mb-2">{t("updates.title")}</h1>
            <p className="fade-up d1 text-[#AABAEA]">{t("updates.subtitle")}</p>
          </div>
        </div>

        {/* Controles: arriba buscar y ordenar; abajo los tipos con su recuento. */}
        <div className="surface fade-up d2 mb-6 overflow-hidden rounded-2xl">
          <div className="flex flex-col gap-3 p-3 sm:p-4 md:flex-row md:items-center">
            <div className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E9DCB]"
                aria-hidden="true"
              />
              <Input
                aria-label={t("updates.search")}
                placeholder={t("updates.search")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-10 pl-9 bg-[#0A1229]/80 border-white/10 text-white placeholder:text-[#8B99C6] focus-visible:border-[#8B9CD6]/45 focus-visible:ring-2 focus-visible:ring-[#8B9CD6]/15 transition-colors"
              />
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label={t("updates.sort")}
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as "date" | "type")}
                className="h-10 min-w-0 rounded-lg border border-white/10 bg-[#0A1229]/80 px-3 text-sm text-white focus:border-primary/50 focus:outline-none"
              >
                <option value="date">{t("updates.sortDate")}</option>
                <option value="type">{t("updates.sortType")}</option>
              </select>
              <div
                role="group"
                aria-label={t("updates.view")}
                className="flex shrink-0 items-center gap-0.5 rounded-lg border border-white/10 bg-[#0A1229]/80 p-0.5"
              >
                <button
                  type="button"
                  onClick={() => setViewMode("cards")}
                  aria-pressed={viewMode === "cards"}
                  aria-label={t("updates.viewCards")}
                  title={t("updates.viewCards")}
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-md transition-colors ${
                    viewMode === "cards" ? "bg-primary text-white" : "text-[#B9C6EE] hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <LayoutGrid className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  aria-pressed={viewMode === "list"}
                  aria-label={t("updates.viewList")}
                  title={t("updates.viewList")}
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-md transition-colors ${
                    viewMode === "list" ? "bg-primary text-white" : "text-[#B9C6EE] hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <List className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 border-t border-white/[0.07] px-3 py-2.5 sm:px-4">
            {allTypes.map((type) => {
              const count = type === "Todos" ? searchMatches.length : typeCounts[type] ?? 0;
              const active = selectedType === type;
              // Sin elementos no se pinta el chip: nada de botones muertos.
              if (count === 0) return null;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => setSelectedType(type)}
                  aria-pressed={active}
                  data-testid={`updates-type-${type.toLowerCase()}`}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-primary text-white"
                      : "text-[#B9C6EE] hover:bg-white/5 hover:text-white"
                  }`}
                >
                  {type === "Todos" ? t("updates.all") : patchTypeName(type, lang)}
                  <span className="text-[11px] tabular-nums opacity-70">{count}</span>
                </button>
              );
            })}
            {watchlist.length > 0 && (
              <button
                type="button"
                onClick={() => setOnlyWatched((value) => !value)}
                aria-pressed={onlyWatched}
                data-testid="toggle-mis-campeones"
                className={`ml-auto inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                  onlyWatched
                    ? "border-primary/40 bg-primary/20 text-white"
                    : "border-white/10 text-[#B9C6EE] hover:border-white/20 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Bell className="h-3.5 w-3.5" />
                {t("updates.myChampions", { count: watchedChampions.length })}
              </button>
            )}
          </div>
        </div>

        {watchlist.length > 0 && (
          <details className="surface group mb-6 overflow-hidden rounded-xl">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm text-white">
              <Bell className="h-4 w-4 text-primary" aria-hidden="true" />
              <span className="font-semibold">{t("updates.alerts")}</span>
              <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[11px] tabular-nums text-[#B9C6EE]">
                {alerts.length}
              </span>
              <span className="ml-auto hidden truncate text-[11px] text-[#8593BF] sm:inline">
                {watchedChampions.map((champ) => champ.name).join(" · ")}
              </span>
              <ChevronDown
                className="h-4 w-4 shrink-0 text-[#8593BF] transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div className="border-t border-white/[0.07] p-4">
              {alerts.length === 0 ? (
                <p className="text-xs text-[#95A4D2]">{t("updates.noAlerts")}</p>
              ) : (
                <ul className="space-y-1.5">
                  {alerts.map((alert) => (
                    <li key={alert.key}>
                      <Link href={alert.href}>
                        <span className="flex cursor-pointer flex-wrap items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2 text-xs transition-colors hover:bg-white/[0.05]">
                          <span className="font-semibold text-white">{alert.championName}</span>
                          <span className="text-[#9FAEDC]">{t("updates.appearsIn", { version: alert.version })}</span>
                          <span className="ml-auto text-[#8593BF]">{alert.date}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </details>
        )}

        {monthKeys.length === 0 ? (
          <div className="surface border border-white/10 rounded-2xl p-12 text-center text-[#8E9DCB]">
            <Search className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="text-lg">{t("updates.noResults")}</p>
            <p className="text-sm mt-1">{t("updates.noResultsHint")}</p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 rounded-full border border-white/10 px-4 py-1.5 text-sm text-white transition-colors hover:border-white/25 hover:bg-white/5"
            >
              {t("updates.reset")}
            </button>
          </div>
        ) : (
          <div className="space-y-10">
            {monthKeys.map((monthKey) => (
              <section key={monthKey} aria-label={formatMonth(monthKey, lang)}>
                <div className="mb-4 flex items-center gap-3">
                  <h2 className="flex-shrink-0 text-lg font-semibold text-white">{formatMonth(monthKey, lang)}</h2>
                  <span className="flex-shrink-0 text-xs tabular-nums text-[#8593BF]">
                    {t("updates.count", { count: grouped[monthKey].length })}
                  </span>
                  <div className="h-px flex-1 bg-white/[0.07]" />
                </div>
                {viewMode === "cards" ? (
                  <div data-reveal className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {grouped[monthKey].map((item) => (
                      <article
                        key={item.id}
                        onClick={() => handleOpen(item)}
                        className="surface lift group cursor-pointer overflow-hidden rounded-2xl"
                      >
                        <span
                          className="absolute inset-x-0 top-0 z-10 h-[2px]"
                          style={{
                            background: `linear-gradient(90deg, ${patchTypeHex[item.type] ?? "#8B9CD6"}, transparent)`,
                          }}
                          aria-hidden="true"
                        />
                        <div className="media-frame relative aspect-video overflow-hidden">
                          <div
                            className={`absolute inset-0 bg-gradient-to-br ${patchGradients[item.image] ?? "from-purple-900/80 to-indigo-900/80"}`}
                            style={
                              item.kind === "patch" || !item.tint
                                ? undefined
                                : { background: `linear-gradient(135deg, ${item.tint}33, #0A1229 70%)` }
                            }
                          >
                            <PatchImage
                              cover={covers.get(item.id as number)}
                              imageUrl={item.image_url}
                              version={item.version || patchTypeName(item.type, lang)}
                              versionClassName="text-5xl font-black text-white/85 tracking-tight drop-shadow-[0_10px_30px_rgba(0,0,0,0.8)]"
                              zoom
                            />
                          </div>
                          <div className="absolute bottom-0 left-0 right-0 z-10 px-3 pb-3 pt-10 bg-gradient-to-t from-[#05090F]/90 via-[#05090F]/40 to-transparent">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${patchTypeColors[item.type] ?? "bg-gray-500/20 text-gray-400"}`}>
                              {patchTypeName(item.type, lang)}
                            </span>
                          </div>
                        </div>
                        <div className="p-4">
                          <div className="text-white font-semibold text-base mb-2 line-clamp-1">{localizeText(item.title, lang)}</div>
                          <div className="text-[#9FAEDC] text-sm line-clamp-2">{localizeText(item.summary, lang)}</div>
                          <div className="mt-3 flex items-center gap-2 border-t border-white/5 pt-3 text-xs text-[#8E9DCB]">
                            <span className="flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {dayFormat(item.date, true)}
                            </span>
                            {item.version && !titleHasVersion(item) && (
                              <span className="ml-auto font-mono">v{item.version}</span>
                            )}
                            {item.kind !== "patch" && item.href && (
                              <Link href={item.href}>
                                <span
                                  // La tarjeta abre la ficha: el enlace no debe activarla también.
                                  onClick={(event) => event.stopPropagation()}
                                  className="ml-auto inline-flex cursor-pointer items-center gap-1 text-[#C7D3F5] hover:text-white"
                                >
                                  {item.kind === "tournament" ? t("updates.openTournament") : t("updates.openCalendar")}
                                  <ArrowRight className="h-3 w-3" />
                                </span>
                              </Link>
                            )}
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="surface border border-white/10 rounded-2xl overflow-hidden">
                    <div className="grid grid-cols-[auto_1fr_auto] items-center gap-4 border-b border-white/10 px-5 py-3 text-xs font-semibold uppercase tracking-wider text-[#8E9DCB]">
                      <span>{t("updates.date")}</span>
                      <span>{t("updates.update")}</span>
                      <span className="text-right">{t("updates.type")}</span>
                    </div>
                    <div className="divide-y divide-white/5">
                      {grouped[monthKey].map((item) => (
                        <div
                          key={item.id}
                          onClick={() => handleOpen(item)}
                          className="grid cursor-pointer grid-cols-[auto_1fr_auto] items-center gap-4 px-5 py-3.5 transition-colors hover:bg-white/5"
                        >
                          <div className="flex items-baseline gap-2 whitespace-nowrap text-sm text-[#9FAEDC]">
                            {dayFormat(item.date)}
                            {item.version && !titleHasVersion(item) && (
                              <span className="font-mono text-xs text-[#8593BF]">v{item.version}</span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium text-white">{localizeText(item.title, lang)}</div>
                            <div className="mt-0.5 truncate text-xs text-[#95A4D2]">{localizeText(item.summary, lang)}</div>
                          </div>
                          <span className={`justify-self-end text-xs px-2 py-0.5 rounded-full font-medium ${patchTypeColors[item.type] ?? "bg-gray-500/20 text-gray-400"}`}>
                            {patchTypeName(item.type, lang)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            ))}
          </div>
        )}

        {/* Solo en móvil: la lista se abre de 20 en 20. */}
        {isMobile && filtered.length > mobileLimit && (
          <div className="mt-8 flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMobileLimit((limit) => limit + 20)}
              data-testid="updates-load-more"
              className="rounded-full border border-white/15 bg-white/[0.04] px-6 py-3 text-sm font-medium text-white transition-colors hover:border-white/25 hover:bg-white/10"
            >
              {t("updates.loadMore")}
            </button>
            <span className="text-xs text-[#8593BF]">
              {t("updates.remaining", { count: filtered.length - mobileLimit })}
            </span>
          </div>
        )}

        {/* Detail Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="surface border-white/10 text-white max-w-3xl">
            <DialogHeader>
              <DialogTitle className="text-white text-lg flex items-center gap-2">
                {selectedItem && (
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${patchTypeColors[selectedItem.type] ?? "bg-gray-500/20 text-gray-400"}`}>
                    {patchTypeName(selectedItem.type, lang)}
                  </span>
                )}
                {t("updates.detail")}
              </DialogTitle>
            </DialogHeader>
            {selectedItem && (
              <div className="space-y-4 mt-2">
                <div className="flex flex-col sm:flex-row gap-4">
                                      <div
                    className={`relative aspect-video rounded-xl overflow-hidden flex-1 bg-gradient-to-br ${patchGradients[selectedItem.image] ?? "from-purple-900/80 to-indigo-900/80"}`}
                    style={
                      selectedItem.kind === "patch" || !selectedItem.tint
                        ? undefined
                        : { background: `linear-gradient(135deg, ${selectedItem.tint}33, #0A1229 70%)` }
                    }
                  >
                    <PatchImage
                      cover={covers.get(selectedItem.id as number)}
                      imageUrl={selectedItem.image_url}
                      version={selectedItem.version || patchTypeName(selectedItem.type, lang)}
                      versionClassName="text-4xl font-bold text-white/80"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-2xl font-bold text-white mb-2">{localizeText(selectedItem.title, lang)}</h3>
                    <div className="flex flex-wrap gap-2 mb-4">
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold ${patchTypeColors[selectedItem.type] ?? "bg-gray-500/20 text-gray-400"}`}>
                        {patchTypeName(selectedItem.type, lang)}
                      </span>
                      <span className="text-[#9FAEDC] text-sm flex items-center gap-1">
                        <Calendar className="w-4 h-4" />
                        {dayFormat(selectedItem.date, true)}
                      </span>
                      {selectedItem.version && (
                        <span className="text-[#9FAEDC] text-sm font-mono">v{selectedItem.version}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="prose prose-invert max-w-none">
                  <p className="text-[#B4C3F0] leading-relaxed whitespace-pre-line">
                    {localizeText(selectedItem.summary, lang)}
                  </p>
                </div>

                {/* Cambios con estructura: mejora, ajuste a la baja, nuevo o corrección */}
                {selectedItem.kind !== "patch" ? (
                  selectedItem.href && (
                    <Link href={selectedItem.href}>
                      <span
                        onClick={() => setDialogOpen(false)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/10 px-4 py-2 text-sm text-white transition-colors hover:border-white/25 hover:bg-white/5"
                      >
                        {selectedItem.kind === "tournament" ? t("updates.openTournament") : t("updates.openCalendar")}
                        <ArrowRight className="h-4 w-4" />
                      </span>
                    </Link>
                  )
                ) : (
                <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
                  <h4 className="mb-3 text-sm font-semibold text-white">{t("updates.changesTitle")}</h4>
                  {dialogChanges.length === 0 ? (
                    <p className="text-xs text-[#95A4D2]">{t("updates.noChanges")}</p>
                  ) : (
                    <ul className="space-y-2">
                      {dialogChanges.map((change, index) => {
                        const style = changeStyles[change.kind];
                        const Icon = style.icon;
                        return (
                          <li key={`${change.kind}-${index}`} className="flex items-start gap-2 text-xs">
                            <span className={`mt-0.5 inline-flex flex-none items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${style.chip}`}>
                              <Icon className="h-3 w-3" />
                              {changeLabel(change.kind, lang)}
                            </span>
                            <span className="min-w-0 text-[#C7D3F5]">
                              {change.target && <strong className="font-semibold text-white">{change.target}: </strong>}
                              {localizeText(change.text, lang)}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
