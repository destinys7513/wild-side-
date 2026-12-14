import { useEffect, useState } from "react";
import { Plus, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ChampionEntry, ItemEntry, RuneEntry } from "@/lib/content";
import { ITEMS_PER_BUILD, MAX_NOTE_LENGTH, MAX_RUNES, ROLES, saveBuild, type SavedBuild } from "@/lib/userBuilds";
import { claimTask } from "@/lib/pointTasks";
import type { SharedBuild } from "@/lib/buildShare";
import { itemName, pathName, roleName } from "@/lib/gameTerms";
import { useI18n } from "@/lib/i18n";

interface BuildEditorProps {
  champions: ChampionEntry[];
  items: ItemEntry[];
  runes: RuneEntry[];
  initial: SharedBuild | null;
  onSaved: (build: SavedBuild) => void;
}

const emptyItems = Array.from({ length: ITEMS_PER_BUILD }, () => "");
const emptyRunes = Array.from({ length: MAX_RUNES }, () => "");

export default function BuildEditor({ champions, items, runes, initial, onSaved }: BuildEditorProps) {
  const { t, lang } = useI18n();
  const [champion, setChampion] = useState(champions[0]?.name ?? "");
  const [role, setRole] = useState<string>(ROLES[0]);
  const [buildItems, setBuildItems] = useState<string[]>(emptyItems);
  const [buildRunes, setBuildRunes] = useState<string[]>(emptyRunes);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!initial) return;
    setChampion(initial.champion);
    setRole(initial.role);
    setBuildItems(
      Array.from({ length: ITEMS_PER_BUILD }, (_, index) => initial.items[index] ?? "")
    );
    setBuildRunes(Array.from({ length: MAX_RUNES }, (_, index) => initial.runes[index] ?? ""));
    setNote(initial.note);
    setError("");
  }, [initial]);

  useEffect(() => {
    if (!champion && champions[0]) setChampion(champions[0].name);
  }, [champion, champions]);

  function handleSave() {
    setError("");
    const known = champion || champions[0]?.name || "";
    const result = saveBuild({
      champion: known,
      role,
      items: buildItems,
      runes: buildRunes.filter(Boolean),
      note,
      source: initial ? "Enlace compartido" : undefined,
    });

    if (!result.ok) {
      setError(result.error);
      return;
    }

    setBuildItems(emptyItems);
    setBuildRunes(emptyRunes);
    setNote("");
    // Crear una build suma puntos (el servidor limita a una vez al día).
    void claimTask("build");
    onSaved(result.build);
  }

  function setItemsAt(index: number, value: string) {
    setBuildItems((prev) => prev.map((item, position) => (position === index ? value : item)));
  }

  function setRuneAt(index: number, value: string) {
    setBuildRunes((prev) => prev.map((rune, position) => (position === index ? value : rune)));
  }

  return (
    <div className="surface rounded-2xl p-5">
      <div className="mb-4 flex items-center gap-2">
        {initial ? <Sparkles className="h-4 w-4 text-primary" /> : <Plus className="h-4 w-4 text-primary" />}
        <h2 className="text-sm font-semibold text-white">
          {initial ? t("meta.sharedBuild") : t("meta.newBuild")}
        </h2>
        {initial && (
          <span className="ml-auto rounded-full border border-primary/30 bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">
            {t("meta.fromLink")}
          </span>
        )}
      </div>

      <div className="mb-3 grid grid-cols-2 gap-3">
        <label className="block">
          <span className="label mb-1 block">{t("common.champion")}</span>
          <select
            value={champion}
            onChange={(event) => setChampion(event.target.value)}
            className="w-full rounded-lg border border-white/10 bg-[#080F2A] px-3 py-2 text-sm text-white focus:border-primary/50 focus:outline-none"
          >
            {champions.map((entry) => (
              <option key={entry.id} value={entry.name}>
                {entry.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="label mb-1 block">{t("common.role")}</span>
          <select
            value={role}
            onChange={(event) => setRole(event.target.value)}
            className="w-full rounded-lg border border-white/10 bg-[#080F2A] px-3 py-2 text-sm text-white focus:border-primary/50 focus:outline-none"
          >
            {ROLES.map((entry) => (
              <option key={entry} value={entry}>
                {roleName(entry, lang)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mb-3 space-y-2">
        <span className="label block">{t("meta.itemsCount", { count: ITEMS_PER_BUILD })}</span>
        {buildItems.map((item, index) => (
          <select
            key={index}
            value={item}
            onChange={(event) => setItemsAt(index, event.target.value)}
            aria-label={`${t("common.items")} ${index + 1}`}
            className="w-full rounded-lg border border-white/10 bg-[#080F2A] px-3 py-2 text-sm text-white focus:border-primary/50 focus:outline-none"
          >
            <option value="">{t("meta.itemN", { n: index + 1 })}</option>
            {item && !items.some((entry) => entry.name === item) && (
              <option value={item}>{item} {t("meta.notPublished")}</option>
            )}
            {items.map((entry) => (
              <option key={entry.id} value={entry.name}>
                {itemName(entry.name, lang)}
              </option>
            ))}
          </select>
        ))}
      </div>

      {runes.length > 0 && (
        <div className="mb-3 space-y-2">
          <span className="label block">{t("meta.runesUpTo", { count: MAX_RUNES })}</span>
          {buildRunes.map((rune, index) => (
            <select
              key={index}
              value={rune}
              onChange={(event) => setRuneAt(index, event.target.value)}
              aria-label={`${t("common.runes")} ${index + 1}`}
              className="w-full rounded-lg border border-white/10 bg-[#080F2A] px-3 py-2 text-sm text-white focus:border-primary/50 focus:outline-none"
            >
              <option value="">{t("meta.runeN", { n: index + 1 })}</option>
              {rune && !runes.some((entry) => entry.name === rune) && (
                <option value={rune}>{rune} {t("meta.notPublishedF")}</option>
              )}
              {runes.map((entry) => (
                <option key={entry.id} value={entry.name}>
                  {entry.name} · {pathName(entry.path, lang)}
                </option>
              ))}
            </select>
          ))}
        </div>
      )}

      <label className="mb-3 block">
        <span className="label mb-1 block">{t("meta.note")}</span>
        <Input
          value={note}
          onChange={(event) => setNote(event.target.value.slice(0, MAX_NOTE_LENGTH))}
          placeholder={t("meta.notePlaceholder")}
          className="border-white/10 bg-[#080F2A] text-sm text-white placeholder:text-[#8593BF]"
        />
      </label>

      {error && <p className="mb-3 text-xs text-red-400">{error}</p>}

      <Button onClick={handleSave} className="w-full bg-primary text-white hover:bg-primary/90">
        {initial ? t("meta.saveToMine") : t("meta.saveBuild")}
      </Button>
      <p className="mt-2 text-center text-[11px] text-[#8593BF]">{t("meta.localOnly")}</p>
    </div>
  );
}
