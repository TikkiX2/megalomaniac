import type { PlanItem } from '@/types/today';
import DayItemRow, { ANCHOR_LABELS, ANCHOR_ORDER } from './DayItemRow';

interface Props {
    items: PlanItem[];
    onDone: (item: PlanItem, closingNote?: string | null) => void;
    onSkip: (item: PlanItem) => void;
    onRestore: (item: PlanItem) => void;
    onEdit: (item: PlanItem) => void;
    onDelete: (item: PlanItem) => void;
    onMove: (item: PlanItem, direction: 'up' | 'down') => void;
    onAddObligation: () => void;
    emptyMessage?: string;
}

/**
 * Secuencia del día: los ítems sin cadena se agrupan por momento; los que
 * apuntan a otro ítem del día se anidan debajo de su disparador.
 */
export default function DaySequence({
    items,
    onDone,
    onSkip,
    onRestore,
    onEdit,
    onDelete,
    onMove,
    onAddObligation,
    emptyMessage = 'No hay nada planificado para hoy.',
}: Props) {
    if (items.length === 0) {
        return (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-border px-4 py-3">
                <p className="text-sm font-medium text-muted-foreground">{emptyMessage}</p>
                <button
                    type="button"
                    onClick={onAddObligation}
                    className="flex h-11 items-center rounded-lg border border-border bg-background px-4 text-xs font-black text-foreground transition hover:border-primary/60 hover:text-primary"
                >
                    + Obligación
                </button>
            </div>
        );
    }

    const existingIds = new Set(items.map((item) => item.id));
    const childrenByParent = new Map<number, PlanItem[]>();

    items.forEach((item) => {
        if (item.after_item_id === null || !existingIds.has(item.after_item_id)) {
            return;
        }

        const siblings = childrenByParent.get(item.after_item_id) ?? [];
        siblings.push(item);
        childrenByParent.set(item.after_item_id, siblings);
    });

    const roots = items.filter((item) => item.after_item_id === null || !existingIds.has(item.after_item_id));
    const knownAnchors = new Set(ANCHOR_ORDER);
    const extraAnchors = Array.from(new Set(roots.map((item) => item.anchor))).filter((anchor) => !knownAnchors.has(anchor));
    const anchors = [...ANCHOR_ORDER, ...extraAnchors];

    const renderNode = (item: PlanItem, depth: number) => {
        // El backend rechaza ciclos; el tope es una red por si llegara un payload corrupto.
        if (depth > 10) {
            return null;
        }

        return (
            <div key={item.id}>
                <DayItemRow
                    item={item}
                    depth={depth}
                    onDone={(note) => onDone(item, note)}
                    onSkip={() => onSkip(item)}
                    onRestore={() => onRestore(item)}
                    onEdit={() => onEdit(item)}
                    onDelete={() => onDelete(item)}
                    onMove={(direction) => onMove(item, direction)}
                />
                {childrenByParent.get(item.id)?.map((child) => renderNode(child, depth + 1))}
            </div>
        );
    };

    return (
        <div className="flex flex-col gap-4">
            {anchors.map((anchor) => {
                const groupItems = roots.filter((item) => item.anchor === anchor);

                if (groupItems.length === 0) {
                    return null;
                }

                return (
                    <section key={anchor} className="flex flex-col gap-1">
                        <h3 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                            {ANCHOR_LABELS[anchor] ?? anchor}
                        </h3>
                        <div className="flex flex-col divide-y divide-border">{groupItems.map((item) => renderNode(item, 0))}</div>
                    </section>
                );
            })}
        </div>
    );
}
