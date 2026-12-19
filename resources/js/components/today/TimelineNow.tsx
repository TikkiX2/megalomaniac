import { useEffect, useState } from 'react';
import { useTranslation } from '@/lib/i18n';

const MINUTE_MS = 60_000;

/** Minutos desde la medianoche, en la hora local del navegador. */
function currentMinutes(): number {
    const now = new Date();

    return now.getHours() * 60 + now.getMinutes();
}

/** `14:32` a partir de los minutos del día. */
function formatClock(minutes: number): string {
    const normalized = ((minutes % 1440) + 1440) % 1440;
    const hours = Math.floor(normalized / 60);
    const rest = normalized % 60;

    return `${String(hours).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

/**
 * Reloj de la secuencia de hoy: un solo temporizador que avanza al cambiar el
 * minuto (alineado al reloj real, no al montaje) y se re-sincroniza cuando la
 * pestaña vuelve a primer plano, para no arrastrar una hora vieja tras una
 * suspensión del equipo. Con `enabled` en `false` no se agenda ningún
 * temporizador: las fechas que no son hoy no pagan el reloj.
 */
export function useNowMinutes(enabled: boolean): number {
    const [minutes, setMinutes] = useState(currentMinutes);

    useEffect(() => {
        if (!enabled) {
            return;
        }

        let interval: ReturnType<typeof setInterval> | undefined;
        let timeout: ReturnType<typeof setTimeout> | undefined;

        const sync = () => setMinutes(currentMinutes());

        const schedule = () => {
            timeout = setTimeout(
                () => {
                    sync();
                    interval = setInterval(sync, MINUTE_MS);
                },
                MINUTE_MS - (Date.now() % MINUTE_MS),
            );
        };

        const onVisibilityChange = () => {
            if (!document.hidden) {
                sync();
            }
        };

        schedule();
        document.addEventListener('visibilitychange', onVisibilityChange);

        return () => {
            clearTimeout(timeout);

            if (interval !== undefined) {
                clearInterval(interval);
            }

            document.removeEventListener(
                'visibilitychange',
                onVisibilityChange,
            );
        };
    }, [enabled]);

    return minutes;
}

interface Props {
    /** Minutos del día; los mantiene `useNowMinutes` en la secuencia. */
    minutes: number;
}

/**
 * Marcador “Ahora” del riel: la hora local y una línea fina que corta el día.
 * No es interactivo y no se anuncia como región viva: cambia una vez por
 * minuto y sería ruido para el lector de pantalla. Solo la secuencia de hoy lo
 * monta; las demás fechas no muestran ni actualizan la hora.
 */
export default function TimelineNow({ minutes }: Props) {
    const { t } = useTranslation();
    const clock = formatClock(minutes);

    return (
        <div data-timeline-now className="relative flex items-center gap-2">
            <span
                aria-hidden="true"
                className="absolute top-1/2 -left-4 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary ring-4 ring-primary/10"
            />
            <span className="rounded-full border border-primary/50 bg-primary/10 px-2 py-0.5 text-[10px] font-black tracking-wider text-primary uppercase tabular-nums">
                {t('today.timeline.now')} <time dateTime={clock}>{clock}</time>
            </span>
            <span
                aria-hidden="true"
                className="h-px flex-1 bg-gradient-to-r from-primary/50 via-primary/20 to-transparent"
            />
        </div>
    );
}
