import {
    DndContext,
    DragOverlay,
    KeyboardSensor,
    PointerSensor,
    pointerWithin,
    rectIntersection,
    useSensor,
    useSensors,
    type Announcements,
    type CollisionDetection,
    type DragEndEvent,
    type DragStartEvent,
    type ScreenReaderInstructions,
} from '@dnd-kit/core';
import { X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import type { TranslationKey, TranslationReplacements } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import type { WeekBoardDay, WeekPoolTask } from '@/types/today';
import WeekDayColumn from './WeekDayColumn';
import WeekDragCard from './WeekDragCard';
import WeekPoolRail, { WEEK_POOL_TARGET } from './WeekPoolRail';
import {
    dayDateFromDropId,
    moveDayItemToDate,
    movePoolTaskToDate,
    type WeekDragPayload,
    type WeekMoveResult,
} from './weekSchedule';

interface Props {
    days: WeekBoardDay[];
    pool: WeekPoolTask[];
    overloaded: boolean;
    hasActiveFilters: boolean;
    /** Abre el día completo (drawer) desde su columna o cualquiera de sus ítems. */
    onOpenDay: (date: string) => void;
    onClearFilters: () => void;
    onOpenPool: () => void;
    onRemoveTask: (taskId: number) => Promise<boolean>;
}

/**
 * A dónde va el foco cuando el movimiento termina. Es explícito por origen:
 * un ítem de día que cambia de fecha desaparece del DOM y el foco vuelve a la
 * columna destino; una tarea del pool sigue en el rail y conserva su botón.
 */
type MoveFocusTarget = 'day' | 'origin';

type Translate = (
    key: TranslationKey,
    replacements?: TranslationReplacements,
) => string;

/**
 * Con puntero manda el cursor (las columnas son angostas); con teclado no hay
 * coordenadas y se cae a la intersección de rectángulos.
 */
const weekCollisionDetection: CollisionDetection = (args) => {
    const pointerCollisions = pointerWithin(args);

    return pointerCollisions.length > 0
        ? pointerCollisions
        : rectIntersection(args);
};

/** Mensaje del ítem arrastrado, con su origen si es de un día. */
function describePayload(
    payload: WeekDragPayload | undefined,
    labelByDate: Map<string, string>,
    t: Translate,
): string {
    if (payload === undefined) {
        return t('today.weekBoard.theItem');
    }

    if (payload.kind === 'pool-task') {
        return t('today.weekBoard.draggedPoolTask', {
            title: payload.task.title,
        });
    }

    return t('today.weekBoard.draggedDayItem', {
        title: payload.item.title,
        day: labelByDate.get(payload.date) ?? payload.date,
    });
}

/** Aviso del tablero: error de escritura o resultado informativo. */
function BoardBanner({
    tone,
    message,
    action,
    onDismiss,
    onInteractionStart,
    onInteractionEnd,
}: {
    tone: 'error' | 'info';
    message: string;
    /** Siguiente paso del aviso (reintentar, abrir el día). */
    action?: ReactNode;
    onDismiss: () => void;
    /** El auto-cierre se pausa mientras el foco o el puntero están adentro. */
    onInteractionStart: () => void;
    onInteractionEnd: () => void;
}) {
    const { t } = useTranslation();
    const palette =
        tone === 'error'
            ? 'border-destructive/40 bg-destructive/10'
            : 'border-primary/40 bg-primary/5';

    return (
        <div
            className={`flex items-start gap-2 rounded-lg border px-3 py-2 ${palette}`}
            onFocus={onInteractionStart}
            onBlur={onInteractionEnd}
            onMouseEnter={onInteractionStart}
            onMouseLeave={onInteractionEnd}
        >
            {/* El rol vive en el texto: un `alert` que envuelva botones hace
                que el lector de pantalla anuncie el aviso entero cada vez. */}
            <p
                role={tone === 'error' ? 'alert' : 'status'}
                className="min-w-0 flex-1 text-[11px] font-bold text-foreground"
            >
                {message}
            </p>
            {action}
            <button
                type="button"
                onClick={onDismiss}
                aria-label={t('today.common.dismissNotice')}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded text-muted-foreground transition hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none"
            >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
        </div>
    );
}

/** Acción inline de un aviso: mismo alto táctil que el resto de los primarios. */
const BANNER_ACTION_CLASS =
    'flex h-11 shrink-0 items-center rounded-md border border-border bg-background px-2.5 text-[10px] font-black text-foreground transition hover:border-primary/60 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none';

/**
 * Resumen del pool para móvil: el rail completo vive debajo del tablero, así
 * que el disparador del drawer tiene que quedar a la vista sin recorrer los
 * siete días.
 */
function PoolSummaryBar({
    count,
    overloaded,
    onOpenPool,
}: {
    count: number;
    overloaded: boolean;
    onOpenPool: () => void;
}) {
    const { t } = useTranslation();

    return (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card/40 px-3 py-2 2xl:hidden">
            <p className="min-w-0 text-[11px] font-bold text-muted-foreground">
                <span className="font-black text-foreground tabular-nums">
                    {count}
                </span>{' '}
                / {WEEK_POOL_TARGET} {t('today.weekBoard.inPool')}
                {overloaded && (
                    <span className="text-primary">
                        {' '}
                        {t('today.weekBoard.overloadedSuffix')}
                    </span>
                )}
            </p>
            <button
                type="button"
                onClick={onOpenPool}
                className="flex h-11 shrink-0 items-center rounded-lg border border-border bg-background px-3 text-xs font-black text-foreground transition hover:border-primary/60 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none"
            >
                {t('today.common.addTasks')}
            </button>
        </div>
    );
}

/** Los avisos no se quedan pegados: se descartan solos a los 8 segundos. */
const FEEDBACK_TIMEOUT_MS = 8000;

/**
 * Tablero semanal con arrastre. El `DndContext` vive aquí y solo los días son
 * destinos: una tarea del pool se programa (`POST /today/items`) y un ítem de
 * día se reubica (`PATCH /today/items/{item}/schedule`). El menú "Mover a…" de
 * cada tarjeta usa los mismos endpoints para teclado y móvil.
 */
export default function WeekBoard({
    days,
    pool,
    overloaded,
    hasActiveFilters,
    onOpenDay,
    onClearFilters,
    onOpenPool,
    onRemoveTask,
}: Props) {
    const { t } = useTranslation();
    const [activeDrag, setActiveDrag] = useState<WeekDragPayload | null>(null);
    const [isMoving, setIsMoving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    // El aviso informativo puede traer la fecha implicada: así ofrece "Ver el día".
    const [notice, setNotice] = useState<{
        message: string;
        date: string | null;
    } | null>(null);
    // Un arrastre que falló se puede reintentar sin volver a levantar la tarjeta.
    const [failedMove, setFailedMove] = useState<{
        payload: WeekDragPayload;
        date: string;
    } | null>(null);
    /**
     * Con el foco (o el puntero) dentro del aviso no se auto-cierra: cerrar un
     * mensaje mientras el usuario está sobre "Reintentar" le quita el botón y
     * el foco.
     */
    const [feedbackHeld, setFeedbackHeld] = useState(false);

    /** Cierra el aviso y suelta la pausa: el siguiente vuelve a contar 8 s. */
    const clearFeedback = () => {
        setNotice(null);
        setError(null);
        setFailedMove(null);
        setFeedbackHeld(false);
    };

    const dayOptions = days.map((day) => ({
        date: day.date,
        label: day.label,
    }));
    const labelByDate = new Map(days.map((day) => [day.date, day.label]));
    const moveDisabled = isMoving;
    const isWeekEmpty = days.every(
        (day) => day.items.length === 0 && day.preview.length === 0,
    );
    const todayDate = days.find((day) => day.is_today)?.date ?? null;

    useEffect(() => {
        if (feedbackHeld || (notice === null && error === null)) {
            return;
        }

        const timer = setTimeout(() => {
            setNotice(null);
            setError(null);
            setFailedMove(null);
        }, FEEDBACK_TIMEOUT_MS);

        return () => clearTimeout(timer);
    }, [notice, error, failedMove, feedbackHeld]);

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
        useSensor(KeyboardSensor),
    );

    const screenReaderInstructions: ScreenReaderInstructions = {
        draggable: t('today.weekBoard.srInstructions'),
    };
    const genericMoveError = t('today.weekBoard.genericMoveError');

    /** Devuelve el foco a la columna destino tras el reload. */
    const focusDay = (date: string) => {
        requestAnimationFrame(() => {
            document
                .querySelector<HTMLElement>(`[data-week-drop="${date}"]`)
                ?.focus();
        });
    };

    const runMove = async (
        payload: WeekDragPayload,
        date: string,
        focusTarget: MoveFocusTarget,
    ): Promise<WeekMoveResult> => {
        const label = labelByDate.get(date) ?? date;
        const title =
            payload.kind === 'pool-task'
                ? payload.task.title
                : payload.item.title;

        // Nodo que tenía el foco: si el movimiento lo desmonta, el foco no
        // puede quedarse ahí y el tablero lo reubica.
        const activator =
            document.activeElement instanceof HTMLElement
                ? document.activeElement
                : null;

        // Un ítem de día ya está en su sitio: repetir el PATCH con el ancla por
        // defecto cortaría la cadena sin que el usuario lo pidiera.
        if (payload.kind === 'day-item' && payload.date === date) {
            setError(null);
            setFailedMove(null);
            setNotice({
                message: t('today.weekBoard.alreadyOnDay', {
                    title,
                    day: label,
                }),
                date,
            });

            return { ok: true };
        }

        if (
            payload.kind === 'pool-task' &&
            payload.task.scheduled_dates.includes(date)
        ) {
            setError(null);
            setFailedMove(null);
            setNotice({
                message: t('today.weekBoard.alreadyScheduled', { title }),
                date,
            });

            return { ok: true };
        }

        setIsMoving(true);
        clearFeedback();

        const result =
            payload.kind === 'pool-task'
                ? await movePoolTaskToDate(payload.task, date, genericMoveError)
                : await moveDayItemToDate(payload.item, date, genericMoveError);

        setIsMoving(false);

        if (!result.ok) {
            return result;
        }

        setNotice({
            message: t('today.weekBoard.movedTo', { title, day: label }),
            date,
        });

        // Solo un ítem de día se va del DOM. Si el asa o el botón que disparó
        // la acción sigue en pie, el foco se queda donde estaba.
        if (
            focusTarget === 'day' &&
            (activator === null || activator.isConnected === false)
        ) {
            focusDay(date);
        }

        return result;
    };

    /** Origen día: el ítem puede desaparecer de su columna. */
    const moveDayItem = (payload: WeekDragPayload, date: string) =>
        runMove(payload, date, 'day');

    /** Origen pool: la tarjeta sigue en el rail, el foco no se mueve al día. */
    const movePoolTask = (payload: WeekDragPayload, date: string) =>
        runMove(payload, date, 'origin');

    const handleDragStart = (event: DragStartEvent) => {
        const payload = event.active.data.current?.week as
            WeekDragPayload | undefined;

        setActiveDrag(payload ?? null);
    };

    const handleDragCancel = () => {
        setActiveDrag(null);
    };

    /**
     * Arrastre soltado en un día. Un fallo de red o del server (5xx) deja el
     * aviso con "Reintentar": el payload ya no está en el DOM, así que el
     * reintento se guarda en estado. Un 4xx es una decisión —una ocurrencia de
     * regla no cambia de día— y solo muestra el motivo, sin botón muerto.
     * `isRetry` mueve el foco al día destino al salir bien: el botón que lo
     * disparó desaparece con el aviso.
     */
    const attemptDragMove = (
        payload: WeekDragPayload,
        date: string,
        isRetry = false,
    ) => {
        const move = payload.kind === 'pool-task' ? movePoolTask : moveDayItem;

        void move(payload, date).then((result) => {
            if (result.ok) {
                setFailedMove(null);

                if (isRetry) {
                    focusDay(date);
                }

                return;
            }

            setError(result.message);
            setFailedMove(result.retryable ? { payload, date } : null);

            if (isRetry) {
                // El botón sigue montado, pero si el re-render lo reemplazó el
                // foco se habría perdido: lo devolvemos al reintento.
                requestAnimationFrame(() => {
                    document
                        .querySelector<HTMLElement>('[data-week-retry]')
                        ?.focus();
                });
            }
        });
    };

    const handleDragEnd = (event: DragEndEvent) => {
        const payload = event.active.data.current?.week as
            WeekDragPayload | undefined;

        setActiveDrag(null);

        if (payload === undefined) {
            return;
        }

        const date = dayDateFromDropId(event.over?.id);

        if (date === null) {
            clearFeedback();
            setNotice({
                message: t('today.weekBoard.droppedOutside'),
                date: null,
            });

            return;
        }

        attemptDragMove(payload, date);
    };

    const announcements: Announcements = {
        onDragStart({ active }) {
            return t('today.weekBoard.announceDragStart', {
                item: describePayload(
                    active.data.current?.week as WeekDragPayload | undefined,
                    labelByDate,
                    t,
                ),
            });
        },
        onDragOver({ active, over }) {
            const description = describePayload(
                active.data.current?.week as WeekDragPayload | undefined,
                labelByDate,
                t,
            );
            const date = dayDateFromDropId(over?.id);

            if (date === null) {
                return t('today.weekBoard.announceOverOutside', {
                    item: description,
                });
            }

            return t('today.weekBoard.announceOverDay', {
                item: description,
                day: labelByDate.get(date) ?? date,
            });
        },
        onDragEnd({ active, over }) {
            const description = describePayload(
                active.data.current?.week as WeekDragPayload | undefined,
                labelByDate,
                t,
            );
            const date = dayDateFromDropId(over?.id);

            if (date === null) {
                return t('today.weekBoard.announceReturned', {
                    item: description,
                });
            }

            return t('today.weekBoard.announceDroppedOn', {
                item: description,
                day: labelByDate.get(date) ?? date,
            });
        },
        onDragCancel({ active }) {
            return t('today.weekBoard.announceCancelled', {
                item: describePayload(
                    active.data.current?.week as WeekDragPayload | undefined,
                    labelByDate,
                    t,
                ),
            });
        },
    };

    const noticeDate = notice?.date ?? null;

    return (
        <div className="flex flex-col gap-2">
            {error !== null && (
                <BoardBanner
                    tone="error"
                    message={error}
                    action={
                        failedMove === null ? undefined : (
                            <button
                                type="button"
                                data-week-retry
                                onClick={() =>
                                    attemptDragMove(
                                        failedMove.payload,
                                        failedMove.date,
                                        true,
                                    )
                                }
                                disabled={moveDisabled}
                                className={BANNER_ACTION_CLASS}
                            >
                                {t('today.common.retry')}
                            </button>
                        )
                    }
                    onDismiss={clearFeedback}
                    onInteractionStart={() => setFeedbackHeld(true)}
                    onInteractionEnd={() => setFeedbackHeld(false)}
                />
            )}

            {notice !== null && (
                <BoardBanner
                    tone="info"
                    message={notice.message}
                    action={
                        noticeDate === null ? undefined : (
                            <button
                                type="button"
                                onClick={() => {
                                    onOpenDay(noticeDate);
                                    clearFeedback();
                                }}
                                className={BANNER_ACTION_CLASS}
                            >
                                {t('today.weekBoard.viewDay')}
                            </button>
                        )
                    }
                    onDismiss={clearFeedback}
                    onInteractionStart={() => setFeedbackHeld(true)}
                    onInteractionEnd={() => setFeedbackHeld(false)}
                />
            )}

            <DndContext
                sensors={sensors}
                collisionDetection={weekCollisionDetection}
                accessibility={{
                    announcements,
                    screenReaderInstructions,
                }}
                onDragStart={handleDragStart}
                onDragCancel={handleDragCancel}
                onDragEnd={handleDragEnd}
            >
                <div className="flex flex-col gap-4 2xl:flex-row 2xl:items-start">
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                        <PoolSummaryBar
                            count={pool.length}
                            overloaded={overloaded}
                            onOpenPool={onOpenPool}
                        />

                        {isWeekEmpty && (
                            <div className="flex flex-col gap-2 rounded-xl border border-dashed border-border bg-card/30 px-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                                <p className="min-w-0 text-xs font-bold text-muted-foreground">
                                    {pool.length === 0
                                        ? t('today.weekBoard.emptyBoth')
                                        : t('today.weekBoard.emptyWeek')}
                                </p>
                                <div className="flex shrink-0 flex-wrap gap-2">
                                    <button
                                        type="button"
                                        onClick={onOpenPool}
                                        className="flex h-11 items-center rounded-lg border border-border bg-background px-3 text-xs font-black text-foreground transition hover:border-primary/60 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none"
                                    >
                                        {pool.length === 0
                                            ? t('today.common.addTasks')
                                            : t(
                                                  'today.weekBoard.chooseFromPool',
                                              )}
                                    </button>
                                    {todayDate !== null && (
                                        <button
                                            type="button"
                                            onClick={() => onOpenDay(todayDate)}
                                            className="flex h-11 items-center rounded-lg px-3 text-xs font-black text-muted-foreground transition hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none"
                                        >
                                            {t('today.weekBoard.openToday')}
                                        </button>
                                    )}
                                </div>
                            </div>
                        )}

                        <section
                            role="region"
                            aria-label={t('today.weekBoard.boardAria')}
                            tabIndex={0}
                            className="relative min-w-0 snap-x snap-mandatory overflow-x-auto pb-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none 2xl:snap-none 2xl:overflow-visible 2xl:pb-0"
                        >
                            <div className="grid auto-cols-[86%] grid-flow-col gap-2 sm:auto-cols-[46%] 2xl:auto-cols-auto 2xl:grid-flow-row 2xl:grid-cols-7">
                                {days.map((day) => (
                                    <WeekDayColumn
                                        key={day.date}
                                        day={day}
                                        dayOptions={dayOptions}
                                        onOpenDay={onOpenDay}
                                        onMove={moveDayItem}
                                        moveDisabled={moveDisabled}
                                    />
                                ))}
                            </div>
                        </section>
                    </div>

                    <WeekPoolRail
                        pool={pool}
                        overloaded={overloaded}
                        days={days}
                        dayOptions={dayOptions}
                        hasActiveFilters={hasActiveFilters}
                        moveDisabled={moveDisabled}
                        onClearFilters={onClearFilters}
                        onOpenPool={onOpenPool}
                        onRemoveTask={onRemoveTask}
                        onMove={movePoolTask}
                    />
                </div>

                <DragOverlay>
                    {activeDrag === null ? null : (
                        <div className="w-56 rotate-2 opacity-95 shadow-2xl duration-150 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95">
                            <WeekDragCard
                                title={
                                    activeDrag.kind === 'pool-task'
                                        ? activeDrag.task.title
                                        : activeDrag.item.title
                                }
                                kind={
                                    activeDrag.kind === 'pool-task'
                                        ? undefined
                                        : activeDrag.item.kind
                                }
                                project={
                                    activeDrag.kind === 'pool-task'
                                        ? activeDrag.task.project
                                        : activeDrag.item.project
                                }
                                startTime={
                                    activeDrag.kind === 'pool-task'
                                        ? null
                                        : activeDrag.item.start_time
                                }
                                durationMin={
                                    activeDrag.kind === 'pool-task'
                                        ? null
                                        : activeDrag.item.duration_min
                                }
                                badge={
                                    activeDrag.kind === 'pool-task'
                                        ? t('today.card.badge.pool')
                                        : undefined
                                }
                            />
                        </div>
                    )}
                </DragOverlay>
            </DndContext>
        </div>
    );
}
