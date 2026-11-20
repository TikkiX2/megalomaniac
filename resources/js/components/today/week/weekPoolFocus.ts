/**
 * Foco después de agregar o sacar una fila del pool. Las filas marcan
 * `data-week-task`; si la fila enfocada desaparece, se intenta la siguiente,
 * la anterior y, por último, el encabezado de la sección.
 */

export interface WeekTaskFocusSnapshot {
    /** Fila vecina a la mutada, resuelta antes de que el DOM cambie. */
    adjacentTaskId: number | null;
    /** Control que disparó la mutación; si el usuario se movió, no robamos foco. */
    trigger: HTMLElement | null;
}

function taskRows(container: HTMLElement | null): HTMLElement[] {
    if (container === null) {
        return [];
    }

    return Array.from(
        container.querySelectorAll<HTMLElement>('[data-week-task]'),
    );
}

/** Captura la fila vecina y el control que disparó la mutación. */
export function captureWeekTaskFocus(
    container: HTMLElement | null,
    taskId: number,
): WeekTaskFocusSnapshot {
    const rows = taskRows(container);
    const index = rows.findIndex(
        (row) => row.dataset.weekTask === String(taskId),
    );
    const adjacent =
        index === -1 ? null : (rows[index + 1] ?? rows[index - 1] ?? null);
    const adjacentTaskId =
        adjacent === null ? null : Number(adjacent.dataset.weekTask);

    return {
        adjacentTaskId: Number.isInteger(adjacentTaskId)
            ? adjacentTaskId
            : null,
        trigger:
            document.activeElement instanceof HTMLElement
                ? document.activeElement
                : null,
    };
}

/**
 * Restaura el foco tras el `router.reload`. Solo actúa si el foco sigue donde
 * lo dejó la mutación (el trigger o `body` porque la fila desapareció); se
 * espera un frame para que React termine de pintar la lista nueva.
 */
export function restoreWeekTaskFocus(
    snapshot: WeekTaskFocusSnapshot,
    container: HTMLElement | null,
    fallback: () => HTMLElement | null,
): void {
    requestAnimationFrame(() => {
        const active = document.activeElement;
        const focusStillOurs =
            active === null ||
            active === document.body ||
            active === snapshot.trigger;

        if (!focusStillOurs) {
            return;
        }

        const adjacentId = snapshot.adjacentTaskId;
        const adjacent =
            adjacentId === null
                ? null
                : container?.querySelector<HTMLElement>(
                      `[data-week-task="${adjacentId}"]`,
                  );

        if (adjacent?.isConnected === true) {
            adjacent.focus();

            return;
        }

        fallback()?.focus();
    });
}
