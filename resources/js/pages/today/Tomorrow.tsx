import { Head, router } from '@inertiajs/react';
import { useState } from 'react';
import DayItemDialog from '@/components/today/DayItemDialog';
import DaySequence from '@/components/today/DaySequence';
import ProjectCards from '@/components/today/ProjectCards';
import RulePreviewList from '@/components/today/RulePreviewList';
import TaskFilterBar from '@/components/today/TaskFilterBar';
import { Button } from '@/components/ui/button';
import { csrfHeaders } from '@/lib/csrf';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import type {
    ActiveFilters,
    DayPayload,
    DayPreview,
    FilterOption,
    PlanItem,
    PlanItemKind,
    TaskRow,
    TaskSearchResult,
} from '@/types/today';

const TARGETS: { value: 'today' | 'tomorrow'; labelKey: TranslationKey }[] = [
    { value: 'today', labelKey: 'today.common.today' },
    { value: 'tomorrow', labelKey: 'today.common.tomorrow' },
];

const ADD_ACTIONS: { kind: PlanItemKind; labelKey: TranslationKey }[] = [
    { kind: 'task', labelKey: 'today.kind.task' },
    { kind: 'obligation', labelKey: 'today.kind.obligation' },
    { kind: 'media', labelKey: 'today.kind.media' },
];

interface PendingYesterday {
    id: number;
    title: string;
}

/** Se evalúa en cada request: la cookie XSRF rota en cada respuesta. */
const jsonHeaders = () => ({
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...csrfHeaders(),
});

/** Quita claves undefined o vacías para no mandar params de filtro inútiles. */
function cleanFilters(params: ActiveFilters): Record<string, string | number> {
    const cleaned: Record<string, string | number> = {};
    (Object.keys(params) as (keyof ActiveFilters)[]).forEach((key) => {
        const value = params[key];
        if (value !== undefined && value !== '') {
            cleaned[key] = value;
        }
    });
    return cleaned;
}

interface Props {
    fecha: string;
    target: 'today' | 'tomorrow';
    preview: DayPreview;
    pool: TaskRow[];
    pendientesAyer: PendingYesterday[];
    dia: DayPayload | null;
    projects: FilterOption[];
    availableTags: string[];
    filters: ActiveFilters;
}

/**
 * Vista de un día futuro (por defecto mañana): lo que el patrón va a generar,
 * los ítems sueltos ya guardados para esa fecha y los pendientes de ayer.
 * No hay selección múltiple ni guardado masivo: cada ítem se crea suelto.
 */
