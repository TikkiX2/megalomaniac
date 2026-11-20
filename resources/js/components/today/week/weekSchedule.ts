import { router } from '@inertiajs/react';
import { csrfHeaders } from '@/lib/csrf';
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

export type WeekMoveResult = { ok: true } | { ok: false; message: string };

const GENERIC_MOVE_ERROR = 'No se pudo mover. Inténtalo de nuevo.';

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
 * Primer mensaje de validación del server. Un 422 (por ejemplo, mover una
 * ocurrencia de regla a otro día) debe verse en el tablero, no perderse.
 */
async function firstValidationMessage(response: Response): Promise<string> {
    try {
        const payload = (await response.json()) as {
            message?: string;
            errors?: Record<string, string[] | string>;
        };
        const errors = payload.errors ?? {};

        for (const value of Object.values(errors)) {
            const message = Array.isArray(value) ? value[0] : value;

            if (typeof message === 'string' && message !== '') {
                return message;
            }
        }

        if (typeof payload.message === 'string' && payload.message !== '') {
            return payload.message;
        }
    } catch {
        // Respuesta HTML (por ejemplo, 419): no hay mensaje que mostrar.
    }

    return GENERIC_MOVE_ERROR;
}

/**
 * Programa una tarea del pool en un día: crea el `DayItem` con el ancla por
 * defecto. `fetch` es el patrón del tablero: la respuesta de `back()` es un
 * redirect HTML, así que solo importa el estado.
 */
export async function movePoolTaskToDate(
    task: WeekPoolTask,
    date: string,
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
        });

        if (!response.ok) {
            return {
                ok: false,
                message: await firstValidationMessage(response),
            };
        }

        await reloadWeekBoard();

        return { ok: true };
    } catch {
        return { ok: false, message: GENERIC_MOVE_ERROR };
    }
}

/**
 * Mueve un ítem de día con `PATCH /today/items/{item}/schedule`. Una ocurrencia
 * de regla solo puede quedarse en su día: el server responde 422 con el motivo
 * y se devuelve tal cual para mostrarlo.
 */
export async function moveDayItemToDate(
    item: PlanItem,
    date: string,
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
        });

        if (!response.ok) {
            return {
                ok: false,
                message: await firstValidationMessage(response),
            };
        }

        await reloadWeekBoard();

        return { ok: true };
    } catch {
        return { ok: false, message: GENERIC_MOVE_ERROR };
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
        });

        if (!response.ok) {
            return false;
        }

        await reloadWeekBoard();

        return true;
    } catch {
        return false;
    }
}
