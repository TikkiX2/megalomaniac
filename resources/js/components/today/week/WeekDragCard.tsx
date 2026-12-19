import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import type { PlanItemKind, PlanItemState, ProjectBrief } from '@/types/today';

export const WEEK_KIND_LABEL_KEYS: Record<PlanItemKind, TranslationKey> = {
    obligation: 'today.kind.obligation',
    task: 'today.kind.task',
    media: 'today.kind.media',
};

interface Props {
    title: string;
    kind?: PlanItemKind;
    state?: PlanItemState;
    project?: ProjectBrief | null;
    startTime?: string | null;
    durationMin?: number | null;
    /** Etiqueta corta: "Plantilla" en filas fantasma, "Programada" en el pool. */
    badge?: string;
    /** Línea secundaria extra (por ejemplo, los días en que ya está programada). */
    note?: string | null;
    /** Fila fantasma de la plantilla: borde punteado y fondo más bajo. */
    preview?: boolean;
    /** Control de arrastre; el contenedor decide si la tarjeta se mueve. */
    handle?: ReactNode;
    /** Acciones al pie: mover a otro día, sacar del pool… */
    actions?: ReactNode;
}

/**
 * Clase compartida del asa de arrastre: botón propio (nunca dentro de otro
 * botón) para que el teclado tenga un único punto de activación.
 */
export const WEEK_GRIP_CLASS =
    'mt-0.5 flex h-9 w-7 shrink-0 cursor-grab touch-none items-center justify-center rounded text-muted-foreground/70 transition hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:cursor-grabbing motion-reduce:transition-none 2xl:h-6 2xl:w-5';

/**
 * Tarjeta base del tablero semanal. Es presentacional a propósito: el
 * contenedor decide si se arrastra, se abre o solo se lee.
 */
export default function WeekDragCard({
    title,
    kind,
    state,
    project,
    startTime,
    durationMin,
    badge,
    note,
    preview = false,
    handle,
    actions,
}: Props) {
    const { t } = useTranslation();
    const isDone = state === 'done';
    const isReleased = state === 'released';
    const time = startTime ? startTime.slice(0, 5) : null;
    const meta = [
        time,
        durationMin !== null && durationMin !== undefined
            ? t('today.common.durationMin', { count: durationMin })
            : null,
    ]
        .filter((part): part is string => part !== null && part !== '')
        .join(' · ');

    return (
        <article
            className={`flex flex-col gap-1 rounded-lg border px-2 py-1.5 ${
                preview
                    ? 'border-dashed border-border/80 bg-background/40'
                    : 'border-border bg-card'
            } ${isReleased ? 'opacity-70' : ''}`}
        >
            <div className="flex flex-wrap items-start justify-between gap-1.5">
                <div className="flex min-w-0 flex-1 items-start gap-1">
                    {handle}
                    <p
                        className={`min-w-0 flex-1 text-xs leading-snug font-bold break-words ${
                            isDone || isReleased
                                ? 'text-muted-foreground'
                                : 'text-foreground'
                        } ${isDone ? 'line-through' : ''}`}
                    >
                        {isDone && (
                            <span
                                aria-hidden="true"
                                className="mr-1 text-primary"
                            >
                                ✓
                            </span>
                        )}
                        {title}
                        {isDone && (
                            <span className="sr-only">
                                {' '}
                                ({t('today.card.doneSr')})
                            </span>
                        )}
                    </p>
                </div>
                {badge && (
                    <Badge
                        variant="outline"
                        className="shrink-0 border-primary/40 px-1.5 text-[9px] font-black tracking-wider text-primary uppercase"
                    >
                        {badge}
                    </Badge>
                )}
            </div>

            {(kind || isReleased || meta) && (
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                    {kind && (
                        <Badge
                            variant="secondary"
                            className="px-1.5 text-[9px] font-bold"
                        >
                            {t(WEEK_KIND_LABEL_KEYS[kind])}
                        </Badge>
                    )}
                    {isReleased && (
                        <span className="text-[9px] font-bold text-muted-foreground uppercase">
                            {t('today.card.released')}
                        </span>
                    )}
                    {meta && (
                        <span className="text-[10px] text-muted-foreground tabular-nums">
                            {meta}
                        </span>
                    )}
                </div>
            )}

            {project && (
                <span className="flex min-w-0 items-center gap-1 text-[10px] font-bold text-muted-foreground">
                    <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground"
                        style={
                            project.color
                                ? { backgroundColor: project.color }
                                : undefined
                        }
                    />
                    <span className="truncate">{project.name}</span>
                </span>
            )}

            {note && (
                <p className="text-[10px] font-bold text-muted-foreground">
                    {note}
                </p>
            )}

            {actions && (
                <div className="flex flex-wrap items-center gap-1">
                    {actions}
                </div>
            )}
        </article>
    );
}
