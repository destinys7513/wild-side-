import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { CalendarDays, Package, Search, Sparkles, Sword, Trophy, UserRound } from "lucide-react";
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator,
} from "@/components/ui/command";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  fetchChampions, fetchEvents, fetchItems, fetchPatches, fetchRunes,
  type ChampionEntry, type EventEntry, type ItemEntry, type PatchEntry, type RuneEntry,
} from "@/lib/content";
import { listProfiles, type UserProfile } from "@/lib/auth";
import { slugify } from "@/lib/text";
import { itemName, localizeText, pathName, roleName } from "@/lib/gameTerms";
import { useI18n, type MessageKey } from "@/lib/i18n";

const PAGES: { key: MessageKey; href: string }[] = [
  { key: "nav.home", href: "/" },
  { key: "nav.champions", href: "/meta/campeones" },
  { key: "nav.items", href: "/meta/items" },
  { key: "nav.runes", href: "/meta/runas" },
  { key: "nav.compare", href: "/meta/comparar" },
  { key: "nav.updates", href: "/actualizaciones" },
  { key: "nav.calendar", href: "/calendario" },
  { key: "footer.points", href: "/puntos" },
  { key: "nav.guides", href: "/guias" },
  { key: "nav.lfg", href: "/equipo" },
  { key: "nav.tournaments", href: "/torneos" },
  { key: "palette.myProfile", href: "/perfil" },
];

