import { router } from '@inertiajs/react';
import { useState } from 'react';
import { csrfHeaders } from '@/lib/csrf';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import type {
    DayPayload,
    PlanItem,
    PlanItemKind,
    RoutinePayload,
} from '@/types/today';
import DayItemDialog from './DayItemDialog';
import DaySequence from './DaySequence';

export interface TodayPanelProps {
    date: string;
    day: DayPayload | null;
    routine: RoutinePayload | null;
}

const ADD_ACTIONS: { kind: PlanItemKind; labelKey: TranslationKey }[] = [
    { kind: 'task', labelKey: 'today.kind.task' },
    { kind: 'obligation', labelKey: 'today.kind.obligation' },
    { kind: 'media', labelKey: 'today.kind.media' },
];

/** Se evalúa en cada request: la cookie XSRF rota en cada respuesta. */
const jsonHeaders = () => ({
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...csrfHeaders(),
});

export default function TodayPanel({ date, day, routine }: TodayPanelProps) {
    const { t, locale } = useTranslation();
    const items = day?.items ?? [];
    const [dialog, setDialog] = useState<{
        kind: PlanItemKind;
        item: PlanItem | null;
        anchor: string;
    } | null>(null);

    const refreshDay = () => router.reload({ only: ['day'] });

    const send = async (
        url: string,
        method: 'POST' | 'PATCH' | 'DELETE',
        body?: Record<string, unknown>,
    ) => {
        await fetch(url, {
            method,
            headers: jsonHeaders(),
            body: body === undefined ? undefined : JSON.stringify(body),
            redirect: 'manual',
        });
        await refreshDay();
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
        if (
            !window.confirm(
                t('today.confirm.deleteItem', { title: item.title }),
            )
        ) {
            return;
        }

        void send(`/today/items/${item.id}`, 'DELETE');
    };

    const fecha = new Date(`${date}T00:00:00`).toLocaleDateString(
        locale === 'en' ? 'en-US' : 'es-ES',
        {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
        },
    );

    return (
        <section className="flex w-full flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-xl sm:p-5">
            <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h2 className="text-lg font-black tracking-tight text-foreground">
                    {t('today.common.today')}
                </h2>
                <span className="text-xs font-bold tracking-widest text-muted-foreground uppercase">
                    {fecha}
                </span>
            </header>

            <DaySequence
                items={items}
                showNow
                onDone={toggleDone}
                onSkip={(item) =>
                    void send(`/today/items/${item.id}/skip`, 'POST', {})
                }
                onRestore={(item) =>
                    void send(`/today/items/${item.id}/restore`, 'POST', {})
                }
                onEdit={(item) =>
                    setDialog({ kind: item.kind, item, anchor: item.anchor })
                }
                onDelete={removeItem}
                onMove={(item, direction) =>
                    void send(`/today/items/${item.id}/move`, 'PATCH', {
                        direction,
                    })
                }
                onAddAtAnchor={(anchor) =>
                    setDialog({ kind: 'obligation', item: null, anchor })
                }
            />

            <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                {ADD_ACTIONS.map((action) => (
                    <button
                        key={action.kind}
                        type="button"
                        onClick={() =>
                            setDialog({
                                kind: action.kind,
                                item: null,
                                anchor: 'no_anchor',
                            })
                        }
                        className="flex h-11 items-center rounded-lg border border-border bg-background px-3 text-xs font-black text-foreground transition hover:border-primary/60 hover:text-primary motion-reduce:transition-none"
                    >
                        + {t(action.labelKey)}
                    </button>
                ))}
            </div>

            {routine && (
                <p className="text-xs text-muted-foreground">
                    {t('today.todayPanel.gym')}{' '}
                    <span className="font-bold text-foreground">
                        {routine.name}
                    </span>
                    {routine.focus ? ` · ${routine.focus}` : ''}
                </p>
            )}

            {dialog && (
                <DayItemDialog
                    open
                    onOpenChange={(open) => {
                        if (!open) {
                            setDialog(null);
                        }
                    }}
                    date={date}
                    items={items}
                    item={dialog.item}
                    initialKind={dialog.kind}
                    initialAnchor={dialog.anchor}
                />
            )}
        </section>
    );
}
