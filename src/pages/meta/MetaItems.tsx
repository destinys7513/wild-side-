import { useEffect, useState } from "react";
import { ArrowLeftRight, Plus, Share2, Trash2, Trophy } from "lucide-react";
import { Link } from "wouter";
import { fetchItems, fetchBuilds, updateContent, type ItemEntry, type BuildEntry } from "@/lib/content";
import { setPageMeta } from "@/lib/seo";
import { useAppAuth } from "@/contexts/AuthContext";
import { useLatestPatch } from "@/hooks/useLatestPatch";
import { useToast } from "@/hooks/use-toast";
import { tierColor } from "@/lib/tier";
import { Skeleton } from "@/components/visual/Decor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  addCustomItem, ITEM_ROLES, ITEM_TIERS, ITEM_TYPES, listCustomItems, removeCustomItem,
} from "@/lib/customItems";
import { decodeItem, itemShareUrl } from "@/lib/customItemShare";
import { itemName, roleName, typeName } from "@/lib/gameTerms";
import { useI18n } from "@/lib/i18n";
import { useIsMobile } from "@/hooks/use-mobile";

const tierColors: Record<string, string> = {
  "S+": "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  "S": "bg-purple-500/20 text-purple-400 border-purple-500/30",
  "A": "bg-blue-500/20 text-blue-400 border-blue-500/30",
  "B": "bg-green-500/20 text-green-400 border-green-500/30",
  "C": "bg-gray-500/20 text-gray-400 border-gray-500/30",
};

const TIERS = ["S+", "S", "A", "B", "C"] as const;
const roles = ["Todos", "Mid", "Cazador", "Baron", "Support", "Jungla"];

