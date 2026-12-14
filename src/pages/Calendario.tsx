import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import {
  ChevronLeft, ChevronRight, Calendar as CalIcon, Clock, List, MapPin, Sparkles, Trophy,
} from "lucide-react";
import { fetchEvents, fetchPatches } from "@/lib/content";
import { fetchTournaments } from "@/lib/tournaments";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/visual/Decor";
import { setPageMeta } from "@/lib/seo";
import { useAppAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import {
  buildAgenda, countdownLabel, eventKey, formatEventLong, formatEventTime, isValidTime, nextUpcoming,
  type AgendaItem, type AgendaStatus,
} from "@/lib/calendar";
import { fetchMyRsvps, fetchRsvpSummaries, setRsvp, type RsvpStatus, type RsvpSummary } from "@/lib/rsvp";
import { localizeText, patchTypeName } from "@/lib/gameTerms";
import { useI18n } from "@/lib/i18n";

type ViewMode = "calendar" | "list";

/** Centinela del filtro "todos": el valor guardado nunca cambia. */
const ALL_TYPES = "__all__";

const EVENT_TYPE_COLORS: Record<string, string> = {
  Parche: "bg-purple-500/20 text-purple-400",
  Torneo: "bg-yellow-500/20 text-yellow-400",
  Rotación: "bg-blue-500/20 text-blue-400",
  Evento: "bg-green-500/20 text-green-400",
  Preview: "bg-gray-500/20 text-gray-400",
  Avance: "bg-gray-500/20 text-gray-400",
  Temporada: "bg-orange-500/20 text-orange-400",
};

/** Orden de los filtros: primero lo que trae el propio hub. */
const TYPE_ORDER = ["Parche", "Torneo", "Temporada", "Evento", "Rotación", "Preview", "Avance"];

const STATUS_STYLE: Record<AgendaStatus, string> = {
  publicado: "border-purple-400/30 bg-purple-500/15 text-purple-200",
  anunciado: "border-dashed border-white/25 bg-white/[0.04] text-[#C7D3F5]",
  inscripcion: "border-blue-400/30 bg-blue-500/15 text-blue-200",
  en_curso: "border-emerald-400/30 bg-emerald-500/15 text-emerald-200",
  finalizado: "border-yellow-400/30 bg-yellow-500/15 text-yellow-200",
};

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfWeek(year: number, month: number): number {
  return new Date(year, month, 1).getDay();
}

function toMonthPrefix(year: number, month: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}`;
}

export default function Calendario() {
  const { t, lang } = useI18n();
  const locale = lang === "es" ? "es-ES" : "en-GB";
  // Dom 7 de enero de 2024 sirve de molde para los nombres de los días.
  const WEEKDAYS = Array.from({ length: 7 }, (_, index) =>
    new Date(2024, 0, 7 + index).toLocaleDateString(locale, { weekday: "short" })
  );

  useEffect(() => {
    setPageMeta(t("cal.seoTitle"), t("cal.seoDesc"), { image: "/img/hero-rift.jpg" });
  }, [lang, t]);

  const today = new Date();
  const [displayYear, setDisplayYear] = useState(today.getFullYear());
  const [displayMonth, setDisplayMonth] = useState(today.getMonth());
  const [view, setView] = useState<ViewMode>("calendar");
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [agenda, setAgenda] = useState<AgendaItem[]>([]);
  // El enlace /calendario?dia=AAAA-MM-DD abre ese día; se lee una sola vez.
  const [focusApplied, setFocusApplied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState(ALL_TYPES);
  const [rsvpSummaries, setRsvpSummaries] = useState<Record<string, RsvpSummary>>({});
  const [myRsvps, setMyRsvps] = useState<Record<string, RsvpStatus>>({});
  const [rsvpBusy, setRsvpBusy] = useState<string | null>(null);
  // Falso cuando el servidor no tiene la tabla de asistencias: se ocultan los botones.
  const [rsvpReady, setRsvpReady] = useState(true);
  const { user } = useAppAuth();
  const { toast } = useToast();

  useEffect(() => {
    async function load() {
      try {
        const [events, patches, tournaments] = await Promise.all([
          fetchEvents(),
          fetchPatches().catch(() => []),
          fetchTournaments().catch(() => []),
        ]);
        const items = buildAgenda({ events, patches, tournaments });
        setAgenda(items);

        // Solo los eventos escritos a mano aceptan confirmación de asistencia.
        const keys = items.filter((item) => item.source === "event").map((item) => eventKey(item));
        const summaries = await fetchRsvpSummaries(keys);
        setRsvpReady(summaries !== null);
        if (summaries) {
          setRsvpSummaries(summaries);
          setMyRsvps(await fetchMyRsvps());
        }
      } catch {
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function handleRsvp(event: AgendaItem, status: RsvpStatus) {
    if (!user) {
              toast({ title: t("nav.login"), description: t("cal.rsvpLoginHint") });
      return;
    }

    const key = eventKey(event);
    setRsvpBusy(key);
    try {
      await setRsvp(key, status);
      setMyRsvps((prev) => ({ ...prev, [key]: status }));
      const summaries = await fetchRsvpSummaries(
        agenda.filter((item) => item.source === "event").map((item) => eventKey(item))
      );
      if (summaries) setRsvpSummaries(summaries);
    } catch (error) {
      toast({
        title: t("cal.rsvpError"),
        description: error instanceof Error ? error.message : t("common.tryAgain"),
        variant: "destructive",
      });
    } finally {
      setRsvpBusy(null);
    }
  }

  const daysInMonth = getDaysInMonth(displayYear, displayMonth);
  const firstDayOfWeek = getFirstDayOfWeek(displayYear, displayMonth);
  const rawMonth = new Date(displayYear, displayMonth, 1).toLocaleDateString(locale, {
    month: "long",
    year: "numeric",
  });
  const monthName = rawMonth.charAt(0).toUpperCase() + rawMonth.slice(1);
  const monthPrefix = toMonthPrefix(displayYear, displayMonth);

  const isCurrentMonth =
    today.getFullYear() === displayYear && today.getMonth() === displayMonth;

  const goToPrevMonth = () => {
    setSelectedDay(null);
    if (displayMonth === 0) {
      setDisplayMonth(11);
      setDisplayYear((y) => y - 1);
    } else {
      setDisplayMonth((m) => m - 1);
    }
  };

  const goToNextMonth = () => {
    setSelectedDay(null);
    if (displayMonth === 11) {
      setDisplayMonth(0);
      setDisplayYear((y) => y + 1);
    } else {
      setDisplayMonth((m) => m + 1);
    }
  };

  const visibleEvents = useMemo(
    () => (filterType === ALL_TYPES ? agenda : agenda.filter((event) => event.type === filterType)),
    [agenda, filterType]
  );
  const eventTypes = useMemo(() => {
    const present = Array.from(new Set(agenda.map((event) => event.type)));
    present.sort((a, b) => {
      const first = TYPE_ORDER.indexOf(a);
      const second = TYPE_ORDER.indexOf(b);
      return (first === -1 ? 99 : first) - (second === -1 ? 99 : second);
    });
    return [ALL_TYPES, ...present];
  }, [agenda]);
  const upcoming = useMemo(() => nextUpcoming(agenda), [agenda]);

  const eventsForDay = (day: number) => {
    const dateStr = `${monthPrefix}-${String(day).padStart(2, "0")}`;
    return visibleEvents.filter((e) => e.date === dateStr);
  };

  const allEventsForMonth = visibleEvents.filter((e) => e.date.startsWith(monthPrefix));

  function goToEvent(event: AgendaItem) {
    const date = new Date(`${event.date}T00:00:00`);
    setDisplayYear(date.getFullYear());
    setDisplayMonth(date.getMonth());
    setSelectedDay(date.getDate());
    setView("calendar");
  }

  function goToToday() {
    setDisplayYear(today.getFullYear());
    setDisplayMonth(today.getMonth());
    setSelectedDay(today.getDate());
  }

  useEffect(() => {
    if (loading || focusApplied) return;
    const dia = new URLSearchParams(window.location.search).get("dia");
    if (dia && /^\d{4}-\d{2}-\d{2}$/.test(dia)) {
      const parsed = new Date(`${dia}T00:00:00`);
      if (!Number.isNaN(parsed.getTime())) {
        setDisplayYear(parsed.getFullYear());
        setDisplayMonth(parsed.getMonth());
        setSelectedDay(parsed.getDate());
      }
    }
    setFocusApplied(true);
  }, [loading, focusApplied]);

  /** Estado del parche o del torneo; los eventos a mano no llevan. */
  function statusLabel(status: AgendaStatus | null): string | null {
    if (status === "publicado") return t("cal.statusReleased");
    if (status === "anunciado") return t("cal.statusAnnounced");
    if (status === "inscripcion") return t("cal.statusOpen");
    if (status === "en_curso") return t("cal.statusLive");
    if (status === "finalizado") return t("cal.statusDone");
    return null;
  }

  const rsvpOptions: Array<{ status: RsvpStatus; label: string; active: string }> = [
    { status: "voy", label: t("cal.rsvpYes"), active: "border-emerald-400/40 bg-emerald-500/15 text-emerald-300" },
    { status: "quizas", label: t("cal.rsvpMaybe"), active: "border-yellow-400/40 bg-yellow-500/15 text-yellow-300" },
    { status: "no", label: t("cal.rsvpNo"), active: "border-red-400/40 bg-red-500/15 text-red-300" },
  ];

  if (loading) {
    return (
      <div className="min-h-screen pt-24 pb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-[520px] w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-24 pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="label mb-1.5">{t("cal.kicker")}</p>
            <h1 className="text-3xl font-bold text-white mb-2">{t("cal.title")}</h1>
            <p className="text-[#AABAEA]">{t("cal.subtitle")}</p>
            <p className="mt-1 text-[11px] text-[#8593BF]">{t("cal.sourcesHint")}</p>
          </div>
          <Link href="/equipo">
            <span className="cursor-pointer text-sm text-[#B9C6EE] transition-colors hover:text-white">
              {t("cal.lookingForTeam")}
            </span>
          </Link>
        </div>

        {upcoming && (
          <div
            className="surface surface-glow mb-6 flex flex-col gap-3 rounded-2xl p-5 sm:flex-row sm:items-center"
            style={{ "--glow": "45 93% 52%" } as React.CSSProperties}
            data-testid="next-event"
          >
            <div className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-yellow-500/15 ring-1 ring-yellow-400/25">
              <CalIcon className="h-5 w-5 text-yellow-300" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="label mb-0.5">{t("cal.next")}</p>
              <p className="truncate text-sm font-semibold text-white">{localizeText(upcoming.title, lang)}</p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#9FAEDC]">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {formatEventLong(upcoming.date, upcoming.time, lang)}
                </span>
                {upcoming.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {upcoming.location}
                  </span>
                )}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="chip bg-yellow-500/15 text-yellow-200 ring-1 ring-yellow-400/25">
                {countdownLabel(upcoming.date, new Date(), lang)}
              </span>
              <Button size="sm" variant="outline" onClick={() => goToEvent(upcoming)} className="border-white/15 text-[#C7D3F5]">
                {t("cal.seeDay")}
              </Button>
            </div>
          </div>
        )}

        <div className="mb-5 flex flex-wrap items-center gap-1.5" role="group" aria-label={t("cal.filterAria")}>
          {eventTypes.map((type) => {
            const color = EVENT_TYPE_COLORS[type];
            const dot = color?.split(" ")[1]?.replace("text-", "bg-") ?? "bg-white";
            const selected = filterType === type;
            return (
              <button
                key={type}
                type="button"
                onClick={() => setFilterType(type)}
                aria-pressed={selected}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                  selected
                    ? "border-primary/40 bg-primary/20 text-white"
                    : "border-white/10 bg-white/[0.04] text-[#C7D3F5] hover:bg-white/10 hover:text-white"
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${type === ALL_TYPES ? "bg-[#B9C6EE]" : dot}`} />
                {type === ALL_TYPES ? t("cal.all") : patchTypeName(type, lang)}
              </button>
            );
          })}
        </div>

        {/* View Toggle */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={goToPrevMonth}
              className="h-9 px-3 text-[#B9C6EE] hover:text-white"
              aria-label={t("cal.prevMonth")}
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <h2 className="min-w-[132px] whitespace-nowrap text-center text-base font-semibold text-white sm:min-w-[180px] sm:text-lg">{monthName}</h2>
            <Button
              variant="ghost"
              size="sm"
              onClick={goToNextMonth}
              className="h-9 px-3 text-[#B9C6EE] hover:text-white"
              aria-label={t("cal.nextMonth")}
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={goToToday}
              className="h-9 px-2.5 text-xs text-[#B9C6EE] hover:text-white"
              data-testid="calendar-today"
            >
              {t("cal.today")}
            </Button>
          </div>
          <div className="flex flex-none items-center gap-2">
            <Button
              variant={view === "calendar" ? "default" : "ghost"}
              size="sm"
              onClick={() => setView("calendar")}
              className="h-9 px-3"
            >
              <CalIcon className="w-4 h-4" />
            </Button>
            <Button
              variant={view === "list" ? "default" : "ghost"}
              size="sm"
              onClick={() => setView("list")}
              className="h-9 px-3"
            >
              <List className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {view === "calendar" ? (
          <div className="surface surface-glow overflow-hidden rounded-2xl" style={{ "--glow": "263 62% 55%" } as React.CSSProperties}>
            {/* Weekday headers */}
            <div className="grid grid-cols-7 border-b border-white/10 bg-white/[0.03]">
              {WEEKDAYS.map((day) => (
                <div key={day} className="py-2.5 text-center text-[11px] font-semibold uppercase tracking-[0.12em] text-[#95A4D2]">
                  {day}
                </div>
              ))}
            </div>

            {/* Calendar grid */}
            <div className="grid grid-cols-7">
              {/* Empty cells before first day */}
              {[...Array(firstDayOfWeek)].map((_, i) => (
                <div key={`empty-${i}`} className="min-h-[64px] bg-[#080F2A]/50 sm:min-h-[96px]" />
              ))}

              {/* Days */}
              {[...Array(daysInMonth)].map((_, i) => {
                const day = i + 1;
                const dayEvents = eventsForDay(day);
                const isToday = isCurrentMonth && day === today.getDate();
                const isSelected = selectedDay === day;

                return (
                  <button
                    key={day}
                    onClick={() => setSelectedDay((d) => (d === day ? null : day))}
                    className={`relative flex min-h-[64px] flex-col border-b border-r border-white/[0.05] p-2 transition-all sm:min-h-[96px] ${
                      isToday ? "bg-primary/10" : ""
                    } ${isSelected ? "bg-primary/20 ring-2 ring-inset ring-primary/50" : "hover:bg-white/[0.05]"}`}
                  >
                    <div className={`flex flex-1 items-start justify-end`}>
                      <span className={`flex h-6 w-6 items-center justify-center rounded-full text-sm font-medium tabular-nums ${
                        isToday ? "bg-primary text-white" : "text-white"
                      } ${isSelected ? "ring-1 ring-primary/60" : ""}`}>
                        {day}
                      </span>
                    </div>
                    <div className="flex-1 flex flex-col gap-1 min-h-0">
                      {dayEvents.slice(0, 3).map((event) => (
                        <div
                          key={event.key}
                          className={`hidden items-center gap-1 truncate rounded px-1.5 py-0.5 text-[11px] ring-1 ring-white/10 sm:flex ${EVENT_TYPE_COLORS[event.type] ?? "bg-gray-500/20 text-gray-400"} ${
                            event.status === "anunciado" ? "border border-dashed border-white/30" : ""
                          }`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-current flex-shrink-0" />
                          {isValidTime(event.time) && (
                            <span className="flex-none font-mono text-[10px] opacity-80">{event.time}</span>
                          )}
                          <span className="truncate">{localizeText(event.title, lang)}</span>
                        </div>
                      ))}
                      <div className="flex flex-wrap gap-0.5 sm:hidden">
                        {dayEvents.slice(0, 4).map((event) => (
                          <span
                            key={`dot-${event.key}`}
                            className={`h-1.5 w-1.5 rounded-full ${EVENT_TYPE_COLORS[event.type]?.split(" ")[1]?.replace("text-", "bg-") ?? "bg-white"}`}
                          />
                        ))}
                      </div>
                      {dayEvents.length > 3 && (
                        <div className="hidden text-center text-[11px] text-[#95A4D2] sm:block">
                          {t("cal.more", { count: dayEvents.length - 3 })}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}

              {/* Empty cells after last day */}
              {((firstDayOfWeek + daysInMonth) % 7 !== 0) &&
                [...Array((7 - (firstDayOfWeek + daysInMonth) % 7) % 7)].map((_, i) => (
                  <div key={`empty-end-${i}`} className="min-h-[64px] bg-[#080F2A]/50 sm:min-h-[96px]" />
                ))}
            </div>
          </div>
        ) : (
          <div className="surface overflow-hidden rounded-2xl">
            {allEventsForMonth.length === 0 ? (
              <div className="py-16 text-center text-[#8E9DCB]">
                <CalIcon className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p className="text-lg">{t("cal.noneMonth")}</p>
                <p className="text-sm mt-1">{t("cal.noneMonthHint")}</p>
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {allEventsForMonth
                  .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
                  .map((event) => (
                    <div
                      key={event.key}
                      onClick={() => goToEvent(event)}
                      className="flex cursor-pointer items-center gap-4 px-5 py-3.5 transition-colors hover:bg-white/[0.05]"
                    >
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ring-1 ring-white/10 ${EVENT_TYPE_COLORS[event.type] ?? "bg-gray-500/20 text-gray-400"}`}>
                        <span className="w-2.5 h-2.5 rounded-full bg-current" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-white font-medium text-sm truncate">{localizeText(event.title, lang)}</div>
                        <div className="text-[#95A4D2] text-xs truncate mt-0.5">{event.description}</div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${EVENT_TYPE_COLORS[event.type] ?? "bg-gray-500/20 text-gray-400"}`}>
                          {patchTypeName(event.type, lang)}
                        </span>
                        {isValidTime(event.time) && (
                          <span className="text-[#9FAEDC] text-xs font-mono">{event.time}</span>
                        )}
                        <span className="text-[#9FAEDC] text-sm font-mono">
                          {new Date(`${event.date}T00:00:00`).toLocaleDateString(locale, { day: "numeric", month: "short" })}
                        </span>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}

        {/* Day detail panel */}
        {selectedDay && (
          <div className="surface surface-glow mt-6 animate-fade-in rounded-2xl p-5" style={{ "--glow": "217 90% 62%" } as React.CSSProperties}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-white font-semibold text-lg">
                {new Date(`${monthPrefix}-${String(selectedDay).padStart(2, "0")}T00:00:00`).toLocaleDateString(locale, {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </h3>
              <Button variant="ghost" size="sm" onClick={() => setSelectedDay(null)} className="text-[#9FAEDC]">
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
            {eventsForDay(selectedDay).length === 0 ? (
              <p className="text-[#95A4D2] text-center py-4">{t("cal.noneDay")}</p>
            ) : (
              <div className="space-y-3">
                {eventsForDay(selectedDay).map((event) => (
                  <div key={event.id} className="flex items-start gap-3 p-3 bg-[#080F2A]/50 rounded-xl border border-white/5">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${EVENT_TYPE_COLORS[event.type] ?? "bg-gray-500/20 text-gray-400"}`}>
                      <span className="w-3 h-3 rounded-full bg-current" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className="text-white font-medium text-sm">{localizeText(event.title, lang)}</span>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${EVENT_TYPE_COLORS[event.type] ?? "bg-gray-500/20 text-gray-400"}`}>
                          {patchTypeName(event.type, lang)}
                        </span>
                      </div>
                      {event.description && (
                        <p className="text-[#AABAEA] text-sm leading-relaxed">{event.description}</p>
                      )}

                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#9FAEDC]">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatEventTime(event.time)}
                        </span>
                        {event.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {event.location}
                          </span>
                        )}
                        {event.teams !== null && (
                          <span>{t("cal.teams", { count: event.teams })}</span>
                        )}
                        {event.version && <span className="font-mono">v{event.version}</span>}
                        {statusLabel(event.status) && (
                          <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${STATUS_STYLE[event.status as AgendaStatus]}`}>
                            {event.source === "tournament" ? (
                              <Trophy className="h-2.5 w-2.5" />
                            ) : event.source === "patch" ? (
                              <Sparkles className="h-2.5 w-2.5" />
                            ) : null}
                            {statusLabel(event.status)}
                          </span>
                        )}
                      </div>

                      {event.href && (
                        <Link href={event.href}>
                          <span className="mt-2 inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-primary hover:underline">
                            {event.source === "tournament" ? t("cal.openTournament") : t("cal.openPatch")}
                          </span>
                        </Link>
                      )}

                      <div className={`mt-3 flex flex-wrap items-center gap-1.5 ${event.source === "event" && rsvpReady ? "" : "hidden"}`}>
                        {rsvpOptions.map((option) => {
                          const key = eventKey(event);
                          const active = myRsvps[key] === option.status;
                          const count = rsvpSummaries[key]?.[option.status] ?? 0;
                          return (
                            <button
                              key={option.status}
                              type="button"
                              onClick={() => void handleRsvp(event, option.status)}
                              disabled={!user || rsvpBusy === key}
                              aria-pressed={active}
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                                active
                                  ? option.active
                                  : "border-white/10 bg-white/[0.04] text-[#AABAEA] hover:bg-white/10 hover:text-white"
                              }`}
                            >
                              {option.label}
                              {count > 0 && <span className="tabular-nums opacity-80">· {count}</span>}
                            </button>
                          );
                        })}
                        {!user && (
                          <Link href="/login">
                            <span className="cursor-pointer text-[11px] text-primary hover:underline">
                              {t("cal.loginToConfirm")}
                            </span>
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}