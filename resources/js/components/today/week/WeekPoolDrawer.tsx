import { router } from '@inertiajs/react';
import { X } from 'lucide-react';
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
import { useIsMobile } from '@/hooks/use-mobile';
import { csrfHeaders } from '@/lib/csrf';
import { firstErrorMessage } from '@/lib/first-error-message';
import type {
    ActiveFilters,
    FilterOption,
    TaskRow,
    WeekPoolTask,
} from '@/types/today';
import { captureWeekTaskFocus, restoreWeekTaskFocus } from './weekPoolFocus';
import { reloadWeekBoard, removeFromWeekPool } from './weekSchedule';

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
    const [searchFailed, setSearchFailed] = useState(false);
    /** Reintento de búsqueda: cambia la dependencia del efecto sin tocar `q`. */
    const [searchNonce, setSearchNonce] = useState(0);
    const [announcement, setAnnouncement] = useState('');
    const [error, setError] = useState<string | null>(null);
    /**
     * Última acción fallida (agregar o sacar): permite reintentarla con los
     * mismos argumentos desde el aviso.
     */
    const [failure, setFailure] = useState<
        | { kind: 'add'; task: TaskRow }
        | { kind: 'remove'; task: WeekPoolTask }
        | null
    >(null);
    const [addingId, setAddingId] = useState<number | null>(null);
    const [removingId, setRemovingId] = useState<number | null>(null);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const poolSectionRef = useRef<HTMLElement>(null);
    const candidatesSectionRef = useRef<HTMLElement>(null);
    // En el teléfono el drawer entra desde abajo, como una hoja.
    const isMobile = useIsMobile();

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

                const data = (await response.json()) as TaskRow[];

                setResults(data);
                setSearchFailed(false);
                setAnnouncement(
                    data.length === 0
                        ? `Sin resultados para «${q.trim()}».`
                        : `${data.length} ${data.length === 1 ? 'resultado' : 'resultados'} para «${q.trim()}».`,
                );
            } catch {
                if (!controller.signal.aborted) {
                    setResults([]);
                    setSearchFailed(true);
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
    }, [q, filtersKey, open, searchNonce]);

    const handleOpenChange = (next: boolean) => {
        if (!next) {
            setQ('');
            setResults([]);
            setSearching(false);
            setSearchFailed(false);
            setAnnouncement('');
            setError(null);
            setFailure(null);
            setRemovingId(null);
        }

        onOpenChange(next);
    };

    const search = (value: string) => {
        setQ(value);
        setResults([]);
        setSearching(value.trim() !== '');
        setSearchFailed(false);
        setAnnouncement('');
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
        setSearchFailed(false);
        setAnnouncement('');

        router.get('/today/week', params, {
            preserveState: true,
            replace: true,
        });
    };

    const clearFilters = () => {
        setResults([]);
        setSearching(q.trim() !== '');
        setSearchFailed(false);
        setAnnouncement('');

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

    const hasActiveFilters = Object.keys(filters).length > 0;
    const searchingTerm = q.trim() !== '';
    const visibleCandidates = searchingTerm ? results : candidates;

    const addToPool = async (task: TaskRow) => {
        setAddingId(task.id);
        setError(null);
        setFailure(null);
        setAnnouncement('');

        // La fila desaparece de candidatas tras el reload: guardamos su vecina
        // para devolver el foco sin saltar al inicio del drawer.
        const snapshot = captureWeekTaskFocus(
            candidatesSectionRef.current,
            task.id,
        );
        const wasInCandidates = candidates.some(
            (candidate) => candidate.id === task.id,
        );
        // Si había más páginas, el server rellena el hueco y el total visible
        // no cambia; si no, la lista pierde una fila.
        const remainingCandidates = Math.max(
            0,
            candidates.length - (wasInCandidates && !hasMoreCandidates ? 1 : 0),
        );

        try {
            const response = await fetch('/today/week', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    ...csrfHeaders(),
                },
                body: JSON.stringify({ tarea_id: task.id }),
                redirect: 'manual',
            });

            if (response.status >= 400) {
                // El 302 de `back()` no es un fallo: con `redirect: 'manual'`
                // solo un 4xx/5xx describe un rechazo real, y su mensaje es
                // mejor que el genérico.
                setError(
                    await firstErrorMessage(
                        response,
                        'No se pudo agregar la tarea. Inténtalo de nuevo.',
                    ),
                );
                setFailure({ kind: 'add', task });

                return;
            }

            setQ('');
            setResults([]);
            setSearching(false);
            setSearchFailed(false);

            await reloadWeekBoard();

            restoreWeekTaskFocus(
                snapshot,
                candidatesSectionRef.current,
                () =>
                    document.getElementById('week-drawer-candidates-title') ??
                    document.getElementById('week-pool-search'),
            );

            setAnnouncement(
                `«${task.title}» agregada al pool. Quedan ${remainingCandidates} candidatas visibles.`,
            );
        } catch {
            setError('No se pudo agregar la tarea. Inténtalo de nuevo.');
            setFailure({ kind: 'add', task });
        } finally {
            setAddingId(null);
        }
    };

    const removeTask = async (task: WeekPoolTask) => {
        setRemovingId(task.id);
        setError(null);
        setFailure(null);
        setAnnouncement('');

        const snapshot = captureWeekTaskFocus(poolSectionRef.current, task.id);

        // La tarea sale del pool y pasa a candidatas: si hay una búsqueda
        // activa, conviene volver a la lista de pendientes.
        if (searchingTerm) {
            setQ('');
            setResults([]);
            setSearching(false);
            setSearchFailed(false);
        }

        const removed = await removeFromWeekPool(task.id);

        if (!removed) {
            setError('No se pudo sacar la tarea. Inténtalo de nuevo.');
            setFailure({ kind: 'remove', task });
            setRemovingId(null);

            return;
        }

        restoreWeekTaskFocus(
            snapshot,
            poolSectionRef.current,
            () =>
                document.getElementById('week-drawer-pool-title') ??
                document.getElementById('week-drawer-candidates-title') ??
                document.getElementById('week-pool-search'),
        );

        setAnnouncement(
            `«${task.title}» sacada del pool. Quedan ${Math.max(0, pool.length - 1)} tareas en el pool.`,
        );
        setRemovingId(null);
    };

    /** Repite la última acción fallida con los mismos argumentos. */
    const retryFailure = () => {
        if (failure === null) {
            return;
        }

        if (failure.kind === 'add') {
            void addToPool(failure.task);

            return;
        }

        void removeTask(failure.task);
    };

    const renderPoolRow = (task: WeekPoolTask) => (
        <div
            data-week-task={task.id}
            tabIndex={-1}
            aria-busy={removingId === task.id}
            className="flex items-center justify-between gap-2 rounded-md px-3 py-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
            <span className="min-w-0 flex-1 truncate text-sm font-bold text-foreground">
                {task.title}
            </span>
            <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => void removeTask(task)}
                disabled={removingId !== null}
                aria-label={`Sacar ${task.title} del pool`}
            >
                {removingId === task.id ? 'Sacando…' : 'Sacar'}
            </Button>
        </div>
    );

    const renderAddRow = (task: TaskRow) => (
        <div
            data-week-task={task.id}
            tabIndex={-1}
            aria-busy={addingId === task.id}
            className="flex items-center justify-between gap-2 rounded-md px-3 py-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
            <span className="min-w-0 flex-1 truncate text-sm text-foreground">
                {task.title}
            </span>
            <Button
                type="button"
                size="sm"
                onClick={() => void addToPool(task)}
                disabled={addingId !== null}
                aria-label={`Agregar ${task.title} al pool`}
            >
                {addingId === task.id ? 'Agregando…' : 'Agregar'}
            </Button>
        </div>
    );

    return (
        <Sheet open={open} onOpenChange={handleOpenChange}>
            <SheetContent
                side={isMobile ? 'bottom' : 'right'}
                className={
                    isMobile
                        ? 'h-[85dvh] max-h-[85dvh] w-full gap-0 rounded-t-2xl border-t border-border bg-background p-0'
                        : 'w-full gap-0 border-border bg-background p-0 sm:max-w-md'
                }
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
                        <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-2 py-1.5">
                            {/* `alert` solo en el texto: envolver los botones
                                haría que se anunciara el aviso completo. */}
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
                                    disabled={
                                        addingId !== null || removingId !== null
                                    }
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

                    <p className="sr-only" role="status" aria-live="polite">
                        {announcement}
                    </p>

                    {pool.length > 0 && (
                        <section
                            ref={poolSectionRef}
                            aria-labelledby="week-drawer-pool-title"
                            className="flex flex-col gap-2"
                        >
                            <div className="flex items-baseline justify-between gap-2">
                                <h3
                                    id="week-drawer-pool-title"
                                    tabIndex={-1}
                                    className={`${FIELD_LABEL_CLASS} focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none`}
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
                        ref={candidatesSectionRef}
                        aria-labelledby="week-drawer-candidates-title"
                        aria-busy={searching}
                        className="flex flex-col gap-2"
                    >
                        <div className="flex items-baseline justify-between gap-2">
                            <h3
                                id="week-drawer-candidates-title"
                                tabIndex={-1}
                                className={`${FIELD_LABEL_CLASS} focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none`}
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

                        {!searching && searchFailed && (
                            <div className="flex flex-col gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-2 py-2">
                                <p
                                    role="alert"
                                    className="text-[11px] font-bold text-foreground"
                                >
                                    No se pudo buscar. Probá de nuevo.
                                </p>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                        setSearchFailed(false);
                                        setSearching(q.trim() !== '');
                                        setAnnouncement('');
                                        setSearchNonce((nonce) => nonce + 1);
                                    }}
                                    className="h-11 self-start border-border"
                                >
                                    Reintentar
                                </Button>
                            </div>
                        )}

                        {!searching &&
                            !searchFailed &&
                            visibleCandidates.length === 0 && (
                                <div className="flex flex-col items-start gap-2 rounded-lg border border-dashed border-border px-3 py-3">
                                    <p className="text-sm text-muted-foreground">
                                        {searchingTerm
                                            ? hasActiveFilters
                                                ? NO_FILTER_MATCHES
                                                : 'No hay tareas que coincidan con la búsqueda.'
                                            : hasActiveFilters
                                              ? NO_FILTER_MATCHES
                                              : 'No hay pendientes para agregar.'}
                                    </p>
                                    <div className="flex flex-wrap gap-2">
                                        {searchingTerm && (
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() => search('')}
                                                className="h-11 border-border"
                                            >
                                                Limpiar búsqueda
                                            </Button>
                                        )}
                                        {hasActiveFilters && (
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={clearFilters}
                                                className="h-11 border-border"
                                            >
                                                Limpiar filtros
                                            </Button>
                                        )}
                                        {!searchingTerm &&
                                            !hasActiveFilters && (
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() =>
                                                        handleOpenChange(false)
                                                    }
                                                    className="h-11 border-border"
                                                >
                                                    Cerrar
                                                </Button>
                                            )}
                                    </div>
                                </div>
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
