import { router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import ProjectCards from '@/components/today/ProjectCards';
import TaskFilterBar from '@/components/today/TaskFilterBar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet';
import { csrfHeaders } from '@/lib/csrf';
import type {
    ActiveFilters,
    FilterOption,
    TaskRow,
    WeekPoolTask,
} from '@/types/today';

/**
 * Props de Inertia que cambian cuando una tarea entra o sale del pool. Se
 * recargan tanto desde el drawer como desde el rail.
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

        router.reload({ only: [...WEEK_BOARD_WRITE_PROPS] });

        return true;
    } catch {
        return false;
    }
}

const NO_FILTER_MATCHES = 'No hay tareas que coincidan con los filtros.';
const FIELD_LABEL_CLASS =
    'text-[10px] font-black uppercase tracking-widest text-muted-foreground';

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
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** Lunes de la semana mostrada; los filtros no deben volver a "hoy". */
    weekStart: string;
    pool: WeekPoolTask[];
    candidates: TaskRow[];
    projects: FilterOption[];
    tags: string[];
    filters: ActiveFilters;
    limit: number;
    hasMoreCandidates: boolean;
}

/**
 * Drawer "Añadir tareas": filtra el backlog, busca contra
 * `/today/week/search` y mueve tareas dentro y fuera del pool semanal.
 */
