import { router } from '@inertiajs/react';
import { useState } from 'react';
import DayItemDialog from '@/components/today/DayItemDialog';
import DaySequence from '@/components/today/DaySequence';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet';
import { csrfHeaders } from '@/lib/csrf';
import type { PlanItem, PlanItemKind, WeekBoardDay } from '@/types/today';

/**
 * Props de Inertia que cambian tras cualquier escritura de un ítem del día:
 * `days` trae la secuencia nueva y `pool` las fechas ya programadas.
 */
const DAY_WRITE_PROPS = ['days', 'pool'];

const ADD_ACTIONS: { kind: PlanItemKind; label: string }[] = [
    { kind: 'task', label: 'Tarea' },
    { kind: 'obligation', label: 'Obligación' },
    { kind: 'media', label: 'Media' },
];

/** Se evalúa en cada request: la cookie XSRF rota en cada respuesta. */
const jsonHeaders = () => ({
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...csrfHeaders(),
});

interface Props {
    /** El `Sheet` se monta solo cuando hay día: el padre controla la fecha. */
    day: WeekBoardDay;
    onOpenChange: (open: boolean) => void;
}

/**
 * Día completo del tablero semanal: el mismo `DaySequence` de Hoy con sus
 * acciones de escritura, más las altas del día. El drawer sigue abierto tras
 * cada escritura (incluso al borrar el último ítem, que cae al estado vacío)
 * para no perder el contexto del día elegido.
 */
export default function WeekDayDrawer({ day, onOpenChange }: Props) {
    const [dialog, setDialog] = useState<{
        kind: PlanItemKind;
        item: PlanItem | null;
    } | null>(null);
    const [error, setError] = useState<string | null>(null);

    const fecha = new Date(`${day.date}T00:00:00`).toLocaleDateString('es-ES', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
    });
    const count = day.items.length;
    const countLabel = `${count} ${count === 1 ? 'ítem' : 'ítems'}`;

    const send = async (
        url: string,
        method: 'POST' | 'PATCH' | 'DELETE',
        body?: Record<string, unknown>,
    ) => {
        setError(null);

        try {
            const response = await fetch(url, {
                method,
                headers: jsonHeaders(),
                body: body === undefined ? undefined : JSON.stringify(body),
                redirect: 'manual',
            });

            if (!response.ok) {
                setError('No se pudo guardar el cambio. Probá de nuevo.');

                return;
            }
        } catch {
            setError('No se pudo guardar el cambio. Probá de nuevo.');

            return;
        }

        router.reload({ only: DAY_WRITE_PROPS });
    };

    const patchItem = (item: PlanItem, body: Record<string, unknown>) =>
        send(`/today/items/${item.id}`, 'PATCH', body);

    const toggleDone = (item: PlanItem, closingNote?: string | null) => {
        // Guardar la nota de cierre siempre deja el ítem hecho; el checkbox solo alterna.
        if (closingNote !== undefined) {
            void patchItem(item, { state: 'done', closing_note: closingNote });

            return;
        }

        const nextState = item.state === 'done' ? 'pending' : 'done';
        const body: Record<string, unknown> = { state: nextState };

        // Solo se limpia el campo cuando el ítem no tenía nota: re-marcar hecho
        // un ítem con nota no debe borrarla.
        if (nextState === 'done' && !item.closing_note) {
            body.closing_note = null;
        }

        void patchItem(item, body);
    };

    const removeItem = (item: PlanItem) => {
        if (!window.confirm(`¿Eliminar "${item.title}"?`)) {
            return;
        }

        void send(`/today/items/${item.id}`, 'DELETE');
    };

    const handleOpenChange = (open: boolean) => {
        if (!open) {
            setDialog(null);
            setError(null);
        }

        onOpenChange(open);
    };

    return (
        <Sheet open onOpenChange={handleOpenChange}>
            <SheetContent
                side="right"
                className="w-full gap-0 border-border bg-background p-0 sm:max-w-lg"
            >
                <SheetHeader className="border-b border-border p-4 pr-12">
                    <div className="flex flex-wrap items-center gap-2">
                        <SheetTitle className="text-foreground">
                            {day.label}
                        </SheetTitle>
                        {day.is_today && (
                            <span className="rounded bg-primary px-1.5 text-[9px] font-black tracking-wider text-white uppercase">
                                Hoy
                            </span>
                        )}
                    </div>
                    <SheetDescription className="text-muted-foreground">
                        {fecha} · {countLabel}. Marcá lo hecho, salteá lo que no
                        salió o agregá algo al día.
                    </SheetDescription>
                </SheetHeader>

                <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
                    {error !== null && (
                        <p
                            role="alert"
                            className="rounded-lg border border-destructive/40 bg-destructive/10 px-2 py-1.5 text-[11px] font-bold text-foreground"
                        >
                            {error}
                        </p>
                    )}

                    <DaySequence
                        items={day.items}
                        onDone={toggleDone}
                        onSkip={(item) =>
                            void send(
                                `/today/items/${item.id}/skip`,
                                'POST',
                                {},
                            )
                        }
                        onRestore={(item) =>
                            void send(
                                `/today/items/${item.id}/restore`,
                                'POST',
                                {},
                            )
                        }
                        onEdit={(item) => setDialog({ kind: item.kind, item })}
                        onDelete={removeItem}
                        onMove={(item, direction) =>
                            void send(`/today/items/${item.id}/move`, 'PATCH', {
                                direction,
                            })
                        }
                        onAddObligation={() =>
                            setDialog({ kind: 'obligation', item: null })
                        }
                        emptyMessage="No hay nada planificado para este día."
                    />

                    <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                        {ADD_ACTIONS.map((action) => (
                            <button
                                key={action.kind}
                                type="button"
                                onClick={() =>
                                    setDialog({ kind: action.kind, item: null })
                                }
                                className="flex h-11 items-center rounded-lg border border-border bg-background px-3 text-xs font-black text-foreground transition hover:border-primary/60 hover:text-primary"
                            >
                                + {action.label}
                            </button>
                        ))}
                    </div>
                </div>

                {dialog !== null && (
                    <DayItemDialog
                        open
                        onOpenChange={(open) => {
                            if (!open) {
                                setDialog(null);
                            }
                        }}
                        date={day.date}
                        items={day.items}
                        item={dialog.item}
                        initialKind={dialog.kind}
                        reloadOnly={DAY_WRITE_PROPS}
                    />
                )}
            </SheetContent>
        </Sheet>
    );
}
