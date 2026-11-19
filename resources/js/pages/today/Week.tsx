import { Head, router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import DayItemDialog from '@/components/today/DayItemDialog';
import ProjectCards from '@/components/today/ProjectCards';
import TaskFilterBar from '@/components/today/TaskFilterBar';
import WeekPattern from '@/components/today/WeekPattern';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { csrfHeaders } from '@/lib/csrf';
import type { ActiveFilters, FilterOption, PlanRule, TaskRow, WeekdayPattern } from '@/types/today';

interface Props {
    pool: TaskRow[];
    overloaded: boolean;
    candidates: TaskRow[];
    projects: FilterOption[];
    availableTags: string[];
    filters: ActiveFilters;
    limit: number;
    hasMoreCandidates: boolean;
    weekdays: WeekdayPattern[];
    rules: PlanRule[];
}

const NO_FILTER_MATCHES = 'No hay tareas que coincidan con los filtros.';
const FIELD_LABEL_CLASS = 'text-[10px] font-black uppercase tracking-widest text-muted-foreground';

/** Fecha local en `Y-m-d`, sin pasar por UTC. */
function todayIso(): string {
    const now = new Date();

    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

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

export default function Week({
    pool,
    overloaded,
    candidates,
    projects,
    availableTags,
    filters,
    limit,
    hasMoreCandidates,
    weekdays,
    rules,
}: Props) {
    const [q, setQ] = useState('');
    const [res, setRes] = useState<TaskRow[]>([]);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const [dayDate, setDayDate] = useState(todayIso);
    const [dayDialogOpen, setDayDialogOpen] = useState(false);

    // Clave derivada de filters: cambia cuando cambia un filtro, así el efecto de búsqueda
    // re-fetchea (el server aplica los filtros recordados en /today/week/search) y sirve
    // como cache-buster para no reusar la respuesta HTTP de filtros anteriores.
    const filtersKey = JSON.stringify(filters);

    useEffect(() => {
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(async () => {
            if (!q.trim()) {
                setRes([]);
                return;
            }
            const url = `/today/week/search?q=${encodeURIComponent(q)}&f=${encodeURIComponent(filtersKey)}`;
            const r = await fetch(url, { headers: csrfHeaders() });
            if (r.ok) setRes(await r.json());
        }, 300);
        return () => {
            if (timer.current) clearTimeout(timer.current);
        };
    }, [q, filtersKey]);

    const add = async (taskId: number) => {
        await fetch('/today/week', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...csrfHeaders() },
            body: JSON.stringify({ tarea_id: taskId }),
        });
        setQ('');
        setRes([]);
        router.reload({ only: ['pool', 'overloaded', 'candidates', 'limit', 'hasMoreCandidates'] });
    };

    const applyFilters = (next: ActiveFilters) => {
        const cleaned = cleanFilters(next);
        // El limit no se persiste en memoria server, pero sí se preserva en el GET para que
        // una lista expandida no colapse a 20 al ajustar un filtro.
        const limitParam = limit > 20 ? { limit } : {};
        // Sin claves activas hay que mandar cleared=1: si mandamos params vacíos, el server
        // relee su memoria y los filtros viejos reaparecerían.
        router.get(
            '/today/week',
            Object.keys(cleaned).length > 0 ? { ...cleaned, ...limitParam } : { cleared: 1, ...limitParam },
            { preserveState: true, replace: true },
        );
    };

    const clearFilters = () => {
        router.get('/today/week', { cleared: 1 }, { preserveState: true, replace: true });
    };

    const showMore = () => {
        router.get('/today/week', { ...cleanFilters(filters), limit: limit + 20 }, { preserveState: true, replace: true });
    };

    const hasActiveFilters = Object.keys(filters).length > 0;
    const searching = q.trim() !== '';
    const pendingTasks = searching ? res : candidates;

    const renderPoolRow = (task: TaskRow) => (
        <div className="flex items-center justify-between gap-2 px-3 py-2">
            <span className="min-w-0 flex-1 truncate text-sm font-bold text-foreground">{task.title}</span>
            <Button
                size="sm"
                variant="ghost"
                onClick={() => router.delete(`/today/week/${task.id}`, { only: ['pool', 'overloaded', 'candidates', 'limit', 'hasMoreCandidates'] })}
            >
                Sacar
            </Button>
        </div>
    );

    const renderAddRow = (task: TaskRow) => (
        <div className="flex items-center justify-between gap-2 px-3 py-2">
            <span className="min-w-0 flex-1 truncate text-sm text-foreground">{task.title}</span>
            <Button size="sm" onClick={() => add(task.id)}>Agregar</Button>
        </div>
    );

    return (
        <>
            <Head title="Semana" />
            <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4">
                <section className="flex flex-col gap-3">
                    <h2 className="text-xl font-black text-white">Patrón semanal</h2>
                    <WeekPattern weekdays={weekdays} rules={rules} />
                </section>

                <section className="flex flex-col gap-4 border-t border-border pt-6">
                    <h2 className="text-xl font-black text-white">Pool semanal</h2>
                    <TaskFilterBar
                        filters={filters}
                        projects={projects}
                        tags={availableTags}
                        onChange={applyFilters}
                        onClear={clearFilters}
                    />
                    {overloaded && <p className="text-sm text-muted-foreground">El pool funciona con 5-7. ¿Sacamos alguna?</p>}
                    {pool.length === 0 && hasActiveFilters && <p className="text-sm text-muted-foreground">{NO_FILTER_MATCHES}</p>}
                    {pool.length > 0 && <ProjectCards items={pool} renderRow={renderPoolRow} showCount collapsible order="count" />}
                    <div className="flex gap-2">
                        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar en backlog…" className="bg-card border-border" />
                    </div>
                    <h3 className="text-sm font-black text-foreground">Pendientes para agregar</h3>
                    {!searching && candidates.length === 0 && (
                        <p className="text-sm text-muted-foreground">
                            {hasActiveFilters ? NO_FILTER_MATCHES : 'No hay pendientes para agregar.'}
                        </p>
                    )}
                    {searching && res.length === 0 && hasActiveFilters && (
                        <p className="text-sm text-muted-foreground">{NO_FILTER_MATCHES}</p>
                    )}
                    {pendingTasks.length > 0 && <ProjectCards items={pendingTasks} renderRow={renderAddRow} showCount collapsible order="count" />}
                    {hasMoreCandidates && limit < 100 && !searching && <Button variant="outline" onClick={showMore}>Mostrar más</Button>}
                </section>

                <section className="flex flex-wrap items-end gap-3 border-t border-border pt-6">
                    <label htmlFor="week-day-date" className="flex flex-col gap-1.5">
                        <span className={FIELD_LABEL_CLASS}>Agregar a un día</span>
                        <Input
                            id="week-day-date"
                            type="date"
                            value={dayDate}
                            onChange={(e) => setDayDate(e.target.value)}
                            className="h-11 w-44 border-border bg-background"
                        />
                    </label>
                    <button
                        type="button"
                        onClick={() => setDayDialogOpen(true)}
                        disabled={dayDate === ''}
                        className="h-11 rounded-lg border border-border bg-background px-4 text-xs font-black text-foreground transition hover:border-primary/60 hover:text-primary disabled:opacity-40"
                    >
                        Elegir tarea
                    </button>
                </section>

                {dayDialogOpen && (
                    <DayItemDialog
                        open
                        onOpenChange={(open) => {
                            if (!open) {
                                setDayDialogOpen(false);
                            }
                        }}
                        date={dayDate}
                        items={[]}
                        item={null}
                        initialKind="task"
                        reloadOnly={null}
                    />
                )}
            </div>
        </>
    );
}
