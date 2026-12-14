import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { BookOpen, CalendarDays, Plus, Search, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/visual/Decor";
import { setPageMeta } from "@/lib/seo";
import { getContributions, type Contribution } from "@/lib/auth";
import { normalizeText } from "@/lib/text";
import { authorColor } from "@/lib/authorColors";
import { useI18n } from "@/lib/i18n";

const ALL = "__all__";

/**
 * Guías y aportes aprobados por el admin. Reutiliza la tabla de
 * contribuciones que ya existe, así no hace falta esquema nuevo.
 */
export default function Guias() {
  const { t, lang } = useI18n();

  useEffect(() => {
    setPageMeta(
      lang === "es"
        ? "Guías de la comunidad – WR Hub | Builds, datos y correcciones"
        : "Community guides – WR Hub | Builds, data and fixes",
      lang === "es"
        ? "Guías, builds y correcciones enviadas por la comunidad de Wild Rift y aprobadas por el equipo de WR Hub."
        : "Guides, builds and fixes sent by the Wild Rift community and approved by the WR Hub team."
    );
  }, [lang]);

  const [contributions, setContributions] = useState<Contribution[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [type, setType] = useState(ALL);

  useEffect(() => {
    let active = true;
    void getContributions()
      .then((rows) => {
        if (active) setContributions(rows.filter((row) => row.approved));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const types = useMemo(
    () => [ALL, ...Array.from(new Set(contributions.map((item) => item.type)))],
    [contributions]
  );

  const filtered = useMemo(() => {
    const needle = normalizeText(query);
    return contributions.filter((item) => {
      if (type !== ALL && item.type !== type) return false;
      if (!needle) return true;
      return normalizeText(`${item.title} ${item.description} ${item.author}`).includes(needle);
    });
  }, [contributions, query, type]);

  return (
    <div className="min-h-screen pt-24 pb-16">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="label mb-1.5">{t("guides.kicker")}</p>
            <h1 className="text-3xl font-bold text-white">{t("guides.title")}</h1>
            <p className="mt-1 text-[#AABAEA]">
              {t("guides.introStart")}
              <strong className="font-semibold text-white">{t("nav.contribute")}</strong>
              {t("guides.introEnd")}
            </p>
          </div>
        </div>

        <div className="mb-5 flex flex-col gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8593BF]" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("guides.search")}
              className="border-white/10 bg-[#080F2A]/70 pl-9 text-sm text-white placeholder:text-[#8593BF]"
              data-testid="input-buscar-guia"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {types.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setType(item)}
                aria-pressed={type === item}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  type === item
                    ? "border-primary/40 bg-primary/20 text-white"
                    : "border-white/10 bg-white/[0.04] text-[#AABAEA] hover:bg-white/10 hover:text-white"
                }`}
              >
                {item === ALL ? t("guides.all") : item}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div data-reveal className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-40 rounded-2xl" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="surface rounded-2xl p-12 text-center">
            <BookOpen className="mx-auto mb-3 h-10 w-10 text-[#8593BF]" />
            <p className="text-sm font-medium text-white">
              {contributions.length === 0 ? t("guides.none") : t("guides.noMatch")}
            </p>
            <p className="mx-auto mt-1 max-w-sm text-xs text-[#95A4D2]">
              {contributions.length === 0 ? t("guides.noneHint") : t("guides.noMatchHint")}
            </p>
            {contributions.length === 0 && (
              <Button
                onClick={() => window.dispatchEvent(new Event("wr-open-contribute"))}
                className="mt-4 bg-primary text-white hover:bg-primary/90"
                data-testid="button-nueva-guia"
              >
                <Plus className="mr-1 h-4 w-4" />
                {t("guides.first")}
              </Button>
            )}
          </div>
        ) : (
          <div data-reveal className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {filtered.map((item) => {
              const accent = authorColor(item.author);
              return (
                <article key={item.id} className="surface lift flex h-full flex-col rounded-2xl p-5">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="rounded-full border border-primary/25 bg-primary/15 px-2.5 py-0.5 text-[11px] font-medium text-[#C7A6FF]">
                      {item.type}
                    </span>
                    <span className="flex items-center gap-1 text-[11px] text-[#8593BF]">
                      <CalendarDays className="h-3 w-3" />
                      {item.date}
                    </span>
                  </div>
                  <h2 className="text-base font-semibold text-white">{item.title}</h2>
                  <p className="mt-2 flex-1 whitespace-pre-wrap text-sm leading-relaxed text-[#AABAEA]">
                    {item.description}
                  </p>
                  <div className="mt-4 flex items-center gap-2 border-t border-white/[0.06] pt-3">
                    <span
                      className="flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold uppercase ring-1 ring-white/10"
                      style={{ background: `${accent}22`, color: accent }}
                    >
                      {item.author.slice(0, 1)}
                    </span>
                    <Link href={`/perfil/${encodeURIComponent(item.author)}`}>
                      <span className="flex cursor-pointer items-center gap-1 text-xs text-[#9FAEDC] transition-colors hover:text-white">
                        <UserRound className="h-3 w-3" />
                        {item.author}
                      </span>
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