export default function WeekPoolDrawer({
    open,
    onOpenChange,
    weekStart,
    pool,
    candidates,
    projects,
    tags,
    filters,
    limit,
    hasMoreCandidates,
}: Props) {
    const [q, setQ] = useState('');
    const [results, setResults] = useState<TaskRow[]>([]);
    const [searching, setSearching] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [addingId, setAddingId] = useState<number | null>(null);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Clave derivada de filters: cambia cuando cambia un filtro y sirve como
    // cache-buster para no reusar la respuesta de filtros anteriores.
    const filtersKey = JSON.stringify(filters);

    useEffect(() => {
        if (timer.current) {
            clearTimeout(timer.current);
        }

        if (!open || q.trim() === '') {
            return;
        }

        const controller = new AbortController();

        timer.current = setTimeout(async () => {
            setSearching(true);

            try {
                const url = `/today/week/search?q=${encodeURIComponent(q)}&f=${encodeURIComponent(filtersKey)}`;
                const response = await fetch(url, {
                    headers: {
                        Accept: 'application/json',
                        ...csrfHeaders(),
                    },
                    signal: controller.signal,
                });

                if (!response.ok) {
                    throw new Error('search failed');
                }

                setResults((await response.json()) as TaskRow[]);
            } catch {
                if (!controller.signal.aborted) {
                    setResults([]);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setSearching(false);
                }
            }
        }, 300);

        return () => {
            controller.abort();
            if (timer.current) {
                clearTimeout(timer.current);
            }
        };
    }, [q, filtersKey, open]);

    const handleOpenChange = (next: boolean) => {
        if (!next) {
            setQ('');
            setResults([]);
            setSearching(false);
            setError(null);
        }

        onOpenChange(next);
    };

    const search = (value: string) => {
        setQ(value);
        setResults([]);
        setSearching(value.trim() !== '');
    };

    const applyFilters = (next: ActiveFilters) => {
        const cleaned = cleanFilters(next);
        // Sin claves activas hay que mandar cleared=1: si mandamos params
        // vacíos, el server relee su memoria y los filtros viejos reaparecen.
        const params: Record<string, string | number> =
            Object.keys(cleaned).length > 0
                ? { ...cleaned, week: weekStart }
                : { cleared: 1, week: weekStart };

        // El limit no se persiste en memoria server, pero sí se preserva en el
        // GET para que una lista expandida no colapse al ajustar un filtro.
        if (limit > 20) {
            params.limit = limit;
        }

        setResults([]);
        setSearching(q.trim() !== '');

        router.get('/today/week', params, {
            preserveState: true,
            replace: true,
        });
    };

    const clearFilters = () => {
        setResults([]);
        setSearching(q.trim() !== '');

        router.get(
            '/today/week',
            { cleared: 1, week: weekStart },
            { preserveState: true, replace: true },
        );
    };

    const showMore = () => {
        router.get(
            '/today/week',
            {
                ...cleanFilters(filters),
                week: weekStart,
                limit: limit + 20,
            },
            { preserveState: true, replace: true },
        );
    };

    const addToPool = async (taskId: number) => {
        setAddingId(taskId);
        setError(null);

        try {
            const response = await fetch('/today/week', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    ...csrfHeaders(),
                },
                body: JSON.stringify({ tarea_id: taskId }),
            });

            if (!response.ok) {
                throw new Error('add failed');
            }

            setQ('');
            setResults([]);
            setSearching(false);
            router.reload({
                only: [...WEEK_BOARD_WRITE_PROPS],
            });
        } catch {
            setError('No se pudo agregar la tarea. Inténtalo de nuevo.');
        } finally {
            setAddingId(null);
        }
    };

    const hasActiveFilters = Object.keys(filters).length > 0;
    const searchingTerm = q.trim() !== '';
    const visibleCandidates = searchingTerm ? results : candidates;

    const removeTask = async (taskId: number) => {
        setError(null);

        // La tarea sale del pool y pasa a candidatas: si hay una búsqueda
        // activa, conviene volver a la lista de pendientes.
        if (searchingTerm) {
            setQ('');
            setResults([]);
            setSearching(false);
        }

        const removed = await removeFromWeekPool(taskId);

        if (!removed) {
            setError('No se pudo sacar la tarea. Inténtalo de nuevo.');
        }
    };

    const renderPoolRow = (task: WeekPoolTask) => (
        <div className="flex items-center justify-between gap-2 px-3 py-2">
            <span className="min-w-0 flex-1 truncate text-sm font-bold text-foreground">
                {task.title}
            </span>
            <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => void removeTask(task.id)}
                aria-label={`Sacar ${task.title} del pool`}
            >
                Sacar
            </Button>
        </div>
    );

    const renderAddRow = (task: TaskRow) => (
        <div className="flex items-center justify-between gap-2 px-3 py-2">
            <span className="min-w-0 flex-1 truncate text-sm text-foreground">
                {task.title}
            </span>
            <Button
                type="button"
                size="sm"
                onClick={() => addToPool(task.id)}
                disabled={addingId === task.id}
                aria-label={`Agregar ${task.title} al pool`}
            >
                {addingId === task.id ? 'Agregando…' : 'Agregar'}
            </Button>
        </div>
    );

    return (
        <Sheet open={open} onOpenChange={handleOpenChange}>
            <SheetContent
                side="right"
                className="w-full gap-0 border-border bg-background p-0 sm:max-w-md"
            >
                <SheetHeader className="border-b border-border p-4 pr-12">
                    <SheetTitle className="text-foreground">
                        Añadir tareas
                    </SheetTitle>
                    <SheetDescription className="text-muted-foreground">
                        Busca en el backlog, filtra por proyecto o etiqueta y
                        agrega tareas al pool de la semana.
                    </SheetDescription>
                </SheetHeader>

                <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
                    <TaskFilterBar
                        filters={filters}
                        projects={projects}
                        tags={tags}
                        onChange={applyFilters}
                        onClear={clearFilters}
                    />

                    <div className="flex flex-col gap-1.5">
                        <label
                            htmlFor="week-pool-search"
                            className={FIELD_LABEL_CLASS}
                        >
                            Buscar
                        </label>
                        <Input
                            id="week-pool-search"
                            type="search"
                            value={q}
                            onChange={(event) => search(event.target.value)}
                            placeholder="Buscar en el backlog…"
                            autoComplete="off"
                            className="border-border bg-card"
                        />
                    </div>

                    {error !== null && (
                        <p
                            role="alert"
                            className="rounded-lg border border-destructive/40 bg-destructive/10 px-2 py-1.5 text-[11px] font-bold text-foreground"
                        >
                            {error}
                        </p>
                    )}

                    {pool.length > 0 && (
                        <section
                            aria-labelledby="week-drawer-pool-title"
                            className="flex flex-col gap-2"
                        >
                            <div className="flex items-baseline justify-between gap-2">
                                <h3
                                    id="week-drawer-pool-title"
                                    className={FIELD_LABEL_CLASS}
                                >
                                    En el pool
                                </h3>
                                <span className="text-[10px] font-bold text-muted-foreground tabular-nums">
                                    {pool.length}
                                </span>
                            </div>
                            <ProjectCards
                                items={pool}
                                renderRow={renderPoolRow}
                                showCount
                                collapsible
                                order="count"
                            />
                        </section>
                    )}

                    <section
                        aria-labelledby="week-drawer-candidates-title"
                        aria-busy={searching}
                        className="flex flex-col gap-2"
                    >
                        <div className="flex items-baseline justify-between gap-2">
                            <h3
                                id="week-drawer-candidates-title"
                                className={FIELD_LABEL_CLASS}
                            >
                                {searchingTerm
                                    ? 'Resultados'
                                    : 'Pendientes para agregar'}
                            </h3>
                            {searching && (
                                <span
                                    role="status"
                                    className="text-[10px] font-bold text-muted-foreground"
                                >
                                    Buscando…
                                </span>
                            )}
                        </div>

                        {!searching && visibleCandidates.length === 0 && (
                            <p className="text-sm text-muted-foreground">
                                {searchingTerm
                                    ? hasActiveFilters
                                        ? NO_FILTER_MATCHES
                                        : 'No hay tareas que coincidan con la búsqueda.'
                                    : hasActiveFilters
                                      ? NO_FILTER_MATCHES
                                      : 'No hay pendientes para agregar.'}
                            </p>
                        )}

                        {visibleCandidates.length > 0 && (
                            <ProjectCards
                                items={visibleCandidates}
                                renderRow={renderAddRow}
                                showCount
                                collapsible
                                order="count"
                            />
                        )}

                        {!searchingTerm && hasMoreCandidates && limit < 100 && (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={showMore}
                                className="self-start border-border"
                            >
                                Mostrar más
                            </Button>
                        )}
                    </section>
                </div>
            </SheetContent>
        </Sheet>
    );
}
