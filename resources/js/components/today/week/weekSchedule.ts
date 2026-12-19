import { router } from '@inertiajs/react';
import { csrfHeaders } from '@/lib/csrf';
import { firstErrorMessage } from '@/lib/first-error-message';
import type { PlanItem, WeekPoolTask } from '@/types/today';

/**
 * Props de Inertia que cambian cuando una tarea entra o sale del pool o cambia
 * de día. Se recargan tras cualquier movimiento (drag o menú "Mover a…").
 */
export const WEEK_BOARD_WRITE_PROPS = [
    'pool',
    'candidates',
    'overloaded',
    'limit',
    'hasMoreCandidates',
    'days',
] as const;

/**
 * Escritura de un ítem del día desde el drawer: `days` trae la secuencia nueva
 * y `pool` las fechas en que cada tarea ya está programada.
 */
export const DAY_WRITE_PROPS: string[] = ['days', 'pool'];

/**
 * Alta o edición desde el diálogo del día. Un edit con `apply_to_rule` también
 * reescribe la plantilla, así que la vista `Plantilla` necesita sus props.
 */
export const DAY_DIALOG_WRITE_PROPS: string[] = [
    ...DAY_WRITE_PROPS,
    'weekdays',
    'rules',
];

/** Prefijo del `id` droppable de una columna: `week-day:2026-11-24`. */
export const WEEK_DAY_DROP_PREFIX = 'week-day:';

/** Token que viaja en `active.data.current.week` durante el arrastre. */
export type WeekDragPayload =
    | { kind: 'pool-task'; task: WeekPoolTask }
    | { kind: 'day-item'; item: PlanItem; date: string };

/**
 * `retryable` separa un fallo de infraestructura (red, 5xx) de una decisión del
 * servidor. Un 4xx —mover a otro día una ocurrencia de regla, por ejemplo— no
 * cambia al reintentar: se muestra el motivo y no se ofrece "Reintentar".
 */
export type WeekMoveResult =
    { ok: true } | { ok: false; message: string; retryable: boolean };

/**
 * Fallo de una escritura del tablero: el mensaje del server y si reintentar
 * tiene sentido. Solo red y 5xx se pueden reintentar sin cambiar nada.
 */
async function moveFailure(
    response: Response,
    fallbackMessage: string,
): Promise<WeekMoveResult> {
    return {
        ok: false,
        message: await firstErrorMessage(response, fallbackMessage),
        retryable: response.status >= 500,
    };
}

/** `id` droppable de un día → fecha; `null` si soltó fuera de una columna. */
export function dayDateFromDropId(
    id: string | number | undefined,
): string | null {
    if (typeof id !== 'string' || !id.startsWith(WEEK_DAY_DROP_PREFIX)) {
        return null;
    }

    return id.slice(WEEK_DAY_DROP_PREFIX.length);
}

/** Recarga parcial del tablero; resuelve cuando Inertia ya pintó los props. */
export function reloadWeekBoard(): Promise<void> {
    return new Promise((resolve) => {
        router.reload({
            only: [...WEEK_BOARD_WRITE_PROPS],
            onFinish: () => resolve(),
        });
    });
}

/**
 * Programa una tarea del pool en un día: crea el `DayItem` con el ancla por
 * defecto. `redirect: 'manual'` deja ver el 302 de `back()` tal cual (status 0),
 * así que solo un 4xx/5xx es un fallo: si se siguiera el redirect, el tablero
 * descargaría una página entera que después tira el reload parcial.
 */
export async function movePoolTaskToDate(
    task: WeekPoolTask,
    date: string,
    fallbackMessage: string,
): Promise<WeekMoveResult> {
    try {
        const response = await fetch('/today/items', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                ...csrfHeaders(),
            },
            body: JSON.stringify({
                date,
                kind: 'task',
                task_id: task.id,
                anchor: 'no_anchor',
            }),
            redirect: 'manual',
        });

        if (response.status >= 400) {
            return moveFailure(response, fallbackMessage);
        }

        await reloadWeekBoard();

        return { ok: true };
    } catch {
        return { ok: false, message: fallbackMessage, retryable: true };
    }
}

/**
 * Mueve un ítem de día con `PATCH /today/items/{item}/schedule`. Una ocurrencia
 * de regla solo puede quedarse en su día: el server responde 422 con el motivo
 * y se devuelve tal cual para mostrarlo (sin reintento: reintentar da lo mismo).
 */
export async function moveDayItemToDate(
    item: PlanItem,
    date: string,
    fallbackMessage: string,
    anchor = 'no_anchor',
): Promise<WeekMoveResult> {
    try {
        const response = await fetch(`/today/items/${item.id}/schedule`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                ...csrfHeaders(),
            },
            body: JSON.stringify({ date, anchor }),
            redirect: 'manual',
        });

        if (response.status >= 400) {
            return moveFailure(response, fallbackMessage);
        }

        await reloadWeekBoard();

        return { ok: true };
    } catch {
        return { ok: false, message: fallbackMessage, retryable: true };
    }
}

/**
 * Saca una tarea del pool y refresca el tablero sin reemplazar su estado.
 * Devuelve `false` si el request falla para que el llamador pueda avisar.
 */
export async function removeFromWeekPool(taskId: number): Promise<boolean> {
    try {
        const response = await fetch(`/today/week/${taskId}`, {
            method: 'DELETE',
            headers: {
                Accept: 'application/json',
                ...csrfHeaders(),
            },
            redirect: 'manual',
        });

        if (response.status >= 400) {
            return false;
        }

        await reloadWeekBoard();

        return true;
    } catch {
        return false;
    }
}
