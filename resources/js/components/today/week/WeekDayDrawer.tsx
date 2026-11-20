import { router } from '@inertiajs/react';
import { X } from 'lucide-react';
import { useRef, useState } from 'react';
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
import { DAY_DIALOG_WRITE_PROPS, DAY_WRITE_PROPS } from './weekSchedule';

const ADD_ACTIONS: { kind: PlanItemKind; label: string }[] = [
    { kind: 'task', label: 'Tarea' },
    { kind: 'obligation', label: 'Obligación' },
    { kind: 'media', label: 'Media' },
];

const GENERIC_ERROR = 'No se pudo guardar el cambio. Probá de nuevo.';

/** Se evalúa en cada request: la cookie XSRF rota en cada respuesta. */
const jsonHeaders = () => ({
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...csrfHeaders(),
});

/**
 * Los endpoints responden `back()` (302 HTML), así que `response.ok` siempre es
 * falso con `redirect: 'manual'`: solo un 4xx/5xx es un fallo real. En ese caso
 * el primer mensaje de validación del server es más útil que el genérico.
 */
async function readWriteError(response: Response): Promise<string> {
    try {
        const payload = (await response.json()) as {
            message?: string;
            errors?: Record<string, string[] | string>;
        };

        for (const value of Object.values(payload.errors ?? {})) {
            const message = Array.isArray(value) ? value[0] : value;

            if (typeof message === 'string' && message !== '') {
                return message;
            }
        }

        if (typeof payload.message === 'string' && payload.message !== '') {
            return payload.message;
        }
    } catch {
        // Respuesta HTML (419/500): queda el mensaje genérico.
    }

    return GENERIC_ERROR;
}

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
        anchor: string;
    } | null>(null);
    const [error, setError] = useState<string | null>(null);
    /**
     * Última escritura fallida: el aviso ofrece "Reintentar" con los mismos
     * argumentos, así el usuario no tiene que rehacer la acción a mano.
     */
    const [failure, setFailure] = useState<{
        url: string;
        method: 'POST' | 'PATCH' | 'DELETE';
        body?: Record<string, unknown>;
    } | null>(null);
    const [busy, setBusy] = useState(false);
    // El ref corta el doble envío en el mismo tick; el estado pinta `aria-busy`.
    const inFlight = useRef(false);
    const headingRef = useRef<HTMLHeadingElement>(null);
    const returnFocusRef = useRef<HTMLElement | null>(null);

    const fecha = new Date(`${day.date}T00:00:00`).toLocaleDateString('es-ES', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
    });

    // `load.items` es lo que muestra la columna (ítems + previsiones): el
    // encabezado no puede decir "0 ítems" si el tablero pinta una plantilla.
    const templateCount = day.preview.length;
    const itemCount = Math.max(0, day.load.items - templateCount);
    const itemLabel = `${itemCount} ${itemCount === 1 ? 'ítem' : 'ítems'}`;
    const countLabel =
        templateCount === 0
            ? itemLabel
            : `${itemLabel} · ${templateCount} en plantilla`;
    const emptyMessage =
        templateCount === 0
            ? 'No hay nada planificado para este día.'
            : `Todavía no hay ítems cargados; la plantilla ${
                  templateCount === 1
                      ? 'suma 1 regla'
                      : `suma ${templateCount} reglas`
              } para este día.`;

    const focusHeading = () => {
        requestAnimationFrame(() => headingRef.current?.focus());
    };

    const refresh = () =>
        new Promise<void>((resolve) => {
            router.reload({
                only: DAY_WRITE_PROPS,
                onFinish: () => resolve(),
            });
        });

    const send = async (
        url: string,
        method: 'POST' | 'PATCH' | 'DELETE',
        body?: Record<string, unknown>,
    ): Promise<boolean> => {
        if (inFlight.current) {
            return false;
        }

        inFlight.current = true;
        setBusy(true);
        setError(null);
        setFailure(null);

        try {
            const response = await fetch(url, {
                method,
                headers: jsonHeaders(),
                body: body === undefined ? undefined : JSON.stringify(body),
                redirect: 'manual',
            });

            if (response.status >= 400) {
                setError(await readWriteError(response));
                setFailure({ url, method, body });

                return false;
            }

            await refresh();

            return true;
        } catch {
            setError(GENERIC_ERROR);
            setFailure({ url, method, body });

            return false;
        } finally {
            inFlight.current = false;
            setBusy(false);
        }
    };

    /** Repite la última escritura fallida; al salir bien, el foco va al día. */
    const retryFailure = () => {
        if (failure === null) {
            return;
        }

        const { url, method, body } = failure;

        void send(url, method, body).then((ok) => {
            if (ok) {
                focusHeading();
            }
        });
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
        if (inFlight.current || !window.confirm(`¿Eliminar "${item.title}"?`)) {
            return;
        }

        // La fila (y su botón) desaparece con el reload: el foco cae al
        // encabezado del día, que sigue en el drawer.
        void send(`/today/items/${item.id}`, 'DELETE').then((ok) => {
            if (ok) {
                focusHeading();
            }
        });
    };

    const openDialog = (kind: PlanItemKind, item: PlanItem | null, anchor = 'no_anchor') => {
        returnFocusRef.current =
            document.activeElement instanceof HTMLElement
                ? document.activeElement
                : null;
        setDialog({ kind, item, anchor });
    };

    const closeDialog = () => {
        const target = returnFocusRef.current;

        returnFocusRef.current = null;
        setDialog(null);

        // El diálogo no tiene trigger propio: devolvemos el foco al control que
        // lo abrió, o al encabezado si ese control ya no existe (alta desde el
        // estado vacío, ítem reemplazado por el reload).
        requestAnimationFrame(() => {
            if (target !== null && target.isConnected) {
                target.focus();

                return;
            }

            headingRef.current?.focus();
        });
    };

    const handleOpenChange = (open: boolean) => {
        if (!open) {
            setDialog(null);
            setError(null);
            returnFocusRef.current = null;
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
                        <SheetTitle
                            ref={headingRef}
                            tabIndex={-1}
                            className="text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                        >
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

                <div
                    aria-busy={busy}
                    className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4"
                >
                    {error !== null && (
                        <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-2 py-1.5">
                            {/* El `alert` va en el texto: si envolviera los
                                botones, el lector anunciaría el aviso entero. */}
                            <p
                                role="alert"
                                className="min-w-0 flex-1 text-[11px] font-bold text-foreground"
                            >
                                {error}
                            </p>
                            {failure !== null && (
                                <button
                                    type="button"
                                    onClick={retryFailure}
                                    disabled={busy}
                                    className="flex h-11 shrink-0 items-center rounded-md border border-border bg-background px-2.5 text-[10px] font-black text-foreground transition hover:border-primary/60 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50 motion-reduce:transition-none"
                                >
                                    Reintentar
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => {
                                    setError(null);
                                    setFailure(null);
                                }}
                                aria-label="Descartar el error"
                                className="flex h-11 w-11 shrink-0 items-center justify-center rounded text-muted-foreground transition hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none"
                            >
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                        </div>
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
                        onEdit={(item) => openDialog(item.kind, item, item.anchor)}
                        onDelete={removeItem}
                        onMove={(item, direction) =>
                            void send(`/today/items/${item.id}/move`, 'PATCH', {
                                direction,
                            })
                        }
                        onAddAtAnchor={(anchor) =>
                            openDialog('obligation', null, anchor)
                        }
                        emptyMessage={emptyMessage}
                    />

                    <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                        {ADD_ACTIONS.map((action) => (
                            <button
                                key={action.kind}
                                type="button"
                                onClick={() => openDialog(action.kind, null)}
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
                                closeDialog();
                            }
                        }}
                        date={day.date}
                        items={day.items}
                        item={dialog.item}
                        initialKind={dialog.kind}
                        initialAnchor={dialog.anchor}
                        reloadOnly={DAY_DIALOG_WRITE_PROPS}
                    />
                )}
            </SheetContent>
        </Sheet>
    );
}
