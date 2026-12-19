import {
    CircleDashed,
    Dumbbell,
    Moon,
    Plus,
    ShowerHead,
    Sunrise,
    UtensilsCrossed,
    type LucideIcon,
} from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import type { PlanItem } from '@/types/today';
import DayItemRow, { ANCHOR_LABEL_KEYS, ANCHOR_ORDER } from './DayItemRow';
import TimelineNow, { useNowMinutes } from './TimelineNow';

interface Props {
    items: PlanItem[];
    onDone: (item: PlanItem, closingNote?: string | null) => void;
    onSkip: (item: PlanItem) => void;
    onRestore: (item: PlanItem) => void;
    onEdit: (item: PlanItem) => void;
    onDelete: (item: PlanItem) => void;
    onMove: (item: PlanItem, direction: 'up' | 'down') => void;
    /** Alta con el momento del día ya elegido (incluido el estado vacío de cada tramo). */
    onAddAtAnchor: (anchor: string) => void;
    /** Marcador “Ahora” con la hora local: solo la fecha de hoy lo pide. */
    showNow?: boolean;
    emptyMessage?: string;
}

const ANCHOR_ICONS: Record<string, LucideIcon> = {
    wake_up: Sunrise,
    after_meal: UtensilsCrossed,
    after_gym: Dumbbell,
    after_shower: ShowerHead,
    before_sleep: Moon,
    no_anchor: CircleDashed,
};

const EMPTY_ADD_CLASS =
    'flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-border/80 bg-background/30 px-3 text-[11px] font-black text-muted-foreground transition hover:border-primary/50 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none';

const ADD_CLASS =
    'flex h-9 w-fit items-center gap-1 rounded-lg px-1.5 text-[11px] font-bold text-muted-foreground/80 transition hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none';

/** `HH:MM` o `HH:MM:SS` a minutos desde la medianoche; `null` si no es una hora. */
function startMinutes(startTime: string): number | null {
    const [hours, minutes] = startTime.split(':');
    const parsedHours = Number(hours);
    const parsedMinutes = Number(minutes);

    if (!Number.isInteger(parsedHours) || !Number.isInteger(parsedMinutes)) {
        return null;
    }

    return parsedHours * 60 + parsedMinutes;
}

/**
 * Secuencia del día: los seis momentos se muestran siempre, incluso vacíos
 * (cada tramo ofrece “+ Agregar” con su ancla ya elegida). Los ítems sin
 * cadena se agrupan por momento; los que apuntan a otro ítem del día se anidan
 * debajo de su disparador. Con `showNow` (solo la fecha de hoy) un marcador
 * “Ahora” corta el riel antes del próximo pendiente con hora, o al principio de
 * la secuencia.
 */
