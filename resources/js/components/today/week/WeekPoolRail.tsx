import { Button } from '@/components/ui/button';
import type { WeekBoardDay, WeekPoolTask } from '@/types/today';
import WeekDragCard from './WeekDragCard';

interface Props {
    pool: WeekPoolTask[];
    overloaded: boolean;
    /** Días del tablero, para traducir `scheduled_dates` a etiquetas legibles. */
    days: WeekBoardDay[];
    hasActiveFilters: boolean;
    onClearFilters: () => void;
    onOpenPool: () => void;
    onRemoveTask: (taskId: number) => void;
}

const POOL_TARGET = 7;

export default function WeekPoolRail({
    pool,
    overloaded,
    days,
    hasActiveFilters,
    onClearFilters,
    onOpenPool,
    onRemoveTask,
}: Props) {
    const labelByDate = new Map(days.map((day) => [day.date, day.label]));

    return (
        <aside
            aria-labelledby="week-pool-title"
            className="flex w-full shrink-0 flex-col gap-2.5 rounded-xl border border-border bg-card/40 p-3 xl:w-80"
        >
            <header className="flex items-baseline justify-between gap-2">
                <h2
                    id="week-pool-title"
                    className="text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                >
                    Pool semanal
                </h2>
                <p className="text-sm font-black text-foreground tabular-nums">
                    {pool.length}{' '}
                    <span className="text-muted-foreground">
                        / {POOL_TARGET}
                    </span>
                    <span className="sr-only">
                        {' '}
                        de {POOL_TARGET} tareas en el pool
                    </span>
                </p>
            </header>

            <button
                type="button"
                onClick={onOpenPool}
                className="h-10 w-full rounded-lg border border-border bg-background text-xs font-black text-foreground transition hover:border-primary/60 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
                Añadir tareas
            </button>

            {overloaded && (
                <p
                    role="status"
                    className="rounded-lg border border-primary/40 bg-primary/5 px-2 py-1.5 text-[11px] font-bold text-muted-foreground"
                >
                    El pool funciona con 5-7. ¿Sacamos alguna?
                </p>
            )}

            {!overloaded && pool.length < 5 && !hasActiveFilters && (
                <p className="text-[10px] font-bold text-muted-foreground">
                    El pool funciona con 5–7.
                </p>
            )}

            {pool.length === 0 ? (
                <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border px-2 py-4 text-center">
                    <p className="text-[11px] text-muted-foreground">
                        {hasActiveFilters
                            ? 'No hay tareas que coincidan con los filtros.'
                            : 'No hay tareas en el pool.'}
                    </p>
                    {hasActiveFilters && (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={onClearFilters}
                            className="border-border"
                        >
                            Limpiar filtros
                        </Button>
                    )}
                </div>
            ) : (
                <ul className="flex flex-col gap-1.5">
                    {pool.map((task) => {
                        const scheduledLabels = task.scheduled_dates
                            .map((date) => labelByDate.get(date))
                            .filter(
                                (label): label is string => label !== undefined,
                            );
                        const isScheduled = scheduledLabels.length > 0;

                        return (
                            <li
                                key={task.id}
                                className="flex items-start gap-1"
                            >
                                <div className="min-w-0 flex-1">
                                    <WeekDragCard
                                        title={task.title}
                                        project={task.project}
                                        badge={
                                            isScheduled
                                                ? 'Programada'
                                                : undefined
                                        }
                                        note={
                                            isScheduled
                                                ? scheduledLabels.join(' · ')
                                                : null
                                        }
                                    />
                                </div>
                                <button
                                    type="button"
                                    onClick={() => onRemoveTask(task.id)}
                                    aria-label={`Sacar ${task.title} del pool`}
                                    className="h-7 shrink-0 rounded-md px-1.5 text-[10px] font-black text-muted-foreground transition hover:bg-background hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                >
                                    Sacar
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
        </aside>
    );
}
