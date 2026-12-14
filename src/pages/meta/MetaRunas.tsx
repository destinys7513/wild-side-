import { useEffect, useState } from "react";
import { ArrowLeftRight, Check, X } from "lucide-react";
import { fetchRunes, type RuneEntry } from "@/lib/content";
import { setPageMeta } from "@/lib/seo";
import { useLatestPatch } from "@/hooks/useLatestPatch";
import { Skeleton } from "@/components/visual/Decor";
import { compareRunes } from "@/lib/metaCompare";
import { pathName } from "@/lib/gameTerms";
import { useI18n } from "@/lib/i18n";

const PATH_ORDER = ["Keystone", "Domination", "Resolve", "Inspiration"];

const pathColors: Record<string, string> = {
  Keystone: "#7C5CD6",
  Domination: "#EF4444",
  Resolve: "#22C55E",
  Inspiration: "#8B5CF6",
};

const pathLabels: Record<string, string> = {
  Keystone: "Piedras angulares",
  Domination: "Dominación",
  Resolve: "Determinación",
  Inspiration: "Inspiración",
};

const pathDescriptions: Record<string, string> = {
  Keystone: "La runa principal de la página: define tu estilo de juego",
  Domination: "Daño explosivo y presión sobre los objetivos",
  Resolve: "Aguante, curación y resistencia en combate",
  Inspiration: "Utilidad, oro y movilidad fuera de lo común",
};

const pathLabelsEn: Record<string, string> = {
  Keystone: "Keystones",
  Domination: "Domination",
  Resolve: "Resolve",
  Inspiration: "Inspiration",
};

const pathDescriptionsEn: Record<string, string> = {
  Keystone: "The main rune of the page: it defines your playstyle",
  Domination: "Burst damage and pressure on objectives",
  Resolve: "Durability, healing and combat resistance",
  Inspiration: "Utility, gold and unusual movement",
};

function RuneIcon({ rune, size = "w-11 h-11" }: { rune: RuneEntry; size?: string }) {
  const [failed, setFailed] = useState(false);
  const color = pathColors[rune.path_en ?? ""] ?? "#8B9CD6";

  if (rune.image_url && !failed) {
    return (
      <img
        src={rune.image_url}
        alt={rune.name}
        width={44}
        height={44}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className={`${size} flex-none rounded-full bg-white/5 object-contain`}
      />
    );
  }

  return (
    <div
      className={`${size} rounded-full flex items-center justify-center text-xs font-bold flex-none`}
      style={{ backgroundColor: `${color}25`, color }}
    >
      {rune.name.slice(0, 2).toUpperCase()}
    </div>
  );
}

