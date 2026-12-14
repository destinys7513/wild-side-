import type { ReactNode } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable";
import { ChevronDown, ChevronUp, Eye, EyeOff, GripVertical } from "lucide-react";
import { profileModuleLabel, type ProfileModuleId } from "@/lib/profileLayout";
import { useI18n } from "@/lib/i18n";

type ProfileModuleGridProps = {
  layout: readonly ProfileModuleId[];
  modules: Record<ProfileModuleId, ReactNode>;
  /** Modo ordenar: muestra asas de arrastre, flechas y resalta cada sección. */
  arranging: boolean;
  onMove: (id: ProfileModuleId, direction: -1 | 1) => void;
  onReorder: (from: number, to: number) => void;
  /** Secciones ocultas, para poder devolverlas al perfil. */
  hidden: readonly ProfileModuleId[];
  onHide: (id: ProfileModuleId) => void;
  onShow: (id: ProfileModuleId) => void;
};

function SortableModule({
  id,
  index,
  last,
  arranging,
  onMove,
  onHide,
  canHide,
  children,
}: {
  id: ProfileModuleId;
  index: number;
  last: boolean;
  arranging: boolean;
  onMove: (id: ProfileModuleId, direction: -1 | 1) => void;
  onHide: (id: ProfileModuleId) => void;
  /** Falso cuando es la última sección visible. */
  canHide: boolean;
  children: ReactNode;
}) {
  const { t, lang } = useI18n();
  const label = profileModuleLabel(id, lang);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled: !arranging,
  });

  const style =
    arranging && transform
      ? {
          transform: `translate3d(${Math.round(transform.x)}px, ${Math.round(transform.y)}px, 0) scaleX(${transform.scaleX}) scaleY(${transform.scaleY})`,
          transition,
          zIndex: isDragging ? 20 : undefined,
        }
      : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`min-w-0 rounded-xl transition-shadow ${index === 0 ? "lg:col-span-2" : ""} ${
        isDragging
          ? "relative z-30 ring-1 ring-primary/60 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.95)]"
          : arranging
            ? "relative ring-1 ring-primary/20"
            : "relative"
      }`}
    >
      {arranging && (
        <div className="absolute -top-2.5 right-3 z-10 flex items-center gap-0.5 rounded-full border border-white/10 bg-[#0B142E]/95 px-1 py-0.5 shadow-[0_8px_20px_-10px_rgba(0,0,0,0.95)] backdrop-blur">
          <div
            {...attributes}
            {...listeners}
            aria-label={`Arrastrar ${label}`}
            title={`Arrastra para mover «${label}»`}
            className="flex h-6 cursor-grab touch-none select-none items-center gap-1 rounded-full pl-1.5 pr-1 text-[11px] font-semibold text-[#C7A6FF] transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 active:cursor-grabbing"
          >
            <GripVertical className="h-3 w-3 flex-none" />
            {index + 1}
          </div>
          <span aria-hidden className="h-3 w-px bg-white/10" />
          <button
            type="button"
            onClick={() => onHide(id)}
            disabled={!canHide}
            aria-label={`Ocultar ${label}`}
            title={canHide ? t("profile.hideSection") : t("profile.keepOne")}
            className="flex h-6 w-6 items-center justify-center rounded-full text-[#9FAEDC] transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 disabled:cursor-not-allowed disabled:opacity-25"
          >
            <EyeOff className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onMove(id, -1)}
            disabled={index === 0}
            aria-label={`Subir ${label}`}
            title={t("profile.up")}
            className="flex h-6 w-6 items-center justify-center rounded-full text-[#9FAEDC] transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 disabled:cursor-not-allowed disabled:opacity-25"
          >
            <ChevronUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onMove(id, 1)}
            disabled={last}
            aria-label={`Bajar ${label}`}
            title={t("profile.down")}
            className="flex h-6 w-6 items-center justify-center rounded-full text-[#9FAEDC] transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 disabled:cursor-not-allowed disabled:opacity-25"
          >
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      <div className={isDragging ? "opacity-90" : undefined}>{children}</div>
    </div>
  );
}

/**
 * Rejilla de módulos del perfil. En modo normal solo pinta las secciones en el
 * orden guardado; al ordenar, cada una se puede arrastrar o mover con flechas
 * (las flechas también sirven con teclado).
 */
export default function ProfileModuleGrid({
  layout,
  modules,
  arranging,
  onMove,
  onReorder,
  hidden,
  onHide,
  onShow,
}: ProfileModuleGridProps) {
  const { t, lang } = useI18n();
  const sensors = useSensors(
    // Un pequeño umbral evita que un clic normal mueva la sección.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = layout.indexOf(active.id as ProfileModuleId);
    const to = layout.indexOf(over.id as ProfileModuleId);
    if (from < 0 || to < 0) return;
    onReorder(from, to);
  }

  return (
    <>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={[...layout]} strategy={rectSortingStrategy}>
          <div className="fade-up d1 grid grid-cols-1 gap-6 lg:grid-cols-2">
            {layout.map((id, index) => (
              <SortableModule
                key={id}
                id={id}
                index={index}
                last={index === layout.length - 1}
                arranging={arranging}
                onMove={onMove}
                onHide={onHide}
                canHide={layout.length > 1}
              >
                {modules[id]}
              </SortableModule>
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {arranging && hidden.length > 0 && (
        <div
          className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-white/10 px-3 py-2"
          data-testid="hidden-profile-modules"
        >
          <span className="text-[11px] text-[#8593BF]">{t("profile.hiddenSections")}</span>
          {hidden.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => onShow(id)}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-[#B9C6EE] transition-colors hover:border-primary/40 hover:text-white"
            >
              <Eye className="h-3 w-3" />
              {profileModuleLabel(id, lang)}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