function ItemIcon({ item, className = "w-9 h-9" }: { item: ItemEntry; className?: string }) {
  const { lang } = useI18n();
  const [failed, setFailed] = useState(false);

  if (item.image_url && !failed) {
    return (
      <img
        src={item.image_url}
        alt={itemName(item.name, lang)}
        width={36}
        height={36}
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
      {itemName(item.name, lang).slice(0, 2).toUpperCase()}
    </div>
  );
}

function ItemTierBadge({ item, onRefresh }: { item: ItemEntry; onRefresh: () => Promise<void> }) {
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  async function handleTierChange(newTier: string) {
    setSaving(true);
    try {
      await updateContent("items", item.id, {
        name: item.name,
        role: item.role,
        tier: newTier,
        winrate: item.winrate,
        usage: item.usage,
        type: item.type,
        color: item.color,
      });
      await onRefresh();
    } finally {
      setSaving(false);
      setEditing(false);
    }
  }

  if (editing) {
    return (
      <select
        autoFocus
        defaultValue={item.tier}
        disabled={saving}
        onChange={(e) => void handleTierChange(e.target.value)}
        onBlur={() => setEditing(false)}
        className="bg-[#080F2A] border border-primary/40 text-white text-xs rounded-md px-1.5 py-0.5 focus:outline-none focus:border-primary cursor-pointer flex-none"
        data-testid={`tier-select-item-${item.id}`}
      >
        {TIERS.map((t) => (
          <option key={t} value={t}>{t}</option>
        ))}
      </select>
    );
  }

  return (
    <div className="flex items-center gap-1 group/tier flex-none">
      <span className={`text-xs px-2.5 py-0.5 rounded-full border font-bold ${tierColors[item.tier]}`}>
        {item.tier}
      </span>
      <button
        data-testid={`edit-tier-item-${item.id}`}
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

export default function MetaItems() {
  const { t, lang } = useI18n();
  // Solo se dibuja una de las dos vistas: la tabla (PC) o las filas (móvil).
  const isMobile = useIsMobile();
  const patch = useLatestPatch();

  useEffect(() => {
    setPageMeta(
      lang === "es"
        ? "Meta objetos – WR Hub | Lista de niveles de objetos Wild Rift"
        : "Item meta – WR Hub | Wild Rift item tier list",
      lang === "es"
        ? `Lista de niveles de objetos y equipamientos recomendados para Wild Rift parche ${patch}. Descubre los objetos más usados, sus victorias y las mejores combinaciones por rol.`
        : `Wild Rift item tier list and recommended builds for patch ${patch}. See the most used items, their winrate and the best role combinations.`
    );
  }, [patch, lang]);

  const { isAdmin } = useAppAuth();
  const { toast } = useToast();
  const [selectedRole, setSelectedRole] = useState("Todos");
  const [items, setItems] = useState<ItemEntry[]>([]);
  const [builds, setBuilds] = useState<BuildEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [customItems, setCustomItems] = useState<ItemEntry[]>(() => listCustomItems());
  const [itemError, setItemError] = useState("");
  const [newItem, setNewItem] = useState({
    name: "",
    role: "Mid",
    tier: "A",
    type: "legendary",
    cost: "",
    color: "#8B9CD6",
  });

  useEffect(() => {
    async function load() {
      try {
        const [i, b] = await Promise.all([fetchItems(), fetchBuilds()]);
        setItems(i);
        setBuilds(b);
      } catch {
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  // Un objeto compartido por enlace entra en "Mis objetos" al abrir la página.
  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("item");
    if (!token) return;
    const result = decodeItem(token);
    if (!result.ok) {
      toast({ title: t("meta.importItem"), description: result.error, variant: "destructive" });
      return;
    }
    const added = addCustomItem(result.item, listCustomItems());
    if (!added.ok) {
      toast({ title: t("meta.importItem"), description: added.error, variant: "destructive" });
      return;
    }
    setCustomItems(added.items);
    toast({ title: t("meta.itemShared"), description: added.item.name });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tierOrder = ["S+", "S", "A", "B", "C"];

  const filteredItems = items
    .filter((i) => selectedRole === "Todos" || i.role === selectedRole)
    .sort((a, b) => tierOrder.indexOf(a.tier) - tierOrder.indexOf(b.tier));

  function handleAddItem() {
    setItemError("");
    const cost = Number(newItem.cost);
    const result = addCustomItem(
      {
        name: newItem.name,
        role: newItem.role,
        tier: newItem.tier,
        type: newItem.type,
        cost: Number.isFinite(cost) ? cost : 0,
        color: newItem.color,
      },
      customItems
    );

    if (!result.ok) {
      setItemError(result.error);
      return;
    }

    setCustomItems(result.items);
    setNewItem({ ...newItem, name: "", cost: "" });
    toast({
      title: t("meta.itemSaved"),
      description: t("meta.itemSavedDesc", { name: result.item.name }),
    });
  }

  function handleRemoveItem(id: number) {
    setCustomItems(removeCustomItem(id, customItems));
  }

  /** Copia un enlace con el objeto para que otra persona lo importe. */
  function handleShareItem(item: ItemEntry) {
    const url = itemShareUrl(window.location.origin, import.meta.env.BASE_URL, {
      name: item.name,
      role: item.role,
      tier: item.tier,
      type: item.type,
      cost: item.cost ?? 0,
      color: item.color,
    });
    void navigator.clipboard
      .writeText(url)
      .then(() => toast({ title: t("common.copied"), description: itemName(item.name, lang) }))
      .catch(() => window.prompt(t("meta.shareItem"), url));
  }

  if (loading) {
    return (
      <div className="min-h-screen pt-24 pb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <Skeleton className="h-9 w-56" />
          <Skeleton className="h-5 w-72" />
          <Skeleton className="h-40 w-full rounded-2xl" />
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-24 pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="label mb-1.5">{t("meta.store")}</p>
            <h1 className="text-3xl font-bold text-white mb-2">{t("meta.itemsTitle")}</h1>
            <p className="text-[#AABAEA]">{t("meta.itemsSubtitle", { patch })}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip px-3 py-1.5 text-[#C7D3F5]">
              {t("meta.livePatch", { patch })}
            </span>
            <Link href="/meta/comparar">
              <span className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-xs font-medium text-[#C7D3F5] transition-colors hover:bg-white/10 hover:text-white">
                <ArrowLeftRight className="h-3.5 w-3.5" />
                {t("nav.compare")}
              </span>
            </Link>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <div className="flex gap-2 flex-wrap">
            {roles.map((role) => (
              <button
                key={role}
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
        </div>

        <div className="surface rounded-xl border border-white/10 p-5 mb-6">
          <div className="mb-4 flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/15 ring-1 ring-primary/25">
              <Trophy className="w-4 h-4 text-primary" />
            </span>
            <h2 className="text-white font-semibold">{t("meta.ownItems")}</h2>
            <span className="ml-auto text-[#8E9DCB] text-xs">
              {t("meta.ownItemsHint", { count: customItems.length })}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
            <label className="col-span-2 block">
              <span className="label mb-1 block">{t("common.name")}</span>
              <Input
                value={newItem.name}
                onChange={(event) => setNewItem({ ...newItem, name: event.target.value })}
                placeholder={t("meta.itemNamePlaceholder")}
                maxLength={40}
                className="border-white/10 bg-[#080F2A] text-sm text-white placeholder:text-[#8593BF]"
              />
            </label>
            <label className="block">
              <span className="label mb-1 block">{t("common.role")}</span>
              <select
                value={newItem.role}
                onChange={(event) => setNewItem({ ...newItem, role: event.target.value })}
                className="w-full rounded-lg border border-white/10 bg-[#080F2A] px-2 py-2 text-sm text-white focus:border-primary/50 focus:outline-none"
              >
                {ITEM_ROLES.map((role) => (
                  <option key={role} value={role}>{roleName(role, lang)}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="label mb-1 block">{t("common.tier")}</span>
              <select
                value={newItem.tier}
                onChange={(event) => setNewItem({ ...newItem, tier: event.target.value })}
                className="w-full rounded-lg border border-white/10 bg-[#080F2A] px-2 py-2 text-sm text-white focus:border-primary/50 focus:outline-none"
              >
                {ITEM_TIERS.map((tier) => (
                  <option key={tier} value={tier}>{tier}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="label mb-1 block">{t("common.type")}</span>
              <select
                value={newItem.type}
                onChange={(event) => setNewItem({ ...newItem, type: event.target.value })}
                className="w-full rounded-lg border border-white/10 bg-[#080F2A] px-2 py-2 text-sm text-white focus:border-primary/50 focus:outline-none"
              >
                {ITEM_TYPES.map((type) => (
                  <option key={type} value={type}>{typeName(type, lang)}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="label mb-1 block">{t("common.cost")}</span>
              <Input
                value={newItem.cost}
                onChange={(event) => setNewItem({ ...newItem, cost: event.target.value.replace(/[^0-9]/g, "") })}
                placeholder="3000"
                inputMode="numeric"
                className="border-white/10 bg-[#080F2A] text-sm text-white placeholder:text-[#8593BF]"
              />
            </label>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1.5 text-[11px] text-[#8593BF]">
              {t("meta.color")}
              <input
                type="color"
                value={newItem.color}
                onChange={(event) => setNewItem({ ...newItem, color: event.target.value })}
                aria-label={t("meta.color")}
                className="h-6 w-8 cursor-pointer rounded border border-white/10 bg-transparent"
              />
            </span>
            <Button onClick={handleAddItem} size="sm" className="bg-primary text-white hover:bg-primary/90">
              <Plus className="mr-1 h-4 w-4" /> {t("meta.saveItem")}
            </Button>
            {itemError && <span className="text-xs text-red-400">{itemError}</span>}
          </div>

          {customItems.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2">
              {customItems.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5"
                >
                  <span
                    className="flex h-6 w-6 items-center justify-center rounded text-[10px] font-bold"
                    style={{ backgroundColor: `${item.color}25`, color: item.color }}
                  >
                    {itemName(item.name, lang).slice(0, 2).toUpperCase()}
                  </span>
                  <span className="text-xs text-[#C7D3F5]">{itemName(item.name, lang)}</span>
                  <span className="text-[10px] text-[#8593BF]">
                    {item.tier} · {roleName(item.role, lang)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleShareItem(item)}
                    aria-label={t("meta.shareItem")}
                    title={t("meta.shareItem")}
                    className="rounded p-1 text-[#8593BF] transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveItem(item.id)}
                    aria-label={`${t("common.delete")} ${itemName(item.name, lang)}`}
                    className="rounded p-1 text-[#8593BF] transition-colors hover:bg-red-500/10 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="surface rounded-xl border border-white/10 overflow-hidden">
          {!isMobile && (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[#9FAEDC] uppercase tracking-wider">{t("common.name")}</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-[#9FAEDC] uppercase tracking-wider">{t("common.cost")}</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[#9FAEDC] uppercase tracking-wider">{t("common.role")}</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[#9FAEDC] uppercase tracking-wider">{t("common.tier")}</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-[#9FAEDC] uppercase tracking-wider">{t("common.winrate")}</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-[#9FAEDC] uppercase tracking-wider">{t("common.usage")}</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[#9FAEDC] uppercase tracking-wider">{t("common.type")}</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((item) => (
                  <tr
                    key={item.id}
                    className="border-b border-white/5 transition-colors hover:bg-white/[0.05]"
                    style={{ boxShadow: `inset 3px 0 0 0 ${tierColor(item.tier)}` }}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <ItemIcon item={item} />
                        <span className="text-white font-medium text-sm truncate max-w-xs">
                          {itemName(item.name, lang)}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right text-[#AABAEA] whitespace-nowrap">
                      {item.cost ? item.cost.toLocaleString(lang === "es" ? "es-ES" : "en-GB") : "—"}
                    </td>
                    <td className="px-4 py-3 text-[#AABAEA] text-sm">{roleName(item.role, lang)}</td>
                    <td className="px-4 py-3 text-center">
                      {isAdmin ? (
                        <ItemTierBadge item={item} onRefresh={async () => { const data = await fetchItems(); setItems(data); }} />
                      ) : (
                        <span className={`text-xs px-2.5 py-0.5 rounded-full border font-bold ${tierColors[item.tier]}`}>
                          {item.tier}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-[#B9C6EE] font-semibold">{item.winrate}%</td>
                    <td className="px-4 py-3 text-right text-[#9FAEDC]">{item.usage}%</td>
                    <td className="px-4 py-3 text-[#8E9DCB]">{typeName(item.type, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}

          {/* En móvil cada objeto va en una fila ancha: se ve todo sin arrastrar de lado. */}
          {isMobile && (
          <div className="divide-y divide-white/5" data-testid="item-cards-movil">
            {filteredItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-2.5 px-3 py-2.5"
                style={{ boxShadow: `inset 3px 0 0 0 ${tierColor(item.tier)}` }}
              >
                <ItemIcon item={item} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="min-w-0 text-sm font-medium leading-snug text-white">{itemName(item.name, lang)}</span>
                    {isAdmin ? (
                      <ItemTierBadge item={item} onRefresh={async () => { const data = await fetchItems(); setItems(data); }} />
                    ) : (
                      <span className={`flex-none rounded-full border px-2 py-0.5 text-[10px] font-bold ${tierColors[item.tier]}`}>
                        {item.tier}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 truncate whitespace-nowrap text-[11px] text-[#8E9DCB]">
                    {roleName(item.role, lang)}{" · "}{typeName(item.type, lang)}{" · "}{item.cost ? item.cost.toLocaleString(lang === "es" ? "es-ES" : "en-GB") : "—"}
                  </div>
                </div>
                <div className="w-16 flex-none text-right">
                  <div className="text-sm font-semibold text-[#B9C6EE] tabular-nums">{item.winrate}%</div>
                  <div className="truncate text-[11px] text-[#9FAEDC] tabular-nums">{item.usage}% {t("common.usage")}</div>
                </div>
              </div>
            ))}
          </div>
          )}
        </div>
      </div>
    </div>
  );
}
