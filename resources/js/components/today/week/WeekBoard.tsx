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
import { useState } from 'react';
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
    onAdd: (date: string) => void;
    onClearFilters: () => void;
    onOpenPool: () => void;
    onRemoveTask: (taskId: number) => Promise<boolean>;
}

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
    onAdd,
    onClearFilters,
    onOpenPool,
    onRemoveTask,
}: Props) {
    const [activeDrag, setActiveDrag] = useState<WeekDragPayload | null>(null);
    const [isMoving, setIsMoving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [announcement, setAnnouncement] = useState('');

    const dayOptions = days.map((day) => ({
        date: day.date,
        label: day.label,
    }));
    const labelByDate = new Map(days.map((day) => [day.date, day.label]));
    const moveDisabled = isMoving;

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
    ): Promise<WeekMoveResult> => {
        const label = labelByDate.get(date) ?? date;
        const title =
            payload.kind === 'pool-task'
                ? payload.task.title
                : payload.item.title;

        // Un ítem de día ya está en su sitio: repetir el PATCH con el ancla por
        // defecto cortaría la cadena sin que el usuario lo pidiera.
        if (payload.kind === 'day-item' && payload.date === date) {
            setAnnouncement(`«${title}» ya está en ${label}.`);
            setError(null);

            return { ok: true };
        }

        if (
            payload.kind === 'pool-task' &&
            payload.task.scheduled_dates.includes(date)
        ) {
            setAnnouncement(`«${title}» ya está programada el ${label}.`);
            setError(null);

            return { ok: true };
        }

        setIsMoving(true);
        setError(null);
        setAnnouncement('');

        const result =
            payload.kind === 'pool-task'
                ? await movePoolTaskToDate(payload.task, date)
                : await moveDayItemToDate(payload.item, date);

        setIsMoving(false);

        if (!result.ok) {
            return result;
        }

        setAnnouncement(`«${title}» movida a ${label}.`);
        focusDay(date);

        return result;
    };

    /** Camino del menú "Mover a…": el error se muestra dentro del menú. */
    const moveFromMenu = (
        payload: WeekDragPayload,
        date: string,
    ): Promise<WeekMoveResult> => runMove(payload, date);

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
            setAnnouncement('Soltaste fuera de un día. No se movió nada.');

            return;
        }

        void runMove(payload, date).then((result) => {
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
                <p
                    role="alert"
                    className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-[11px] font-bold text-foreground"
                >
                    {error}
                </p>
            )}

            <p className="sr-only" role="status" aria-live="polite">
                {announcement}
            </p>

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
                                    onAdd={onAdd}
                                    onMove={moveFromMenu}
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
                        onMove={moveFromMenu}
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