export default function CommandPalette() {
  const { t, lang } = useI18n();
  const [, setLocation] = useLocation();
  const [open, setOpen] = useState(false);
  const [champions, setChampions] = useState<ChampionEntry[]>([]);
  const [items, setItems] = useState<ItemEntry[]>([]);
  const [runes, setRunes] = useState<RuneEntry[]>([]);
  const [patches, setPatches] = useState<PatchEntry[]>([]);
  const [events, setEvents] = useState<EventEntry[]>([]);
  const [members, setMembers] = useState<UserProfile[]>([]);
  const loaded = useRef(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    const onOpen = () => setOpen(true);

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("wr-open-search", onOpen);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("wr-open-search", onOpen);
    };
  }, []);

  useEffect(() => {
    if (!open || loaded.current) return;
    loaded.current = true;

    let active = true;
    void Promise.all([
      fetchChampions(),
      fetchItems(),
      fetchRunes(),
      fetchPatches(),
      fetchEvents(),
      listProfiles().catch(() => []),
    ]).then(([champList, itemList, runeList, patchList, eventList, memberList]) => {
      if (!active) return;
      setChampions(champList);
      setItems(itemList);
      setRunes(runeList);
      setPatches(patchList);
      setEvents(eventList);
      setMembers(memberList);
    });

    return () => {
      active = false;
    };
  }, [open]);

  function go(href: string) {
    setOpen(false);
    setLocation(href);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="surface border-white/10 text-white max-w-xl p-0 gap-0 overflow-hidden">
        <DialogTitle className="sr-only">{t("palette.title")}</DialogTitle>
        <Command className="bg-transparent text-white">
          <CommandInput
            placeholder={t("palette.placeholder")}
            className="text-white placeholder:text-[#8E9DCB]"
          />
          <CommandList className="max-h-[360px]">
            <CommandEmpty className="text-[#95A4D2]">{t("palette.empty")}</CommandEmpty>

            {champions.length > 0 && (
              <CommandGroup heading={t("palette.champions")}>
                {champions.map((champion) => (
                  <CommandItem
                    key={`champ-${champion.id}`}
                    value={`${champion.name} ${champion.role}`}
                    onSelect={() => go(`/meta/campeones/${slugify(champion.name)}`)}
                    className="data-[selected=true]:bg-white/10 data-[selected=true]:text-white cursor-pointer"
                  >
                    {champion.image_url ? (
                      <img
                        src={champion.image_url}
                        alt=""
                        loading="lazy"
                        className="h-5 w-5 flex-none rounded object-cover object-top ring-1 ring-white/10"
                      />
                    ) : (
                      <Sword className="text-primary" />
                    )}
                    <span>{champion.name}</span>
                    <span className="ml-auto text-xs text-[#95A4D2]">{roleName(champion.role, lang)}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            {items.length > 0 && (
              <>
                <CommandSeparator className="bg-white/10" />
                <CommandGroup heading={t("palette.items")}>
                  {items.map((item) => (
                    <CommandItem
                      key={`item-${item.id}`}
                      value={`${item.name} ${item.name_en ?? ""} ${item.role}`}
                      onSelect={() => go("/meta/items")}
                      className="data-[selected=true]:bg-white/10 data-[selected=true]:text-white cursor-pointer"
                    >
                      {item.image_url ? (
                        <img
                          src={item.image_url}
                          alt=""
                          loading="lazy"
                          className="h-5 w-5 flex-none rounded bg-white/5 object-contain ring-1 ring-white/10"
                        />
                      ) : (
                        <Package className="text-blue-400" />
                      )}
                      <span>{itemName(item.name, lang)}</span>
                      <span className="ml-auto text-xs text-[#95A4D2]">
                        {item.cost ? `${item.cost} ${t("palette.gold")}` : roleName(item.role, lang)}
                      </span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            )}

            {runes.length > 0 && (
              <>
                <CommandSeparator className="bg-white/10" />
                <CommandGroup heading={t("palette.runes")}>
                  {runes.map((rune) => (
                    <CommandItem
                      key={`rune-${rune.id}`}
                      value={`${rune.name} ${rune.path}`}
                      onSelect={() => go("/meta/runas")}
                      className="data-[selected=true]:bg-white/10 data-[selected=true]:text-white cursor-pointer"
                    >
                      <Sparkles className="text-purple-400" />
                      <span>{rune.name}</span>
                      <span className="ml-auto text-xs text-[#95A4D2]">{pathName(rune.path, lang)}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            )}

            {patches.length > 0 && (
              <>
                <CommandSeparator className="bg-white/10" />
                <CommandGroup heading={t("palette.patches")}>
                  {patches.map((patch) => (
                    <CommandItem
                      key={`patch-${patch.id}`}
                      value={`parche ${patch.version} ${patch.title}`}
                      onSelect={() => go(`/actualizaciones?version=${patch.version}`)}
                      className="data-[selected=true]:bg-white/10 data-[selected=true]:text-white cursor-pointer"
                    >
                      <Trophy className="text-yellow-400" />
                      <span>{t("common.patch")} {patch.version}</span>
                      <span className="ml-auto text-xs text-[#95A4D2]">{patch.date}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            )}

            {events.length > 0 && (
              <>
                <CommandSeparator className="bg-white/10" />
                <CommandGroup heading={t("palette.events")}>
                  {events.map((event) => (
                    <CommandItem
                      key={`event-${event.id}`}
                      value={`${event.title} ${event.type} ${event.date}`}
                      onSelect={() => go("/calendario")}
                      className="data-[selected=true]:bg-white/10 data-[selected=true]:text-white cursor-pointer"
                    >
                      <CalendarDays className="text-emerald-400" />
                      <span>{localizeText(event.title, lang)}</span>
                      <span className="ml-auto text-xs text-[#95A4D2]">{event.date}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            )}

            {members.length > 0 && (
              <>
                <CommandSeparator className="bg-white/10" />
                <CommandGroup heading={t("palette.members")}>
                  {members.map((member) => (
                    <CommandItem
                      key={`member-${member.id}`}
                      value={`${member.username} ${member.rango ?? ""} ${member.servidor ?? ""}`}
                      onSelect={() => go(`/perfil/${encodeURIComponent(member.username)}`)}
                      className="data-[selected=true]:bg-white/10 data-[selected=true]:text-white cursor-pointer"
                    >
                      <UserRound className="text-[#C7A6FF]" />
                      <span>{member.username}</span>
                      <span className="ml-auto text-xs text-[#95A4D2]">
                        {member.rango ?? "Sin clasificar"}
                      </span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            )}

            <CommandSeparator className="bg-white/10" />
            <CommandGroup heading={t("palette.pages")}>
              {PAGES.map((page) => (
                <CommandItem
                  key={page.href}
                  value={t(page.key)}
                  onSelect={() => go(page.href)}
                  className="data-[selected=true]:bg-white/10 data-[selected=true]:text-white cursor-pointer"
                >
                  <Search className="text-[#B9C6EE]" />
                  <span>{t(page.key)}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