export default function DaySequence({
    items,
    onDone,
    onSkip,
    onRestore,
    onEdit,
    onDelete,
    onMove,
    onAddAtAnchor,
    showNow = false,
    emptyMessage,
}: Props) {
    const { t } = useTranslation();
    const nowMinutes = useNowMinutes(showNow);
    const resolvedEmptyMessage =
        emptyMessage ?? t('today.sequence.emptyDefault');

    const existingIds = new Set(items.map((item) => item.id));
    const childrenByParent = new Map<number, PlanItem[]>();

    items.forEach((item) => {
        if (
            item.after_item_id === null ||
            !existingIds.has(item.after_item_id)
        ) {
            return;
        }

        const siblings = childrenByParent.get(item.after_item_id) ?? [];
        siblings.push(item);
        childrenByParent.set(item.after_item_id, siblings);
    });

    const roots = items.filter(
        (item) =>
            item.after_item_id === null || !existingIds.has(item.after_item_id),
    );
    const knownAnchors = new Set(ANCHOR_ORDER);
    const extraAnchors = Array.from(
        new Set(roots.map((item) => item.anchor)),
    ).filter((anchor) => !knownAnchors.has(anchor));
    const sections = [...ANCHOR_ORDER, ...extraAnchors].map((anchor) => ({
        anchor,
        roots: roots.filter((item) => item.anchor === anchor),
    }));

    /** Árbol aplanado en el mismo orden en que se pinta (para “el próximo”). */
    const orderedItems: PlanItem[] = [];
    const collect = (item: PlanItem, depth = 0) => {
        // El backend rechaza ciclos; el tope es una red por si llegara un payload corrupto.
        if (depth > 10) {
            return;
        }

        orderedItems.push(item);
        (childrenByParent.get(item.id) ?? []).forEach((child) =>
            collect(child, depth + 1),
        );
    };

    sections.forEach((section) =>
        section.roots.forEach((root) => collect(root)),
    );

    const firstPendingId =
        orderedItems.find((item) => item.state === 'pending')?.id ?? null;

    // El marcador va antes del pendiente raíz con la hora futura más temprana:
    // los tramos y las posiciones no están ordenados por hora, así que el
    // primero de la lista no tiene por qué ser el próximo del día.
    const markerBeforeId = (() => {
        if (!showNow) {
            return null;
        }

        const future = sections
            .flatMap((section) => section.roots)
            .flatMap((root) => {
                if (root.state !== 'pending' || root.start_time === null) {
                    return [];
                }

                const start = startMinutes(root.start_time);

                return start !== null && start > nowMinutes
                    ? [{ id: root.id, start }]
                    : [];
            })
            .sort((a, b) => a.start - b.start);

        return future[0]?.id ?? null;
    })();

    const countSubtree = (item: PlanItem, depth = 0): number => {
        if (depth > 10) {
            return 0;
        }

        return (
            1 +
            (childrenByParent.get(item.id) ?? []).reduce(
                (sum, child) => sum + countSubtree(child, depth + 1),
                0,
            )
        );
    };

    const renderNode = (item: PlanItem, depth: number) => {
        if (depth > 10) {
            return null;
        }

        const children = childrenByParent.get(item.id) ?? [];

        return (
            <div key={item.id} className="flex flex-col gap-2">
                {item.id === markerBeforeId && (
                    <TimelineNow minutes={nowMinutes} />
                )}
                <DayItemRow
                    item={item}
                    isNext={item.id === firstPendingId}
                    onDone={(note) => onDone(item, note)}
                    onSkip={() => onSkip(item)}
                    onRestore={() => onRestore(item)}
                    onEdit={() => onEdit(item)}
                    onDelete={() => onDelete(item)}
                    onMove={(direction) => onMove(item, direction)}
                />
                {children.length > 0 && (
                    <div className="ml-2 flex flex-col gap-2 border-l border-dashed border-border/60 pl-2.5">
                        {children.map((child) => renderNode(child, depth + 1))}
                    </div>
                )}
            </div>
        );
    };

    return (
        <div className="flex flex-col gap-3">
            {items.length === 0 && (
                <p className="rounded-lg border border-dashed border-border bg-background/40 px-3 py-2 text-xs font-bold text-muted-foreground">
                    {resolvedEmptyMessage} {t('today.sequence.emptySuffix')}
                </p>
            )}

            <div className="flex flex-col gap-4">
                {sections.map(({ anchor, roots: groupRoots }, index) => {
                    const Icon = ANCHOR_ICONS[anchor] ?? CircleDashed;
                    const labelKey = ANCHOR_LABEL_KEYS[anchor];
                    const label = labelKey ? t(labelKey) : anchor;
                    const count = groupRoots.reduce(
                        (sum, root) => sum + countSubtree(root),
                        0,
                    );
                    // Sin pendientes futuros, el marcador abre la secuencia.
                    const nowAtStart =
                        showNow && markerBeforeId === null && index === 0;

                    return (
                        <section
                            key={anchor}
                            data-anchor={anchor}
                            className="flex flex-col gap-2"
                        >
                            <header className="flex items-center gap-2">
                                <span
                                    aria-hidden="true"
                                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors motion-reduce:transition-none"
                                >
                                    <Icon className="h-3 w-3" />
                                </span>
                                <h3 className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {label}
                                </h3>
                                {count > 0 && (
                                    <>
                                        <span
                                            aria-hidden="true"
                                            className="text-[10px] font-bold text-muted-foreground/70 tabular-nums"
                                        >
                                            {count}
                                        </span>
                                        <span className="sr-only">
                                            {count === 1
                                                ? t(
                                                      'today.sequence.itemCountOne',
                                                  )
                                                : t(
                                                      'today.sequence.itemCountMany',
                                                      { count },
                                                  )}
                                        </span>
                                    </>
                                )}
                            </header>

                            <div className="ml-3 flex flex-col gap-2 border-l border-border pb-1 pl-4">
                                {nowAtStart && (
                                    <TimelineNow minutes={nowMinutes} />
                                )}

                                {groupRoots.length === 0 ? (
                                    <button
                                        type="button"
                                        onClick={() => onAddAtAnchor(anchor)}
                                        aria-label={t(
                                            'today.sequence.addAtAnchor',
                                            {
                                                anchor: label,
                                            },
                                        )}
                                        className={EMPTY_ADD_CLASS}
                                    >
                                        <Plus
                                            className="h-3.5 w-3.5"
                                            aria-hidden="true"
                                        />
                                        {t('today.common.add')}
                                    </button>
                                ) : (
                                    <>
                                        {groupRoots.map((root) =>
                                            renderNode(root, 0),
                                        )}
                                        <button
                                            type="button"
                                            onClick={() =>
                                                onAddAtAnchor(anchor)
                                            }
                                            aria-label={t(
                                                'today.sequence.addAtAnchor',
                                                { anchor: label },
                                            )}
                                            className={ADD_CLASS}
                                        >
                                            <Plus
                                                className="h-3 w-3"
                                                aria-hidden="true"
                                            />
                                            {t('today.common.add')}
                                        </button>
                                    </>
                                )}
                            </div>
                        </section>
                    );
                })}
            </div>
        </div>
    );
}
