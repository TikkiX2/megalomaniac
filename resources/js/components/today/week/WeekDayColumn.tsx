import { useDraggable, useDroppable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Plus } from 'lucide-react';
import type { MouseEvent as ReactMouseEvent } from 'react';
import { Progress } from '@/components/ui/progress';
import { useTranslation } from '@/lib/i18n';
import type { PlanItem, WeekBoardDay } from '@/types/today';
import WeekDragCard, { WEEK_GRIP_CLASS } from './WeekDragCard';
import WeekMoveMenu, { type DayMoveOption } from './WeekMoveMenu';
import {
    WEEK_DAY_DROP_PREFIX,
    type WeekDragPayload,
    type WeekMoveResult,
} from './weekSchedule';

interface Props {
    day: WeekBoardDay;
    /** Días del tablero para el menú "Mover a…". */
    dayOptions: DayMoveOption[];
    /** Abre el día completo en el drawer (columna, ítems y altas). */
    onOpenDay: (date: string) => void;
    /** Mueve el ítem a otra fecha (mismo endpoint que el arrastre). */
    onMove: (payload: WeekDragPayload, date: string) => Promise<WeekMoveResult>;
    /** Hay un movimiento en curso: se bloquean nuevos envíos. */
    moveDisabled: boolean;
}

/** Capacidad blanda de un día: se usa solo para el ancho de la barra de carga. */
const LOAD_MINUTES_TARGET = 8 * 60;

/** Prioriza los minutos; si el día no tiene duraciones, cae a la cantidad de ítems. */
function loadPercent(day: WeekBoardDay): number {
    const byMinutes = Math.round(
        (day.load.minutes / LOAD_MINUTES_TARGET) * 100,
    );
    const byItems = Math.round((day.load.items / 7) * 100);
    const percent = day.load.minutes > 0 ? byMinutes : byItems;

    return Math.min(100, Math.max(0, percent));
}

/** `label` llega como "Lunes 16": día de la semana y número, en dos líneas. */
function splitDayLabel(label: string): { weekday: string; dayNumber: string } {
    const [weekday, ...rest] = label.split(' ');

    return { weekday: weekday ?? label, dayNumber: rest.join(' ') };
}

/** Fila de alta del día vacío: el botón mantiene el objetivo táctil de 44 px. */
const EMPTY_DAY_ADD_CLASS =
    'flex h-11 w-full items-center justify-center gap-1 rounded-lg border border-dashed border-border px-2 text-[11px] font-black text-muted-foreground transition hover:border-primary/50 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none';

/**
 * Un clic en la columna abre el día completo, salvo que venga de un control
 * propio: asa de arrastre, menú "Mover a…" o botón de alta. El panel del menú
 * (`data-week-move`) no es un control en sí —adentro tiene el `select` y los
 * botones— pero un clic en su relleno o en la etiqueta tampoco debe abrir el día.
 */
function opensDayOnClick(event: ReactMouseEvent<HTMLElement>): boolean {
    const target = event.target as HTMLElement;

    return (
        target.closest(
            'button, a, input, textarea, select, [role="menu"], [role="group"], [data-week-move]',
        ) === null
    );
}

/**
 * Ítem real del día: se arrastra desde el asa y se mueve con el menú.
 * Fuera del pool, mover una ocurrencia de regla a otro día responde 422.
 */