export default function MetaRunas() {
  const { t, lang } = useI18n();
  const patch = useLatestPatch();
  const [runes, setRunes] = useState<RuneEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPath, setSelectedPath] = useState("Keystone");
  const [compareAId, setCompareAId] = useState<number | null>(null);
  const [compareBId, setCompareBId] = useState<number | null>(null);

  const labels = lang === "es" ? pathLabels : pathLabelsEn;
  const descriptions = lang === "es" ? pathDescriptions : pathDescriptionsEn;

  useEffect(() => {
    setPageMeta(
      lang === "es"
        ? `Meta runas – WR Hub | Runas Wild Rift parche ${patch}`
        : `Rune meta – WR Hub | Wild Rift runes patch ${patch}`,
      lang === "es"
        ? `Árbol de runas de Wild Rift para el parche ${patch}: piedras angulares y runas secundarias de Dominación, Determinación e Inspiración, con iconos y descripciones en español.`
        : `Wild Rift rune tree for patch ${patch}: keystones and secondary runes from Domination, Resolve and Inspiration, with icons and descriptions.`
    );
  }, [patch, lang]);

  useEffect(() => {
    async function load() {
      try {
        setRunes(await fetchRunes());
      } catch {
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const paths = PATH_ORDER.filter((key) => runes.some((rune) => rune.path_en === key));
  const activePath = paths.includes(selectedPath) ? selectedPath : paths[0] ?? "Keystone";
  const visible = runes
    .filter((rune) => rune.path_en === activePath)
    .sort((a, b) => (a.slot ?? 0) - (b.slot ?? 0) || a.name.localeCompare(b.name));

  const compareA = runes.find((rune) => rune.id === compareAId) ?? runes[0];
  const fallbackB = runes.find(
    (rune) =>
      rune.id !== runes[0]?.id &&
      !(rune.path_en === runes[0]?.path_en && rune.slot === runes[0]?.slot)
  );
  const compareB = runes.find((rune) => rune.id === compareBId) ?? fallbackB ?? runes[1];
  const runeComparison = compareA && compareB ? compareRunes(compareA, compareB, lang) : null;

  const rowLabels: Record<string, string> = {
    path: t("meta.runePath"),
    slot: t("meta.runeSlot"),
    name: t("meta.originalName"),
  };

  if (loading) {
    return (
      <div className="min-h-screen pt-24 pb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <Skeleton className="h-9 w-56" />
          <div data-reveal className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-28 rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-24 pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="label mb-1.5">{t("meta.runeTree")}</p>
            <h1 className="text-3xl font-bold text-white mb-2">{t("meta.runesTitle")}</h1>
            <p className="text-[#AABAEA]">{t("meta.runesSubtitle", { patch })}</p>
          </div>
          <span className="chip px-3 py-1.5 text-[#C7D3F5]">
            {runes.length > 0 ? t("meta.syncedRunes", { count: runes.length }) : t("common.none")}
          </span>
        </div>

        {runes.length === 0 ? (
          <p className="text-[#8E9DCB] text-sm py-8">{t("meta.noRunes")}</p>
        ) : (
          <>
            {/* Selector de sendas */}
            <div data-reveal className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-10">
              {paths.map((key) => (
                <button
                  key={key}
                  data-testid={`rune-path-${key.toLowerCase()}`}
                  onClick={() => setSelectedPath(key)}
                  aria-pressed={activePath === key}
                  className={`relative overflow-hidden rounded-xl border p-4 text-center transition-all ${
                    activePath === key
                      ? "bg-white/[0.08]"
                      : "surface border-white/10 hover:bg-white/5"
                  }`}
                  style={
                    activePath === key
                      ? {
                          borderColor: `${pathColors[key]}66`,
                          boxShadow: `inset 0 0 0 1px ${pathColors[key]}44, 0 20px 44px -30px ${pathColors[key]}`,
                        }
                      : undefined
                  }
                >
                  {activePath === key && (
                    <span
                      className="absolute inset-x-0 top-0 h-[2px]"
                      style={{ background: `linear-gradient(90deg, ${pathColors[key]}, transparent)` }}
                      aria-hidden="true"
                    />
                  )}
                  <div
                    className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-full text-sm font-bold"
                    style={{
                      backgroundColor: `${pathColors[key]}25`,
                      color: pathColors[key],
                      boxShadow: activePath === key ? `0 0 0 1.5px ${pathColors[key]}66` : undefined,
                    }}
                  >
                    {runes.filter((rune) => rune.path_en === key).length}
                  </div>
                  <div className="text-white text-sm font-semibold">{labels[key] ?? key}</div>
                  <div className="text-[#95A4D2] text-xs mt-0.5 line-clamp-2">{descriptions[key] ?? ""}</div>
                </button>
              ))}
            </div>

            {runeComparison && compareA && compareB && (
              <div className="surface rounded-xl p-5 mb-10">
                <div className="mb-4 flex flex-wrap items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-500/15 ring-1 ring-purple-400/25">
                    <ArrowLeftRight className="h-4 w-4 text-purple-300" />
                  </span>
                  <h2 className="text-white font-semibold">{t("meta.runeCompare")}</h2>
                  <span
                    className={`ml-auto inline-flex items-center gap-1 text-xs ${
                      runeComparison.compatible ? "text-emerald-300" : "text-red-300"
                    }`}
                  >
                    {runeComparison.compatible ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                    {runeComparison.compatible ? t("meta.combinable") : t("meta.notCombinable")}
                  </span>
                </div>

                <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {[compareA, compareB].map((rune, index) => (
                    <select
                      key={index}
                      value={rune.id}
                      onChange={(event) => {
                        const id = Number(event.target.value);
                        if (index === 0) setCompareAId(id);
                        else setCompareBId(id);
                      }}
                      aria-label={`${t("common.runes")} ${index === 0 ? "A" : "B"}`}
                      data-testid={`rune-compare-${index === 0 ? "a" : "b"}`}
                      className="w-full rounded-lg border border-white/10 bg-[#080F2A] px-3 py-2 text-sm text-white focus:border-primary/50 focus:outline-none"
                    >
                      {runes.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.name} · {pathName(option.path, lang)}
                        </option>
                      ))}
                    </select>
                  ))}
                </div>

                <p className="mb-3 text-xs text-[#C7D3F5]">{runeComparison.verdict}</p>

                <div className="divide-y divide-white/[0.06]">
                  {runeComparison.rows
                    .filter((row) => row.key !== "effect")
                    .map((row) => (
                      <div key={row.key} className="grid grid-cols-[1fr_6rem_1fr] items-center gap-2 py-2">
                        <span className="text-right text-xs text-[#C7D3F5]">{row.a}</span>
                        <span className="text-center text-[10px] uppercase tracking-wider text-[#8E9DCB]">
                          {rowLabels[row.key] ?? row.key}
                        </span>
                        <span className="text-xs text-[#C7D3F5]">{row.b}</span>
                      </div>
                    ))}
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3 text-[11px] leading-relaxed text-[#9FAEDC]">
                  <p>{compareA.description || t("meta.noDescription")}</p>
                  <p>{compareB.description || t("meta.noDescription")}</p>
                </div>
              </div>
            )}

            <div className="mb-4 flex items-baseline gap-2">
              <h2 className="text-white font-semibold text-lg" style={{ color: pathColors[activePath] }}>
                {labels[activePath] ?? activePath}
              </h2>
              <span className="text-[#8E9DCB] text-xs">
                {visible.length} {visible.length === 1 ? t("meta.runeUnit") : t("meta.runesUnit")}
              </span>
            </div>

            <div data-reveal className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {visible.map((rune) => (
                <div
                  key={rune.id}
                  data-testid={`rune-${(rune.name_en ?? String(rune.id)).toLowerCase().replace(/\s+/g, "-")}`}
                  className="surface lift relative overflow-hidden rounded-xl p-4"
                  style={{ boxShadow: `inset 3px 0 0 0 ${pathColors[rune.path_en ?? ""] ?? "#8B9CD6"}` }}
                >
                  <div className="flex items-center gap-3">
                    <RuneIcon rune={rune} />
                    <div className="min-w-0">
                      <div className="text-white font-semibold text-sm truncate">{rune.name}</div>
                      <div className="text-[#95A4D2] text-xs">
                        {pathName(rune.path, lang)}
                        {rune.path_en !== "Keystone" && rune.slot
                          ? ` · ${t("meta.slot", { n: rune.slot })}`
                          : ""}
                      </div>
                    </div>
                  </div>
                  {rune.description && (
                    <p className="text-[#9FAEDC] text-xs leading-relaxed mt-3">{rune.description}</p>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        <p className="text-[#8593BF] text-xs text-center mt-8">
          {t("meta.updatedAuto", { patch })}
          {runes.length > 0 ? ` · ${runes.length} ${t("meta.runesUnit")}` : ""}
        </p>
      </div>
    </div>
  );
}
