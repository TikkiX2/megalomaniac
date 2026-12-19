import { ArrowRightLeft } from 'lucide-react';
import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { useTranslation } from '@/lib/i18n';
import type { WeekMoveResult } from './weekSchedule';

export interface DayMoveOption {
    date: string;
    label: string;
}

interface Props {
    /** Nombre del ítem para las etiquetas accesibles. */
    label: string;
    options: DayMoveOption[];
    /** Día actual del ítem: se marca y no se puede volver a elegir. */
    currentDate?: string | null;
    /** Días donde la tarea del pool ya está programada: tampoco se ofrecen. */
    scheduledDates?: string[];
    /**
     * `rule_id` del ítem. Una ocurrencia de regla no puede cambiar de día (el
     * server responde 422), así que el resto de los días se ofrecen bloqueados
     * con el motivo: elegirlos solo servía para chocar contra el error.
     */
    ruleId?: number | null;
    disabled?: boolean;
    onMove: (date: string) => Promise<WeekMoveResult>;
}

const FIELD_LABEL_CLASS =
    'text-[10px] font-black uppercase tracking-widest text-muted-foreground';

/**
 * Alternativa accesible al arrastre: elegir día y mover con botones. Es el
 * camino de teclado y el único fiable en móvil, donde el drag nativo del
 * navegador pelea con el scroll horizontal del tablero.
 *
 * Los días que el server rechazaría (el día actual de un ítem, una fecha donde
 * la tarea ya está programada, cualquier otro día de una ocurrencia de regla)
 * se ofrecen deshabilitados y rotulados: antes el envío se descartaba en
 * silencio o moría en un 422.
 */
export default function WeekMoveMenu({
    label,
    options,
    currentDate = null,
    scheduledDates = [],
    ruleId = null,
    disabled = false,
    onMove,
}: Props) {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const [date, setDate] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [moving, setMoving] = useState(false);
    const selectId = useId();
    const panelId = useId();
    const toggleRef = useRef<HTMLButtonElement>(null);

    /** Cierra el panel y devuelve el foco al botón que lo abrió. */
    const close = () => {
        setOpen(false);
        setDate('');
        setError(null);

        // El panel (y su botón "Cancelar") desaparece: sin esto el foco cae al
        // `body`. Si el ítem se movió a otro día, el propio panel ya no existe
        // y el tablero se encarga de llevar el foco a la columna destino.
        requestAnimationFrame(() => {
            const toggle = toggleRef.current;

            if (toggle?.isConnected === true) {
                toggle.focus();
            }
        });
    };

    const submit = async () => {
        if (date === '' || moving) {
            return;
        }

        setMoving(true);
        setError(null);
        const result = await onMove(date);
        setMoving(false);

        if (!result.ok) {
            setError(result.message);

            return;
        }

        close();
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key !== 'Escape' || !open) {
            return;
        }

        event.stopPropagation();
        close();
    };

    const isRuleOccurrence = ruleId !== null;

    const blockedLabel = (option: DayMoveOption): string => {
        if (currentDate !== null && option.date === currentDate) {
            return ` ${t('today.moveMenu.current')}`;
        }

        if (isRuleOccurrence) {
            return ` ${t('today.moveMenu.fromRule')}`;
        }

        if (scheduledDates.includes(option.date)) {
            return ` ${t('today.moveMenu.alreadyScheduled')}`;
        }

        return '';
    };

    const isBlocked = (option: DayMoveOption): boolean =>
        (currentDate !== null && option.date === currentDate) ||
        (isRuleOccurrence && option.date !== currentDate) ||
        scheduledDates.includes(option.date);

    return (
        <div className="flex flex-col gap-1" onKeyDown={handleKeyDown}>
            <button
                ref={toggleRef}
                type="button"
                onClick={() => (open ? close() : setOpen(true))}
                disabled={disabled}
                aria-expanded={open}
                aria-controls={open ? panelId : undefined}
                aria-label={t('today.moveMenu.moveAria', { title: label })}
                className="flex h-11 items-center gap-1 rounded-md px-2 text-[10px] font-black text-muted-foreground transition hover:bg-background hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none 2xl:h-7 2xl:px-1.5"
            >
                <ArrowRightLeft className="h-3 w-3" aria-hidden="true" />
                {t('today.moveMenu.moveTo')}
            </button>

            {open && (
                <div
                    id={panelId}
                    role="group"
                    data-week-move
                    aria-label={t('today.moveMenu.moveAria', {
                        title: label,
                    })}
                    className="flex flex-col gap-1.5 rounded-lg border border-border bg-background/80 p-1.5 duration-150 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1"
                >
                    <label htmlFor={selectId} className={FIELD_LABEL_CLASS}>
                        {t('today.moveMenu.day')}
                    </label>
                    <select
                        id={selectId}
                        value={date}
                        onChange={(event) => setDate(event.target.value)}
                        className="h-11 w-full rounded-md border border-border bg-card px-2 text-[11px] font-bold text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none 2xl:h-8 2xl:px-1.5"
                    >
                        <option value="">
                            {t('today.moveMenu.chooseDay')}
                        </option>
                        {options.map((option) => (
                            <option
                                key={option.date}
                                value={option.date}
                                disabled={isBlocked(option)}
                            >
                                {option.label}
                                {blockedLabel(option)}
                            </option>
                        ))}
                    </select>

                    {error !== null && (
                        <p
                            role="alert"
                            className="rounded border border-destructive/40 bg-destructive/10 px-1.5 py-1 text-[10px] font-bold text-foreground"
                        >
                            {error}
                        </p>
                    )}

                    <div className="flex items-center gap-1">
                        <button
                            type="button"
                            onClick={() => void submit()}
                            disabled={date === '' || moving || disabled}
                            className="flex h-11 flex-1 items-center justify-center rounded-md bg-primary px-2 text-[10px] font-black text-primary-foreground transition hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none 2xl:h-7"
                        >
                            {moving
                                ? t('today.common.moving')
                                : t('today.common.move')}
                        </button>
                        <button
                            type="button"
                            onClick={close}
                            disabled={moving}
                            className="flex h-11 items-center justify-center rounded-md px-2 text-[10px] font-black text-muted-foreground transition hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none 2xl:h-7"
                        >
                            {t('common.cancel')}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