function WeekDayItemRow({
    item,
    date,
    dayOptions,
    onMove,
    moveDisabled,
}: {
    item: PlanItem;
    date: string;
    dayOptions: DayMoveOption[];
    onMove: (payload: WeekDragPayload, date: string) => Promise<WeekMoveResult>;
    moveDisabled: boolean;
}) {
    const { t } = useTranslation();
    const payload: WeekDragPayload = { kind: 'day-item', item, date };
    const {
        attributes,
        listeners,
        setNodeRef,
        setActivatorNodeRef,
        transform,
        isDragging,
    } = useDraggable({
        id: `day-item:${item.id}`,
        data: { week: payload },
        disabled: moveDisabled,
    });

    return (
        <div
            ref={setNodeRef}
            data-week-item={`day-${item.id}`}
            tabIndex={-1}
            style={{ transform: CSS.Translate.toString(transform) }}
            className={`rounded-lg focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${
                isDragging ? 'opacity-0' : ''
            }`}
        >
            <WeekDragCard
                title={item.title}
                kind={item.kind}
                state={item.state}
                project={item.project}
                startTime={item.start_time}
                durationMin={item.duration_min}
                badge={
                    item.rule_id !== null
                        ? t('today.card.badge.rule')
                        : undefined
                }
                handle={
                    <button
                        ref={setActivatorNodeRef}
                        type="button"
                        {...attributes}
                        {...listeners}
                        aria-label={t('today.weekDay.dragAria', {
                            title: item.title,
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
                    <WeekMoveMenu
                        label={item.title}
                        options={dayOptions}
                        currentDate={date}
                        ruleId={item.rule_id}
                        disabled={moveDisabled}
                        onMove={(nextDate) => onMove(payload, nextDate)}
                    />
                }
            />
        </div>
    );
}

export default function WeekDayColumn({
    day,
    dayOptions,
    onOpenDay,
    onMove,
    moveDisabled,
}: Props) {
    const { t } = useTranslation();
    const isEmpty = day.items.length === 0 && day.preview.length === 0;
    const { weekday, dayNumber } = splitDayLabel(day.label);
    const itemCountLabel =
        day.load.items === 1
            ? t('today.sequence.itemCountOne')
            : t('today.sequence.itemCountMany', { count: day.load.items });
    const loadLabel = `${itemCountLabel} · ${t('today.common.durationMin', {
        count: day.load.minutes,
    })}`;
    const { setNodeRef, isOver } = useDroppable({
        id: `${WEEK_DAY_DROP_PREFIX}${day.date}`,
        data: { date: day.date },
    });

    return (
        <section
            ref={setNodeRef}
            aria-label={day.label}
            aria-current={day.is_today ? 'date' : undefined}
            data-week-drop={day.date}
            data-week-drop-active={isOver ? 'true' : undefined}
            tabIndex={-1}
            onClick={(event) => {
                if (opensDayOnClick(event)) {
                    onOpenDay(day.date);
                }
            }}
            className={`flex min-h-72 min-w-0 cursor-pointer snap-start flex-col gap-2 rounded-xl border p-2 transition-[background-color,border-color,box-shadow] duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none ${
                isOver
                    ? 'border-primary bg-primary/10 ring-2 ring-primary/50'
                    : day.is_today
                      ? 'border-primary/60 bg-primary/5 ring-1 ring-primary/30'
                      : 'border-border bg-card/40'
            }`}
        >
            {/*
                Dos líneas para que nunca colisionen: la semana ocupa el ancho
                completo y el número comparte fila con "Hoy" y el alta.
                A 121 px de columna (2xl con la barra lateral y el rail) quedan
                ~105 px: ~19 px del número + ~28 px del chip + 4 de gap + 44 del
                botón = ~95 px.
            */}
            <header className="flex min-w-0 flex-col gap-0.5">
                <h3 className="min-w-0">
                    <span className="block w-full truncate text-[10px] font-black text-muted-foreground uppercase">
                        {weekday}
                    </span>
                </h3>
                <div className="flex min-w-0 items-center justify-between gap-0.5">
                    <button
                        type="button"
                        onClick={() => onOpenDay(day.date)}
                        data-week-open-day={day.date}
                        className="flex min-h-11 min-w-0 items-center gap-1 rounded pr-0.5 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                        {/* El número visible es decorativo; el nombre accesible
                            incluye el día completo y el cue de hoy. */}
                        <span className="sr-only">
                            {day.is_today
                                ? t('today.weekDay.openDayToday', {
                                      day: day.label,
                                  })
                                : t('today.weekDay.openDay', {
                                      day: day.label,
                                  })}
                        </span>
                        <span
                            aria-hidden="true"
                            className="text-base leading-none font-black text-foreground tabular-nums"
                        >
                            {dayNumber}
                        </span>
                        {day.is_today && (
                            <span
                                aria-hidden="true"
                                className="shrink-0 rounded bg-primary px-1 text-[9px] font-black tracking-wider text-primary-foreground uppercase"
                            >
                                {t('today.common.today')}
                            </span>
                        )}
                    </button>
                    <button
                        type="button"
                        onClick={() => onOpenDay(day.date)}
                        aria-label={t('today.weekDay.openDayToAdd', {
                            day: day.label,
                        })}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-background hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none"
                    >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                    </button>
                </div>
            </header>

            <div className="flex flex-col gap-1">
                <Progress
                    value={loadPercent(day)}
                    aria-label={t('today.weekDay.loadAria', {
                        day: day.label,
                        load: loadLabel,
                    })}
                    className="h-1"
                />
                <span className="text-[10px] text-muted-foreground tabular-nums">
                    {loadLabel}
                </span>
            </div>

            <ul className="flex flex-1 flex-col gap-1.5">
                {day.items.map((item) => (
                    <li key={`item-${item.id}`}>
                        <WeekDayItemRow
                            item={item}
                            date={day.date}
                            dayOptions={dayOptions}
                            onMove={onMove}
                            moveDisabled={moveDisabled}
                        />
                    </li>
                ))}

                {day.preview.map((rule) => (
                    <li key={`preview-${rule.rule_id}`}>
                        <WeekDragCard
                            title={rule.title}
                            kind={rule.kind}
                            startTime={rule.start_time}
                            durationMin={rule.duration_min}
                            badge={t('today.card.badge.template')}
                            preview
                        />
                    </li>
                ))}

                {isEmpty && (
                    <li className="flex flex-1 flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border/70 px-2 py-4 text-center">
                        {/* Solo el día bajo el cursor invita a soltar: con el
                            arrastre global, las otras seis columnas repetían el
                            mensaje y ninguna era un destino real. */}
                        <p className="text-[10px] font-bold text-muted-foreground">
                            {isOver
                                ? t('today.weekDay.dropHere')
                                : t('today.weekDay.nothingPlanned')}
                        </p>
                        <button
                            type="button"
                            onClick={() => onOpenDay(day.date)}
                            aria-label={t('today.weekDay.openDayAria', {
                                day: day.label,
                            })}
                            className={EMPTY_DAY_ADD_CLASS}
                        >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            {t('today.weekDay.openDayButton')}
                        </button>
                    </li>
                )}
            </ul>
        </section>
    );
}
