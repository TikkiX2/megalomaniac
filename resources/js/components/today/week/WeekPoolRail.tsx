import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from '@/lib/i18n';
import type { WeekBoardDay, WeekPoolTask } from '@/types/today';
import WeekDragCard, { WEEK_GRIP_CLASS } from './WeekDragCard';
import WeekMoveMenu, { type DayMoveOption } from './WeekMoveMenu';
import { captureWeekTaskFocus, restoreWeekTaskFocus } from './weekPoolFocus';
import type { WeekDragPayload, WeekMoveResult } from './weekSchedule';

interface Props {
    pool: WeekPoolTask[];
    overloaded: boolean;
    /** Días del tablero, para traducir `scheduled_dates` a etiquetas legibles. */
    days: WeekBoardDay[];
    /** Días del tablero para el menú "Mover a…". */
    dayOptions: DayMoveOption[];
    hasActiveFilters: boolean;
    /** Hay un movimiento en curso en el tablero. */
    moveDisabled: boolean;
    onClearFilters: () => void;
    onOpenPool: () => void;
    onRemoveTask: (taskId: number) => Promise<boolean>;
    /** Programa la tarea en una fecha (mismo endpoint que el arrastre). */
    onMove: (payload: WeekDragPayload, date: string) => Promise<WeekMoveResult>;
}

/** Objetivo blando del pool: 5-7 tareas activas por semana. */
export const WEEK_POOL_TARGET = 7;

/** Tarea del pool: se arrastra al día o se programa con el menú. */
function WeekPoolTaskRow({
    task,
    isScheduled,
    scheduledLabels,
    dayOptions,
    moveDisabled,
    removingTaskId,
    onRemove,
    onMove,
}: {
    task: WeekPoolTask;
    isScheduled: boolean;
    scheduledLabels: string[];
    dayOptions: DayMoveOption[];
    moveDisabled: boolean;
    removingTaskId: number | null;
    onRemove: (task: WeekPoolTask) => void;
    onMove: (payload: WeekDragPayload, date: string) => Promise<WeekMoveResult>;
}) {
    const { t } = useTranslation();
    const payload: WeekDragPayload = { kind: 'pool-task', task };
    const {
        attributes,
        listeners,
        setNodeRef,
        setActivatorNodeRef,
        transform,
        isDragging,
    } = useDraggable({
        id: `pool-task:${task.id}`,
        data: { week: payload },
        disabled: moveDisabled,
    });
    const isRemoving = removingTaskId === task.id;

    return (
        <li
            data-week-task={task.id}
            tabIndex={-1}
            aria-busy={isRemoving}
            className="flex items-start gap-1 rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
            <div
                ref={setNodeRef}
                data-week-item={`pool-${task.id}`}
                style={{ transform: CSS.Translate.toString(transform) }}
                className={`min-w-0 flex-1 ${isDragging ? 'opacity-0' : ''}`}
            >
                <WeekDragCard
                    title={task.title}
                    project={task.project}
                    badge={
                        isScheduled
                            ? t('today.card.badge.scheduled')
                            : undefined
                    }
                    note={isScheduled ? scheduledLabels.join(' · ') : null}
                    handle={
                        <button
                            ref={setActivatorNodeRef}
                            type="button"
                            {...attributes}
                            {...listeners}
                            aria-label={t('today.poolRail.dragAria', {
                                title: task.title,
                            })}
                            className={WEEK_GRIP_CLASS}
                        >
                            <GripVertical
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                            />
                        </button>
                    }
                    actions={
                        <>
                            <WeekMoveMenu
                                label={task.title}
                                options={dayOptions}
                                scheduledDates={task.scheduled_dates}
                                disabled={moveDisabled}
                                onMove={(date) => onMove(payload, date)}
                            />
                            <button
                                type="button"
                                onClick={() => onRemove(task)}
                                disabled={
                                    removingTaskId !== null || moveDisabled
                                }
                                aria-label={t('today.pool.removeAria', {
                                    title: task.title,
                                })}
                                className="h-11 shrink-0 rounded-md px-2 text-[10px] font-black text-muted-foreground transition hover:bg-background hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none 2xl:h-8"
                            >
                                {isRemoving
                                    ? t('today.common.removing')
                                    : t('today.common.removeFromPool')}
                            </button>
                        </>
                    }
                />
            </div>
        </li>
    );
}

