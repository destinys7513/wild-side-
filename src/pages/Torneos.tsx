import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import {
  CalendarDays, Check, Crown, Plus, Sparkles, Swords, Trash2, Trophy, Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/visual/Decor";
import { setPageMeta } from "@/lib/seo";
import { useAppAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import {
  bracketChampion, buildBracket, createTournament, deleteTournament, fetchMyPickResults, fetchTournaments,
  normalizeTeams, savePick, saveTournamentResult, type MyPickResult, type Tournament,
} from "@/lib/tournaments";
import {
  DAILY_PICK_LIMIT, DAILY_TOURNAMENT_LIMIT, EMPTY_PREDICTION_STATUS, PICK_WIN_POINTS,
  canPickToday, fetchPredictionStatus, tournamentsLeft, type PredictionStatus,
} from "@/lib/predictions";
import { useI18n } from "@/lib/i18n";

const STATUS_STYLE: Record<Tournament["estado"], string> = {
  inscripcion: "bg-blue-500/15 text-blue-300 border-blue-400/30",
  en_curso: "bg-emerald-500/15 text-emerald-300 border-emerald-400/30",
  finalizado: "bg-yellow-500/15 text-yellow-300 border-yellow-400/30",
};

export default function Torneos() {
  const { t, lang } = useI18n();
  const locale = lang === "es" ? "es-ES" : "en-GB";

  useEffect(() => {
    setPageMeta(t("tour.seoTitle"), t("tour.seoDesc"));
  }, [lang, t]);

  const { user, isAdmin } = useAppAuth();
  const { toast } = useToast();
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [picks, setPicks] = useState<Record<number, string>>({});
  const [pickResults, setPickResults] = useState<Record<number, MyPickResult>>({});
  const [status, setStatus] = useState<PredictionStatus>(EMPTY_PREDICTION_STATUS);
  const [formOpen, setFormOpen] = useState(false);
  const [titulo, setTitulo] = useState("");
  const [fecha, setFecha] = useState("");
  const [equiposRaw, setEquiposRaw] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void Promise.all([fetchTournaments(), fetchMyPickResults(), fetchPredictionStatus()])
      .then(([rows, myPicks, quota]) => {
        if (!active) return;
        setTournaments(rows);
        setPickResults(myPicks);
        setPicks(
          Object.fromEntries(
            Object.entries(myPicks).map(([id, result]) => [Number(id), result.team])
          )
        );
        setStatus(quota);
        // /torneos?torneo=ID abre ese cuadro: es el enlace que usa el calendario.
        const wanted = Number(new URLSearchParams(window.location.search).get("torneo"));
        const match = rows.find((row) => row.id === wanted);
        setSelectedId(match?.id ?? rows[0]?.id ?? null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const selected = useMemo(
    () => tournaments.find((tournament) => tournament.id === selectedId) ?? null,
    [tournaments, selectedId]
  );

  const rounds = useMemo(
    () => (selected ? buildBracket(selected.equipos, selected.resultados) : []),
    [selected]
  );

  // El torneo se cierra al poner campeón; sin cupo solo se puede cambiar una
  // predicción que ya exista.
  const pickOpen = !!selected && !selected.campeon && selected.estado !== "finalizado";
  const hasPickQuota = canPickToday(status, !!selected && !!picks[selected.id]);

  function statusLabel(estado: Tournament["estado"]): string {
    if (estado === "finalizado") return t("tour.stateFinalizado");
    if (estado === "en_curso") return t("tour.stateEnCurso");
    return t("tour.stateInscripcion");
  }

  /** El cuadro llega con el nombre de la ronda en español; aquí se traduce. */
  function roundTitle(label: string): string {
    if (label === "Final") return t("tour.roundFinal");
    if (label === "Semifinales") return t("tour.roundSemis");
    if (label === "Cuartos") return t("tour.roundQuarters");
    if (label === "Octavos") return t("tour.roundEighths");
    const match = label.match(/^Ronda de (\d+)$/);
    if (match) return t("tour.roundN", { count: Number(match[1]) });
    return label;
  }

  async function handleCreate() {
    setError("");
    if (titulo.trim().length < 3) {
      setError(t("tour.errTitle"));
      return;
    }
    if (normalizeTeams(equiposRaw).length < 2) {
      setError(t("tour.errTeams"));
      return;
    }
    // Sin fecha el torneo no puede marcarse en el calendario.
    if (!fecha) {
      setError(t("tour.errDate"));
      return;
    }
    // Tope diario: crear torneos no puede servir para farmear puntos.
    if (tournamentsLeft(status) === 0) {
      setError(t("tour.tournamentLimit", { count: DAILY_TOURNAMENT_LIMIT }));
      return;
    }
    setSaving(true);
    try {
      const created = await createTournament({
        titulo,
        equipos: normalizeTeams(equiposRaw),
        fecha,
      });
      setTournaments((prev) => [created, ...prev]);
      setSelectedId(created.id);
      setFormOpen(false);
      setTitulo("");
      setFecha("");
      setEquiposRaw("");
      void fetchPredictionStatus().then(setStatus);
      toast({ title: t("tour.created"), description: created.titulo });
    } catch (err) {
      setError(err instanceof Error ? err.message : t("tour.createError"));
    } finally {
      setSaving(false);
    }
  }

  async function handleWinner(team: string, key: string) {
    if (!selected || !isAdmin) return;

    const resultados = { ...selected.resultados, [key]: team };
    const champion = bracketChampion(buildBracket(selected.equipos, resultados));

    setTournaments((prev) =>
      prev.map((tournament) =>
        tournament.id === selected.id
          ? { ...tournament, resultados, campeon: champion, estado: champion ? "finalizado" : "en_curso" }
          : tournament
      )
    );

    try {
      await saveTournamentResult(selected.id, resultados, champion);
      // El servidor marca aciertos y paga al cerrar el cuadro: se releen aquí.
      if (champion) {
        void Promise.all([fetchMyPickResults(), fetchPredictionStatus()]).then(([results, quota]) => {
          setPickResults(results);
          setStatus(quota);
        });
      }
    } catch (err) {
      toast({
        title: t("tour.saveError"),
        description: err instanceof Error ? err.message : t("tour.adminCheck"),
        variant: "destructive",
      });
    }
  }

  async function handlePick(team: string) {
    if (!selected) return;
    const previous = picks[selected.id];
    // Tope diario de predicciones: sin cupo solo se puede tocar una ya hecha.
    if (!canPickToday(status, !!previous)) {
      toast({
        title: t("tour.pickLimit", { count: DAILY_PICK_LIMIT }),
        description: t("tour.pickLimitHint"),
        variant: "destructive",
      });
      return;
    }
    const previousResult = pickResults[selected.id];
    setPicks((prev) => ({ ...prev, [selected.id]: team }));
    setPickResults((prev) => ({
      ...prev,
      [selected.id]: {
        team,
        acierto: previousResult?.acierto ?? null,
        premiado: previousResult?.premiado ?? false,
      },
    }));

    try {
      await savePick(selected.id, team);
      void fetchPredictionStatus().then(setStatus);
      toast({ title: t("tour.pickSaved"), description: t("tour.yourFav", { team }) });
    } catch (err) {
      setPickResults((prev) => {
        const next = { ...prev };
        if (previousResult) next[selected.id] = previousResult;
        else delete next[selected.id];
        return next;
      });
      setPicks((prev) => {
        const next = { ...prev };
        if (previous) next[selected.id] = previous;
        else delete next[selected.id];
        return next;
      });
      toast({
        title: t("tour.pickError"),
        description: err instanceof Error ? err.message : t("common.tryAgain"),
        variant: "destructive",
      });
    }
  }

  async function handleDelete(tournament: Tournament) {
    if (!confirm(t("tour.deleteConfirm", { title: tournament.titulo }))) return;
    try {
      await deleteTournament(tournament.id);
      setTournaments((prev) => prev.filter((item) => item.id !== tournament.id));
      setSelectedId((prev) => (prev === tournament.id ? null : prev));
    } catch (err) {
      toast({
        title: t("tour.deleteError"),
        description: err instanceof Error ? err.message : t("tour.adminCheck"),
        variant: "destructive",
      });
    }
  }

  return (
    <div className="min-h-screen pt-24 pb-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="label mb-1.5">{t("tour.kicker")}</p>
            <h1 className="text-3xl font-bold text-white">{t("tour.title")}</h1>
            <p className="mt-1 text-[#AABAEA]">{t("tour.subtitle")}</p>
            {user && (
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                <span
                  data-testid="tour-cupos"
                  className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[#AABAEA]"
                >
                  {t("tour.limitsToday", {
                    picks: status.picksToday,
                    pickMax: DAILY_PICK_LIMIT,
                    tournaments: status.tournamentsToday,
                    tournamentMax: DAILY_TOURNAMENT_LIMIT,
                  })}
                </span>
                {status.hasFrame ? (
                  <Link href="/perfil">
                    <span className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#FDE68A]/35 bg-[#FDE68A]/10 px-2.5 py-1 font-semibold text-[#FDE68A]">
                      <Sparkles className="h-3 w-3" />
                      {t("tour.frameEarned")}
                    </span>
                  </Link>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[#8593BF]">
                    <Sparkles className="h-3 w-3" />
                    {t("tour.frameHint")}
                  </span>
                )}
              </div>
            )}
          </div>
          {/* Cualquier miembro con sesión puede organizar un torneo: la tarea
              «Crear un torneo» da puntos. Los resultados siguen en manos del admin. */}
          {user && (
            <Button
              onClick={() => setFormOpen((value) => !value)}
              disabled={tournamentsLeft(status) === 0 && !formOpen}
              title={
                tournamentsLeft(status) === 0
                  ? t("tour.tournamentLimit", { count: DAILY_TOURNAMENT_LIMIT })
                  : undefined
              }
              className="bg-primary text-white hover:bg-primary/90"
              data-testid="button-nuevo-torneo"
            >
              <Plus className="mr-1 h-4 w-4" />
              {formOpen ? t("common.cancel") : t("tour.new")}
            </Button>
          )}
        </div>

        {formOpen && user && (
          <div className="surface mb-5 rounded-2xl p-5">
            <div data-reveal className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="label mb-1 block">{t("tour.fieldTitle")}</span>
                <Input
                  value={titulo}
                  onChange={(event) => setTitulo(event.target.value.slice(0, 60))}
                  placeholder={t("tour.titlePlaceholder")}
                  className="border-white/10 bg-[#080F2A] text-sm text-white placeholder:text-[#8593BF]"
                />
              </label>
              <label className="block">
                <span className="label mb-1 block">{t("tour.date")}</span>
                <Input
                  type="date"
                  value={fecha}
                  onChange={(event) => setFecha(event.target.value)}
                  className="border-white/10 bg-[#080F2A] text-sm text-white"
                />
                <span className="mt-1 block text-[11px] text-[#8593BF]">{t("tour.dateHint")}</span>
              </label>
            </div>
            <label className="mt-3 block">
              <span className="label mb-1 block">{t("tour.teams")}</span>
              <Textarea
                value={equiposRaw}
                onChange={(event) => setEquiposRaw(event.target.value)}
                placeholder={t("tour.teamsPlaceholder")}
                rows={4}
                className="resize-none border-white/10 bg-[#080F2A] font-mono text-sm text-white placeholder:text-[#8593BF]"
              />
              <span className="mt-1 block text-[11px] text-[#8593BF]">
                {t("tour.teamsCount", { count: normalizeTeams(equiposRaw).length })}
              </span>
            </label>
            {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
            <Button
              onClick={() => void handleCreate()}
              disabled={saving}
              className="mt-3 w-full bg-primary text-white hover:bg-primary/90"
            >
              {saving ? t("tour.creating") : t("tour.create")}
            </Button>
          </div>
        )}

        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-64 rounded-2xl" />
          </div>
        ) : tournaments.length === 0 ? (
          <div className="surface rounded-2xl p-12 text-center">
            <Trophy className="mx-auto mb-3 h-10 w-10 text-[#8593BF]" />
            <p className="text-sm font-medium text-white">{t("tour.empty")}</p>
            <p className="mt-1 text-xs text-[#95A4D2]">
              {isAdmin ? t("tour.emptyAdmin") : t("tour.emptyUser")}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[280px_1fr]">
            <div className="space-y-2">
              {tournaments.map((tournament) => (
                <button
                  key={tournament.id}
                  type="button"
                  onClick={() => setSelectedId(tournament.id)}
                  className={`w-full rounded-xl border p-4 text-left transition-colors ${
                    selectedId === tournament.id
                      ? "border-primary/40 bg-primary/10"
                      : "border-white/10 bg-white/[0.03] hover:bg-white/[0.06]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-white">{tournament.titulo}</span>
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] ${STATUS_STYLE[tournament.estado]}`}>
                      {statusLabel(tournament.estado)}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-3 text-[11px] text-[#8593BF]">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3 w-3" />
                      {t("tour.teamsLabel", { count: tournament.equipos.length })}
                    </span>
                    {tournament.fecha && (
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays className="h-3 w-3" />
                        {new Date(`${tournament.fecha}T00:00:00`).toLocaleDateString(locale, {
                          day: "numeric",
                          month: "short",
                        })}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>

            {selected && (
              <div className="surface rounded-2xl p-5">
                <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-white">{selected.titulo}</h2>
                    <p className="text-xs text-[#95A4D2]">
                      {t("tour.bracketInfo", { count: selected.equipos.length })}
                      {isAdmin ? t("tour.bracketAdminHint") : ""}
                    </p>
                    {selected.fecha && (
                      <Link href={`/calendario?dia=${selected.fecha}`}>
                        <span className="mt-1 inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-primary hover:underline">
                          <CalendarDays className="h-3 w-3" />
                          {t("tour.seeCalendar")}
                        </span>
                      </Link>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {selected.campeon && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-yellow-400/30 bg-yellow-500/15 px-3 py-1 text-xs font-semibold text-yellow-300">
                        <Crown className="h-3.5 w-3.5" />
                        {selected.campeon}
                      </span>
                    )}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => void handleDelete(selected)}
                        aria-label={t("tour.delete")}
                        className="rounded-lg p-1.5 text-[#8593BF] transition-colors hover:bg-red-500/10 hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex gap-4 overflow-x-auto pb-2">
                  {rounds.map((round) => (
                    <div key={round.round} className="flex min-w-[190px] flex-1 flex-col justify-around gap-3">
                      <p className="text-center text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8593BF]">
                        {roundTitle(round.label)}
                      </p>
                      {round.matches.map((match) => (
                        <div key={match.key} className="overflow-hidden rounded-lg border border-white/10 bg-[#080F2A]/70">
                          {[match.a, match.b].map((team, index) => {
                            const isWinner = !!team && match.winner === team;
                            const playable = isAdmin && !!match.a && !!match.b;
                            return (
                              <button
                                key={`${match.key}-${index}`}
                                type="button"
                                disabled={!playable}
                                onClick={() => team && void handleWinner(team, match.key)}
                                className={`flex w-full items-center gap-2 px-2.5 py-2 text-left text-xs transition-colors ${
                                  index === 0 ? "border-b border-white/[0.07]" : ""
                                } ${
                                  isWinner
                                    ? "bg-emerald-500/15 font-semibold text-emerald-200"
                                    : team
                                      ? "text-[#C7D3F5] hover:bg-white/[0.06]"
                                      : "text-[#5C6A96]"
                                } ${playable ? "cursor-pointer" : "cursor-default"}`}
                              >
                                <span className="w-4 flex-none text-[10px] text-[#8593BF]">
                                  {index === 0 ? "A" : "B"}
                                </span>
                                <span className="truncate">{team ?? t("tour.tbd")}</span>
                                {isWinner && <Check className="ml-auto h-3 w-3 flex-none" />}
                              </button>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>

                {user && (
                  <div className="mt-5 border-t border-white/[0.07] pt-4">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="flex items-center gap-1.5 text-sm font-semibold text-white">
                        <Swords className="h-4 w-4 text-primary" />
                        {t("tour.myPick")}
                      </h3>
                      {picks[selected.id] && (
                        <span className="text-xs text-[#9FAEDC]">
                          {t("tour.youPickedStart")}
                          <strong className="text-white">{picks[selected.id]}</strong>
                          {pickResults[selected.id]?.acierto === true ? (
                            <>
                              <span className="ml-2 text-emerald-300">{t("tour.hit")}</span>
                              <span
                                data-testid="tour-premio"
                                className="ml-2 rounded-full border border-[#FDE68A]/35 bg-[#FDE68A]/10 px-2 py-0.5 text-[10px] font-semibold text-[#FDE68A]"
                              >
                                {t("tour.rewardWon", { count: PICK_WIN_POINTS })}
                              </span>
                            </>
                          ) : pickResults[selected.id]?.acierto === false ? (
                            <span className="ml-2 text-red-300">{t("tour.miss")}</span>
                          ) : null}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {selected.equipos.map((team) => (
                        <button
                          key={team}
                          type="button"
                          onClick={() => void handlePick(team)}
                          disabled={!pickOpen || !hasPickQuota}
                          className={`rounded-full border px-3 py-1 text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                            picks[selected.id] === team
                              ? "border-primary/50 bg-primary/20 text-white"
                              : "border-white/10 bg-white/[0.04] text-[#AABAEA] hover:bg-white/10 hover:text-white"
                          }`}
                        >
                          {team}
                        </button>
                      ))}
                    </div>
                    <p className="mt-2 text-[11px] text-[#8593BF]">
                      {pickOpen
                        ? hasPickQuota
                          ? `${t("tour.pickHint")} ${t("tour.pickCount", {
                              count: status.picksToday,
                              max: DAILY_PICK_LIMIT,
                            })}`
                          : t("tour.pickLimit", { count: DAILY_PICK_LIMIT })
                        : t("tour.pickClosed")}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