export default function Tomorrow({
    fecha,
    target,
    preview,
    pool,
    pendientesAyer,
    dia,
    projects,
    availableTags,
    filters,
}: Props) {
    const { t, locale } = useTranslation();
    const items = dia?.items ?? [];
    const [dialog, setDialog] = useState<{
        kind: PlanItemKind;
        item: PlanItem | null;
        task: TaskSearchResult | null;
        anchor: string;
    } | null>(null);

    const refresh = () => router.reload({ only: ['dia', 'pendientesAyer'] });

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
        await refresh();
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

    const openCreate = (
        kind: PlanItemKind,
        task: TaskSearchResult | null = null,
        anchor = 'no_anchor',
    ) => {
        setDialog({ kind, item: null, task, anchor });
    };

    /** Cambiar de día remonta el planner (sin preserveState). */
    const cambiarTarget = (next: 'today' | 'tomorrow') => {
        if (next === target) {
            return;
        }
        router.get('/today/tomorrow', { target: next });
    };

    const applyFilters = (next: ActiveFilters) => {
        const cleaned = cleanFilters(next);
        // Sin claves activas hay que mandar cleared=1: si mandamos params vacíos, el server
        // relee su memoria y los filtros viejos reaparecerían.
        router.get(
            '/today/tomorrow',
            Object.keys(cleaned).length > 0 ? cleaned : { cleared: 1 },
            { preserveState: true, replace: true },
        );
    };

    const clearFilters = () => {
        router.get(
            '/today/tomorrow',
            { cleared: 1 },
            { preserveState: true, replace: true },
        );
    };

    const hasActiveFilters = Object.keys(filters).length > 0;

    const fechaLarga = new Date(`${fecha}T00:00:00`).toLocaleDateString(
        locale === 'en' ? 'en-US' : 'es-ES',
        {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
        },
    );

    const renderPoolRow = (task: TaskRow) => (
        <div className="flex items-center justify-between gap-2 px-3 py-2">
            <span className="min-w-0 flex-1 truncate text-sm font-bold text-foreground">
                {task.title}
            </span>
            <Button
                size="sm"
                variant="ghost"
                className="h-11"
                onClick={() => openCreate('task', task)}
            >
                {t('today.common.add')}
            </Button>
        </div>
    );

    return (
        <>
            <Head
                title={t(
                    target === 'today'
                        ? 'today.common.today'
                        : 'today.common.tomorrow',
                )}
            />
            <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 md:p-6">
                <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
                    <div className="flex flex-col gap-1">
                        <h2 className="text-xl font-black tracking-tight text-foreground">
                            {t(
                                target === 'today'
                                    ? 'today.common.today'
                                    : 'today.common.tomorrow',
                            )}
                        </h2>
                        <span className="text-xs font-bold tracking-widest text-muted-foreground uppercase">
                            {fechaLarga}
                        </span>
                    </div>
                    <div
                        className="flex gap-2"
                        role="group"
                        aria-label={t('today.tomorrow.planDayAria')}
                    >
                        {TARGETS.map((option) => (
                            <Button
                                key={option.value}
                                size="sm"
                                variant={
                                    target === option.value
                                        ? 'default'
                                        : 'outline'
                                }
                                aria-pressed={target === option.value}
                                onClick={() => cambiarTarget(option.value)}
                                className="h-11"
                            >
                                {t(option.labelKey)}
                            </Button>
                        ))}
                    </div>
                </header>

                <RulePreviewList rules={preview.rules} />

                {pendientesAyer.length > 0 && (
                    <section className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
                        <p className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                            {t('today.tomorrow.yesterdayPending')}
                        </p>
                        {pendientesAyer.map((pending) => (
                            <div
                                key={pending.id}
                                className="flex flex-wrap items-center justify-between gap-2"
                            >
                                <span className="min-w-0 flex-1 truncate text-sm font-bold text-foreground">
                                    {pending.title}
                                </span>
                                <div className="flex shrink-0 gap-2">
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        className="h-11"
                                        onClick={() =>
                                            router.post(
                                                `/today/tomorrow/${pending.id}/put-today`,
                                                {},
                                                { preserveScroll: true },
                                            )
                                        }
                                    >
                                        {t('today.tomorrow.putToday')}
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        className="h-11"
                                        onClick={() =>
                                            router.post(
                                                `/today/items/${pending.id}/skip`,
                                                {},
                                                { preserveScroll: true },
                                            )
                                        }
                                    >
                                        {t('today.tomorrow.release')}
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </section>
                )}

                <section className="flex flex-col gap-3">
                    <h3 className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                        {t('today.tomorrow.looseItems')}
                    </h3>

                    <DaySequence
                        items={items}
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
                        onEdit={(item) =>
                            setDialog({
                                kind: item.kind,
                                item,
                                task: null,
                                anchor: item.anchor,
                            })
                        }
                        onDelete={removeItem}
                        onMove={(item, direction) =>
                            void send(`/today/items/${item.id}/move`, 'PATCH', {
                                direction,
                            })
                        }
                        onAddAtAnchor={(anchor) =>
                            openCreate('obligation', null, anchor)
                        }
                        emptyMessage={t('today.tomorrow.noLooseItems')}
                    />

                    <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                        {ADD_ACTIONS.map((action) => (
                            <button
                                key={action.kind}
                                type="button"
                                onClick={() => openCreate(action.kind)}
                                className="flex h-11 items-center rounded-lg border border-border bg-background px-3 text-xs font-black text-foreground transition hover:border-primary/60 hover:text-primary"
                            >
                                + {t(action.labelKey)}
                            </button>
                        ))}
                    </div>
                </section>

                <section className="flex flex-col gap-4 border-t border-border pt-6">
                    <h3 className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                        {t('today.tomorrow.weekTasks')}
                    </h3>
                    <TaskFilterBar
                        filters={filters}
                        projects={projects}
                        tags={availableTags}
                        onChange={applyFilters}
                        onClear={clearFilters}
                    />

                    {pool.length === 0 && (
                        <p className="text-sm text-muted-foreground">
                            {hasActiveFilters
                                ? t('today.filter.noMatches')
                                : t('today.tomorrow.noWeekTasks')}
                        </p>
                    )}
                    {pool.length > 0 && (
                        <ProjectCards
                            items={pool}
                            renderRow={renderPoolRow}
                            showCount
                            collapsible
                            order="count"
                        />
                    )}
                </section>

                {dialog && (
                    <DayItemDialog
                        open
                        onOpenChange={(open) => {
                            if (!open) {
                                setDialog(null);
                            }
                        }}
                        date={fecha}
                        items={items}
                        item={dialog.item}
                        initialKind={dialog.kind}
                        initialAnchor={dialog.anchor}
                        initialTask={dialog.task}
                        reloadOnly={['dia']}
                    />
                )}
            </div>
        </>
    );
}