export default function WeekPoolRail({
    pool,
    overloaded,
    days,
    dayOptions,
    hasActiveFilters,
    moveDisabled,
    onClearFilters,
    onOpenPool,
    onRemoveTask,
    onMove,
}: Props) {
    const { t } = useTranslation();
    const [removingTaskId, setRemovingTaskId] = useState<number | null>(null);
    const [poolError, setPoolError] = useState<string | null>(null);
    const [announcement, setAnnouncement] = useState('');
    const railRef = useRef<HTMLElement>(null);
    const labelByDate = new Map(days.map((day) => [day.date, day.label]));

    const removeTask = async (task: WeekPoolTask) => {
        setRemovingTaskId(task.id);
        setPoolError(null);
        setAnnouncement('');

        // La fila desaparece tras el reload: guardamos su vecina para no
        // devolver el foco al inicio del documento.
        const snapshot = captureWeekTaskFocus(railRef.current, task.id);
        const removed = await onRemoveTask(task.id);

        if (!removed) {
            setPoolError(t('today.poolDrawer.removeError'));
            setRemovingTaskId(null);

            return;
        }

        restoreWeekTaskFocus(snapshot, railRef.current, () =>
            document.getElementById('week-pool-title'),
        );
        setAnnouncement(
            t('today.poolDrawer.removedAnnouncement', {
                title: task.title,
                count: Math.max(0, pool.length - 1),
            }),
        );
        setRemovingTaskId(null);
    };

    return (
        <aside
            ref={railRef}
            aria-labelledby="week-pool-title"
            className="flex w-full shrink-0 flex-col gap-2.5 rounded-xl border border-border bg-card/40 p-3 2xl:w-80"
        >
            <header className="flex items-baseline justify-between gap-2">
                <h2
                    id="week-pool-title"
                    tabIndex={-1}
                    className="text-[10px] font-black tracking-widest text-muted-foreground uppercase focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                    {t('today.poolRail.title')}
                </h2>
                <p className="text-sm font-black text-foreground tabular-nums">
                    {pool.length}{' '}
                    <span className="text-muted-foreground">
                        / {WEEK_POOL_TARGET}
                    </span>
                    <span className="sr-only">
                        {' '}
                        {t('today.poolRail.ofTarget', {
                            target: WEEK_POOL_TARGET,
                        })}
                    </span>
                </p>
            </header>

            <button
                type="button"
                onClick={onOpenPool}
                className="hidden h-11 w-full rounded-lg border border-border bg-background text-xs font-black text-foreground transition hover:border-primary/60 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none 2xl:flex 2xl:items-center 2xl:justify-center"
            >
                {t('today.common.addTasks')}
            </button>

            {overloaded && (
                <div className="flex flex-col gap-2 rounded-lg border border-primary/40 bg-primary/5 px-2 py-2">
                    <p
                        role="status"
                        className="text-[11px] font-bold text-muted-foreground"
                    >
                        {t('today.poolRail.overloaded', {
                            count: pool.length,
                        })}
                    </p>
                    <button
                        type="button"
                        onClick={onOpenPool}
                        className="flex h-11 items-center justify-center rounded-md border border-border bg-background text-[11px] font-black text-foreground transition hover:border-primary/60 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none"
                    >
                        {t('today.poolRail.reviewPool')}
                    </button>
                </div>
            )}

            {!overloaded && pool.length < 5 && !hasActiveFilters && (
                <p className="text-[10px] font-bold text-muted-foreground">
                    {t('today.poolRail.targetHint')}
                </p>
            )}

            {poolError !== null && (
                <p
                    role="alert"
                    className="rounded-lg border border-destructive/40 bg-destructive/10 px-2 py-1.5 text-[11px] font-bold text-foreground"
                >
                    {poolError}
                </p>
            )}

            <p className="sr-only" role="status" aria-live="polite">
                {announcement}
            </p>

            {pool.length === 0 ? (
                <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border px-2 py-4 text-center">
                    <p className="text-[11px] text-muted-foreground">
                        {hasActiveFilters
                            ? t('today.filter.noMatches')
                            : t('today.poolRail.empty')}
                    </p>
                    <button
                        type="button"
                        onClick={hasActiveFilters ? onClearFilters : onOpenPool}
                        className="flex h-11 items-center rounded-md border border-border bg-background px-3 text-[11px] font-black text-foreground transition hover:border-primary/60 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none"
                    >
                        {hasActiveFilters
                            ? t('today.filter.clear')
                            : t('today.common.addTasks')}
                    </button>
                </div>
            ) : (
                <ul className="flex flex-col gap-1.5">
                    {pool.map((task) => {
                        const scheduledLabels = task.scheduled_dates
                            .map((date) => labelByDate.get(date))
                            .filter(
                                (label): label is string => label !== undefined,
                            );

                        return (
                            <WeekPoolTaskRow
                                key={task.id}
                                task={task}
                                isScheduled={scheduledLabels.length > 0}
                                scheduledLabels={scheduledLabels}
                                dayOptions={dayOptions}
                                moveDisabled={moveDisabled}
                                removingTaskId={removingTaskId}
                                onRemove={(target) => void removeTask(target)}
                                onMove={onMove}
                            />
                        );
                    })}
                </ul>
            )}
        </aside>
    );
}
