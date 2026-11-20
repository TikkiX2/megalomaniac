import { Plus } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import type { WeekBoardDay } from '@/types/today';
import WeekDragCard from './WeekDragCard';

interface Props {
    day: WeekBoardDay;
    onAdd: (date: string) => void;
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

export default function WeekDayColumn({ day, onAdd }: Props) {
    const isEmpty = day.items.length === 0 && day.preview.length === 0;
    const { weekday, dayNumber } = splitDayLabel(day.label);
    const loadLabel = `${day.load.items} ${day.load.items === 1 ? 'ítem' : 'ítems'} · ${day.load.minutes} min`;

    return (
        <section
            aria-label={day.label}
            aria-current={day.is_today ? 'date' : undefined}
            className={`flex min-h-72 min-w-0 flex-col gap-2 rounded-xl border p-2 ${
                day.is_today
                    ? 'border-primary/60 bg-primary/5 ring-1 ring-primary/30'
                    : 'border-border bg-card/40'
            }`}
        >
            <header className="flex items-start justify-between gap-1">
                <div className="flex min-w-0 items-center gap-1.5">
                    <h3 className="flex min-w-0 flex-col">
                        <span className="text-[10px] font-black text-muted-foreground uppercase">
                            {weekday}
                        </span>
                        <span className="text-base leading-none font-black text-foreground tabular-nums">
                            {dayNumber}
                        </span>
                    </h3>
                    {day.is_today && (
                        <span className="shrink-0 rounded bg-primary px-1 text-[9px] font-black tracking-wider text-white uppercase">
                            Hoy
                        </span>
                    )}
                </div>
                <button
                    type="button"
                    onClick={() => onAdd(day.date)}
                    aria-label={`Agregar a ${day.label}`}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition hover:bg-background hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
            </header>

            <div className="flex flex-col gap-1">
                <Progress
                    value={loadPercent(day)}
                    aria-label={`Carga del ${day.label}: ${loadLabel}`}
                    className="h-1"
                />
                <span className="text-[10px] text-muted-foreground tabular-nums">
                    {loadLabel}
                </span>
            </div>

            <ul className="flex flex-1 flex-col gap-1.5">
                {day.items.map((item) => (
                    <li key={`item-${item.id}`}>
                        <WeekDragCard
                            title={item.title}
                            kind={item.kind}
                            state={item.state}
                            project={item.project}
                            startTime={item.start_time}
                            durationMin={item.duration_min}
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
                            badge="Plantilla"
                            preview
                        />
                    </li>
                ))}

                {isEmpty && (
                    <li className="flex flex-1 flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border/70 px-2 py-4 text-center">
                        <p className="text-[10px] font-bold text-muted-foreground">
                            Nada planificado
                        </p>
                        <button
                            type="button"
                            onClick={() => onAdd(day.date)}
                            className="flex h-8 items-center gap-1 rounded-md px-2 text-[10px] font-black text-muted-foreground transition hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                        >
                            <Plus className="h-3 w-3" aria-hidden="true" />
                            Agregar
                        </button>
                    </li>
                )}
            </ul>
        </section>
    );
}
