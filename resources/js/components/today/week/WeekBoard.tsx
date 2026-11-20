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
import { useEffect, useState } from 'react';
import type { WeekBoardDay, WeekPoolTask } from '@/types/today';
import WeekDayColumn from './WeekDayColumn';
import WeekDragCard from './WeekDragCard';
import WeekPoolRail from './WeekPoolRail';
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

/** Anuncios para lectores de pantalla: dnd-kit los emite en cada fase. */
const SCREEN_READER_INSTRUCTIONS: ScreenReaderInstructions = {
    draggable:
        'Para levantar una tarea, presioná Espacio o Enter. Mientras la movés, usá las flechas para elegir el día. Presioná Espacio o Enter para soltar, o Escape para cancelar.',
};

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
): string {
    if (payload === undefined) {
        return 'el ítem';
    }

    if (payload.kind === 'pool-task') {
        return `«${payload.task.title}» del pool`;
    }

    return `«${payload.item.title}» de ${labelByDate.get(payload.date) ?? payload.date}`;
}

/** Aviso del tablero: error de escritura o resultado informativo. */
function BoardBanner({
    tone,
    message,
    onDismiss,
}: {
    tone: 'error' | 'info';
    message: string;
    onDismiss: () => void;
}) {
    const palette =
        tone === 'error'
            ? 'border-destructive/40 bg-destructive/10'
            : 'border-primary/40 bg-primary/5';

    return (
        <div
            role={tone === 'error' ? 'alert' : 'status'}
            className={`flex items-start gap-2 rounded-lg border px-3 py-2 ${palette}`}
        >
            <p className="min-w-0 flex-1 text-[11px] font-bold text-foreground">
                {message}
            </p>
            <button
                type="button"
                onClick={onDismiss}
                aria-label="Descartar aviso"
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-muted-foreground transition hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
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
    const [activeDrag, setActiveDrag] = useState<WeekDragPayload | null>(null);
    const [isMoving, setIsMoving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);

    const dayOptions = days.map((day) => ({
        date: day.date,
        label: day.label,
    }));
    const labelByDate = new Map(days.map((day) => [day.date, day.label]));
    const moveDisabled = isMoving;

    useEffect(() => {
        if (notice === null && error === null) {
            return;
        }

        const timer = setTimeout(() => {
            setNotice(null);
            setError(null);
        }, FEEDBACK_TIMEOUT_MS);

        return () => clearTimeout(timer);
    }, [notice, error]);

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
        useSensor(KeyboardSensor),
    );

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
            setNotice(`«${title}» ya está en ${label}. No cambia el día.`);

            return { ok: true };
        }

        if (
            payload.kind === 'pool-task' &&
            payload.task.scheduled_dates.includes(date)
        ) {
            setError(null);
            setNotice(`«${title}» ya está programada ese día.`);

            return { ok: true };
        }

        setIsMoving(true);
        setError(null);
        setNotice(null);

        const result =
            payload.kind === 'pool-task'
                ? await movePoolTaskToDate(payload.task, date)
                : await moveDayItemToDate(payload.item, date);

        setIsMoving(false);

        if (!result.ok) {
            return result;
        }

        setNotice(`«${title}» movida a ${label}.`);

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

    const handleDragEnd = (event: DragEndEvent) => {
        const payload = event.active.data.current?.week as
            WeekDragPayload | undefined;

        setActiveDrag(null);

        if (payload === undefined) {
            return;
        }

        const date = dayDateFromDropId(event.over?.id);

        if (date === null) {
            setError(null);
            setNotice('Soltaste fuera de un día. No se movió nada.');

            return;
        }

        const move = payload.kind === 'pool-task' ? movePoolTask : moveDayItem;

        void move(payload, date).then((result) => {
            if (!result.ok) {
                setError(result.message);
            }
        });
    };

    const announcements: Announcements = {
        onDragStart({ active }) {
            return `Levantaste ${describePayload(
                active.data.current?.week as WeekDragPayload | undefined,
                labelByDate,
            )}.`;
        },
        onDragOver({ active, over }) {
            const description = describePayload(
                active.data.current?.week as WeekDragPayload | undefined,
                labelByDate,
            );
            const date = dayDateFromDropId(over?.id);

            if (date === null) {
                return `${description} fuera de un día.`;
            }

            return `${description} sobre ${labelByDate.get(date) ?? date}.`;
        },
        onDragEnd({ active, over }) {
            const description = describePayload(
                active.data.current?.week as WeekDragPayload | undefined,
                labelByDate,
            );
            const date = dayDateFromDropId(over?.id);

            if (date === null) {
                return `${description} volvió a su sitio.`;
            }

            return `${description} soltada en ${labelByDate.get(date) ?? date}.`;
        },
        onDragCancel({ active }) {
            return `Movimiento cancelado. ${describePayload(
                active.data.current?.week as WeekDragPayload | undefined,
                labelByDate,
            )} volvió a su sitio.`;
        },
    };

    return (
        <div className="flex flex-col gap-2">
            {error !== null && (
                <BoardBanner
                    tone="error"
                    message={error}
                    onDismiss={() => setError(null)}
                />
            )}

            {notice !== null && (
                <BoardBanner
                    tone="info"
                    message={notice}
                    onDismiss={() => setNotice(null)}
                />
            )}

            <DndContext
                sensors={sensors}
                collisionDetection={weekCollisionDetection}
                accessibility={{
                    announcements,
                    screenReaderInstructions: SCREEN_READER_INSTRUCTIONS,
                }}
                onDragStart={handleDragStart}
                onDragCancel={handleDragCancel}
                onDragEnd={handleDragEnd}
            >
                <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
                    <section
                        role="region"
                        aria-label="Tablero de la semana"
                        tabIndex={0}
                        className="min-w-0 flex-1 overflow-x-auto pb-1 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                        <div className="grid min-w-[980px] grid-cols-7 gap-2">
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
                        <div className="w-56 rotate-2 opacity-95 shadow-2xl">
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
                                        ? 'Pool'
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
