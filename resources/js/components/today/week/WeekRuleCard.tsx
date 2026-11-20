import { Pause, Pencil, Play, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { PlanRule } from '@/types/today';
import { WEEK_KIND_LABELS } from './WeekDragCard';

interface Props {
    rule: PlanRule;
    /** Disparador ya resuelto: el ancla legible o "después de …". */
    trigger: string;
    /** Escritura en curso para esta regla: bloquea nuevos envíos. */
    busy: boolean;
    onEdit: () => void;
    onToggle: () => void;
    onDelete: () => void;
}

const ACTION_CLASS =
    'flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition hover:bg-background hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40';

/**
 * Regla de la plantilla semanal dentro de su columna. Presentacional: el
 * contenedor resuelve el disparador y ejecuta las acciones (los mismos
 * endpoints de siempre). Una regla pausada sigue visible, tachada, porque
 * reactivarla es la acción más probable.
 */
export default function WeekRuleCard({
    rule,
    trigger,
    busy,
    onEdit,
    onToggle,
    onDelete,
}: Props) {
    const time = rule.start_time === null ? null : rule.start_time.slice(0, 5);
    const meta = [
        trigger,
        time,
        rule.duration_min === null ? null : `${rule.duration_min} min`,
    ]
        .filter((part): part is string => part !== null && part !== '')
        .join(' · ');

    return (
        <article
            data-week-rule={rule.id}
            aria-busy={busy}
            className={`flex flex-col gap-1 rounded-lg border px-2 py-1.5 ${
                rule.active
                    ? 'border-border bg-card'
                    : 'border-dashed border-border/70 bg-background/40'
            }`}
        >
            <div className="flex items-start justify-between gap-1">
                <p
                    className={`min-w-0 flex-1 text-xs leading-snug font-bold ${
                        rule.active
                            ? 'text-foreground'
                            : 'text-muted-foreground line-through'
                    }`}
                >
                    {rule.title}
                </p>
                <Badge
                    variant="secondary"
                    className="shrink-0 px-1.5 text-[9px] font-bold"
                >
                    {WEEK_KIND_LABELS[rule.kind]}
                </Badge>
            </div>

            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                <span className="text-[10px] text-muted-foreground tabular-nums">
                    {meta}
                </span>
                {!rule.active && (
                    <span className="text-[9px] font-black tracking-wider text-muted-foreground uppercase">
                        Pausada
                    </span>
                )}
            </div>

            <div className="flex items-center gap-0.5">
                <button
                    type="button"
                    onClick={onEdit}
                    disabled={busy}
                    aria-label={`Editar ${rule.title}`}
                    title="Editar"
                    className={ACTION_CLASS}
                >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                    type="button"
                    onClick={onToggle}
                    disabled={busy}
                    aria-label={`${rule.active ? 'Desactivar' : 'Activar'} ${rule.title}`}
                    title={rule.active ? 'Desactivar' : 'Activar'}
                    className={ACTION_CLASS}
                >
                    {rule.active ? (
                        <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                </button>
                <button
                    type="button"
                    onClick={onDelete}
                    disabled={busy}
                    aria-label={`Eliminar ${rule.title}`}
                    title="Eliminar"
                    className={ACTION_CLASS}
                >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
            </div>
        </article>
    );
}
