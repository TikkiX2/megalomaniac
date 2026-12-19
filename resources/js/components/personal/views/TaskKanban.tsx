import {
    DndContext,
    DragOverlay,
    KeyboardSensor,
    PointerSensor,
    useDroppable,
    useSensor,
    useSensors,
    type DragStartEvent,
    type DragEndEvent,
} from '@dnd-kit/core';
import {
    SortableContext,
    verticalListSortingStrategy,
    useSortable,
    arrayMove,
    sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { router } from '@inertiajs/react';
import {
    Calendar,
    Check,
    ChevronLeft,
    ChevronRight,
    Clock,
    GripVertical,
    Trash,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { PRIORITY_LABEL_KEYS, enumLabel } from '@/components/personal/labels';
import { boardCollisionDetection } from '@/components/tasks/collisionDetection';
import {
    AddColumnButton,
    ColumnMenu,
    columnDotClass,
} from '@/components/tasks/ColumnManager';
import { yooptaToText } from '@/components/tasks/yoopta';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { csrfHeaders } from '@/lib/csrf';
import { useTranslation } from '@/lib/i18n';
import type { BoardColumn, PersonalTask } from '@/types/personal';
import { move as moveTaskRoute } from '@/actions/App/Http/Controllers/Personal/PersonalTaskController';

const UNKNOWN_COLUMN: BoardColumn = {
    id: -1,
    user_id: 0,
    project_id: null,
    key: '__unknown',
    label: '',
    color: 'slate',
    sort_order: 999,
    is_done: false,
};

const LEGACY_ALIASES: Record<string, number> = {
    Pending: 0,
    'To Do': 0,
    Todo: 0,
    pendiente: 0,
    Pendiente: 0,
    'In Progress': 1,
    in_progress: 1,
    'En Progreso': 1,
    'En progreso': 1,
    Review: 1,
    Done: 2,
    Completada: 2,
    Completed: 2,
    done: 2,
    completada: 2,
};

function resolveColumnKey(status: string, columns: BoardColumn[]): string {
    if (columns.some((column) => column.key === status)) {
        return status;
    }

    const index = LEGACY_ALIASES[status];

    if (index !== undefined && columns[index]) {
        return columns[index].key;
    }

    return UNKNOWN_COLUMN.key;
}

interface Props {
    tasks: PersonalTask[];
    columns: BoardColumn[];
    projectId: number | null;
    onTaskClick?: (task: PersonalTask) => void;
}

function SortableTaskCard({
    task,
    onTaskClick,
    onDelete,
    onMove,
    columns,
    draggingRef,
}: {
    task: PersonalTask;
    onTaskClick?: (task: PersonalTask) => void;
    onDelete: (task: PersonalTask) => void;
    onMove: (task: PersonalTask, newStatus: string) => void;
    columns: BoardColumn[];
    draggingRef: { current: boolean };
}) {
    const { t, locale } = useTranslation();
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({
        id: String(task.id),
        data: { type: 'task', task },
    });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.4 : 1,
    };
    const descriptionText = yooptaToText(task.description);

    const currentKey = resolveColumnKey(task.status, columns);
    const currentIdx = columns.findIndex((column) => column.key === currentKey);
    const prevCol = currentIdx > 0 ? columns[currentIdx - 1] : null;
    const nextCol =
        currentIdx >= 0 && currentIdx < columns.length - 1
            ? columns[currentIdx + 1]
            : null;

    return (
        <Card
            ref={setNodeRef}
            style={style}
            className="group cursor-grab border-border bg-background transition-colors hover:border-primary/30 active:cursor-grabbing"
            {...attributes}
            {...listeners}
            onClick={() => {
                if (!draggingRef.current) {
                    onTaskClick?.(task);
                }
            }}
        >
            <CardContent className="flex flex-col gap-2 p-3">
                <div className="flex items-start gap-2">
                    <span
                        aria-hidden="true"
                        className="mt-0.5 shrink-0 text-muted-foreground/60"
                    >
                        <GripVertical className="h-3.5 w-3.5" />
                    </span>
                    <p className="flex-1 text-sm leading-tight font-semibold">
                        {task.title}
                    </p>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 shrink-0 opacity-0 group-hover:opacity-100"
                        aria-label={t('personal.kanban.deleteTaskAria', {
                            title: task.title,
                        })}
                        onClick={(event) => {
                            event.stopPropagation();
                            onDelete(task);
                        }}
                        onPointerDown={(event) => event.stopPropagation()}
                        onKeyDown={(event) => event.stopPropagation()}
                    >
                        <Trash className="h-3 w-3 text-destructive" />
                    </Button>
                </div>
                {descriptionText !== '' && (
                    <p
                        className="line-clamp-2 text-xs text-muted-foreground"
                        title={descriptionText}
                    >
                        {descriptionText}
                    </p>
                )}
                <div className="flex flex-wrap gap-1">
                    {task.priority && (
                        <Badge variant="outline" className="text-[9px]">
                            {enumLabel(t, PRIORITY_LABEL_KEYS, task.priority)}
                        </Badge>
                    )}
                    {task.project && (
                        <Badge variant="secondary" className="text-[9px]">
                            {task.project.name}
                        </Badge>
                    )}
                </div>
                {(task.due_date || task.estimated_time) && (
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        {task.due_date && (
                            <span className="flex items-center gap-1">
                                <Calendar className="h-3 w-3" />
                                {new Date(task.due_date).toLocaleDateString(
                                    locale === 'en' ? 'en-US' : 'es-ES',
                                )}
                            </span>
                        )}
                        {task.estimated_time && (
                            <span className="flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {task.estimated_time}m
                            </span>
                        )}
                    </div>
                )}
                {task.tags && task.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                        {task.tags.slice(0, 3).map((tag) => (
                            <Badge
                                key={tag}
                                variant="secondary"
                                className="px-1 text-[8px]"
                            >
                                {tag}
                            </Badge>
                        ))}
                    </div>
                )}
                <div className="flex gap-1 pt-1">
                    <Button
                        variant="outline"
                        size="sm"
                        className="h-6 flex-1 text-xs"
                        disabled={!prevCol}
                        onClick={(event) => {
                            event.stopPropagation();
                            if (prevCol) onMove(task, prevCol.key);
                        }}
                        onPointerDown={(event) => event.stopPropagation()}
                        onKeyDown={(event) => event.stopPropagation()}
                    >
                        <ChevronLeft className="mr-1 h-3 w-3" />
                        {t('personal.kanban.previous')}
                    </Button>
                    <Button
                        variant="outline"
                        size="sm"
                        className="h-6 flex-1 text-xs"
                        disabled={!nextCol}
                        onClick={(event) => {
                            event.stopPropagation();
                            if (nextCol) onMove(task, nextCol.key);
                        }}
                        onPointerDown={(event) => event.stopPropagation()}
                        onKeyDown={(event) => event.stopPropagation()}
                    >
                        {t('personal.kanban.next')}
                        <ChevronRight className="ml-1 h-3 w-3" />
                    </Button>
                </div>
            </CardContent>
        </Card>
    );
}

function TaskOverlay({ task }: { task: PersonalTask }) {
    const { t } = useTranslation();
    const descriptionText = yooptaToText(task.description);

    return (
        <Card className="w-[280px] rotate-2 border-primary/50 bg-card opacity-90 shadow-2xl">
            <CardContent className="flex flex-col gap-2 p-3">
                <div className="flex items-center gap-2">
                    <GripVertical className="h-3.5 w-3.5 text-primary" />
                    <p className="text-sm leading-tight font-semibold">
                        {task.title}
                    </p>
                </div>
                {descriptionText !== '' && (
                    <p className="line-clamp-2 text-xs text-muted-foreground">
                        {descriptionText}
                    </p>
                )}
                <div className="flex flex-wrap gap-1">
                    {task.priority && (
                        <Badge variant="outline" className="text-[9px]">
                            {enumLabel(t, PRIORITY_LABEL_KEYS, task.priority)}
                        </Badge>
                    )}
                    {task.project && (
                        <Badge variant="secondary" className="text-[9px]">
                            {task.project.name}
                        </Badge>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}

export default function TaskKanban({
    tasks,
    columns,
    projectId,
    onTaskClick,
}: Props) {
    const { t } = useTranslation();
    const safeTasks = Array.isArray(tasks) ? tasks : [];
    const safeColumns = Array.isArray(columns) ? columns : [];

    const [activeTask, setActiveTask] = useState<PersonalTask | null>(null);
    const [boardTasks, setBoardTasks] = useState<PersonalTask[]>(safeTasks);
    const [syncedTasks, setSyncedTasks] = useState(tasks);
    const [boardColumns, setBoardColumns] =
        useState<BoardColumn[]>(safeColumns);
    const [syncedColumns, setSyncedColumns] = useState(columns);

    const moveQueue = useRef<Promise<void>>(Promise.resolve());
    const moveFailed = useRef(false);
    const draggingRef = useRef(false);

    if (tasks !== syncedTasks) {
        setSyncedTasks(tasks);
        setBoardTasks(safeTasks);
    }

    if (columns !== syncedColumns) {
        setSyncedColumns(columns);
        setBoardColumns(safeColumns);
    }

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        }),
    );

    const hasUnknown = boardTasks.some(
        (task) =>
            resolveColumnKey(task.status, boardColumns) === UNKNOWN_COLUMN.key,
    );
    const renderedColumns = hasUnknown
        ? [...boardColumns, UNKNOWN_COLUMN]
        : boardColumns;

    const grouped: Record<string, PersonalTask[]> = {};
    renderedColumns.forEach((column) => {
        grouped[column.key] = [];
    });
    boardTasks.forEach((task) => {
        grouped[resolveColumnKey(task.status, boardColumns)].push(task);
    });

    const applyOptimisticMove = (
        taskId: number,
        targetKey: string,
        orderedIds: number[],
    ) => {
        setBoardTasks((prev) => {
            const updated = prev.map((task) =>
                task.id === taskId ? { ...task, status: targetKey } : task,
            );
            const ordered = new Set(orderedIds);
            const others = updated.filter((task) => !ordered.has(task.id));
            const moved = orderedIds
                .map((id) => updated.find((task) => task.id === id))
                .filter((task): task is PersonalTask => Boolean(task));
            return [...others, ...moved];
        });
    };

    const persistMove = (
        taskId: number,
        status: string,
        orderedIds: number[],
    ) => {
        const chain = moveQueue.current
            .then(async () => {
                const response = await fetch(moveTaskRoute.url(taskId), {
                    method: 'PATCH',
                    headers: {
                        'Content-Type': 'application/json',
                        Accept: 'application/json',
                        ...csrfHeaders(),
                    },
                    body: JSON.stringify({ status, ordered_ids: orderedIds }),
                });

                if (!response.ok) {
                    throw new Error(
                        t('personal.kanban.moveError', {
                            status: response.status,
                        }),
                    );
                }
            })
            .catch((error) => {
                console.error(error);
                moveFailed.current = true;
            })
            .then(() => {
                if (moveQueue.current === chain && moveFailed.current) {
                    moveFailed.current = false;
                    router.reload();
                }
            });

        moveQueue.current = chain;
    };

    const moveTask = (
        task: PersonalTask,
        targetKey: string,
        orderedIds: number[],
    ) => {
        applyOptimisticMove(task.id, targetKey, orderedIds);
        persistMove(task.id, targetKey, orderedIds);
    };

    const handleDragStart = (event: DragStartEvent) => {
        draggingRef.current = true;
        const task = boardTasks.find(
            (item) => String(item.id) === String(event.active.id),
        );
        if (task) setActiveTask(task);
    };

    const handleDragEnd = (event: DragEndEvent) => {
        setTimeout(() => {
            draggingRef.current = false;
        }, 0);

        const { active, over } = event;
        setActiveTask(null);

        if (!over) return;

        const activeId = String(active.id);
        const overId = String(over.id);

        const task = boardTasks.find((item) => String(item.id) === activeId);
        if (!task) return;

        const activeCol = resolveColumnKey(task.status, boardColumns);

        let overCol: string;
        if (renderedColumns.some((column) => column.key === overId)) {
            overCol = overId;
        } else {
            const overTask = boardTasks.find(
                (item) => String(item.id) === overId,
            );
            overCol = overTask
                ? resolveColumnKey(overTask.status, boardColumns)
                : activeCol;
        }

        if (overCol === UNKNOWN_COLUMN.key) {
            return;
        }

        const colIds = grouped[overCol].map((item) => String(item.id));

        if (activeCol === overCol) {
            const oldIndex = colIds.indexOf(activeId);
            const newIndex = colIds.indexOf(overId);
            if (oldIndex === -1 || oldIndex === newIndex) return;
            moveTask(
                task,
                overCol,
                arrayMove(colIds, oldIndex, newIndex).map(Number),
            );
        } else {
            const overIndex = renderedColumns.some(
                (column) => column.key === overId,
            )
                ? colIds.length
                : colIds.indexOf(overId);
            const newTarget = [...colIds];
            newTarget.splice(
                overIndex < 0 ? newTarget.length : overIndex,
                0,
                activeId,
            );
            moveTask(task, overCol, newTarget.map(Number));
        }
    };

    const handleDelete = (task: PersonalTask) => {
        if (confirm(t('personal.tasks.deleteConfirm')))
            router.delete(`/personal/tasks/${task.id}`, {
                preserveScroll: true,
            });
    };

    const handleMove = (task: PersonalTask, newStatus: string) => {
        const targetIds = grouped[newStatus]
            .filter((item) => item.id !== task.id)
            .map((item) => item.id);
        moveTask(task, newStatus, [...targetIds, task.id]);
    };

    const handleColumnCreated = (column: BoardColumn) =>
        setBoardColumns((prev) => [...prev, column]);
    const handleColumnUpdated = (column: BoardColumn) =>
        setBoardColumns((prev) =>
            prev.map((item) => (item.id === column.id ? column : item)),
        );
    const handleColumnReordered = (orderedIds: number[]) =>
        setBoardColumns((prev) =>
            orderedIds
                .map((id) => prev.find((item) => item.id === id))
                .filter((item): item is BoardColumn => Boolean(item)),
        );
    const handleColumnDeleted = (
        columnId: number,
        destinationKey: string | null,
    ) => {
        const column = boardColumns.find((item) => item.id === columnId);
        if (!column) return;

        const destination = destinationKey
            ? boardColumns.find((item) => item.key === destinationKey)
            : null;

        setBoardColumns((prev) => prev.filter((item) => item.id !== columnId));
        setBoardTasks((prev) =>
            prev.map((task) =>
                task.status === column.key
                    ? {
                          ...task,
                          status: destination?.key ?? task.status,
                          is_done: destination?.is_done ?? task.is_done,
                      }
                    : task,
            ),
        );
    };

    return (
        <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">
                    {t('personal.kanban.summary', {
                        columns: boardColumns.length,
                        tasks: boardTasks.length,
                    })}
                </p>
                <AddColumnButton
                    projectId={projectId}
                    onCreated={handleColumnCreated}
                />
            </div>

            <DndContext
                sensors={sensors}
                collisionDetection={boardCollisionDetection(
                    renderedColumns.map((column) => column.key),
                )}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
            >
                <div className="flex gap-4 overflow-x-auto pb-4">
                    {renderedColumns.map((col) => (
                        <DroppableColumn
                            key={col.key}
                            col={col}
                            columns={boardColumns}
                            tasks={grouped[col.key] ?? []}
                            draggingRef={draggingRef}
                            onTaskClick={onTaskClick}
                            onDelete={handleDelete}
                            onMove={handleMove}
                            onColumnUpdated={handleColumnUpdated}
                            onColumnDeleted={handleColumnDeleted}
                            onColumnReordered={handleColumnReordered}
                        />
                    ))}
                </div>
                <DragOverlay>
                    {activeTask ? <TaskOverlay task={activeTask} /> : null}
                </DragOverlay>
            </DndContext>
        </div>
    );
}

function DroppableColumn({
    col,
    columns,
    tasks,
    draggingRef,
    onTaskClick,
    onDelete,
    onMove,
    onColumnUpdated,
    onColumnDeleted,
    onColumnReordered,
}: {
    col: BoardColumn;
    columns: BoardColumn[];
    tasks: PersonalTask[];
    draggingRef: { current: boolean };
    onTaskClick?: (task: PersonalTask) => void;
    onDelete: (task: PersonalTask) => void;
    onMove: (task: PersonalTask, newStatus: string) => void;
    onColumnUpdated: (column: BoardColumn) => void;
    onColumnDeleted: (columnId: number, destinationKey: string | null) => void;
    onColumnReordered: (orderedIds: number[]) => void;
}) {
    const { t } = useTranslation();
    const { setNodeRef, isOver } = useDroppable({ id: col.key });
    const taskIds = tasks.map((task) => String(task.id));
    const isUnknown = col.key === UNKNOWN_COLUMN.key;

    return (
        <div
            ref={setNodeRef}
            className={`flex min-h-[400px] w-[300px] shrink-0 flex-col gap-3 rounded-xl border bg-card p-3 transition-colors ${
                isOver ? 'border-primary/50 bg-primary/5' : 'border-border'
            }`}
        >
            <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                    <span
                        className={`h-2.5 w-2.5 shrink-0 rounded-full ${columnDotClass(col.color)}`}
                    />
                    <h3 className="truncate text-xs font-black tracking-widest text-muted-foreground uppercase">
                        {isUnknown
                            ? t('personal.kanban.unknownColumn')
                            : col.label}
                    </h3>
                    {col.is_done && !isUnknown && (
                        <Check className="h-3 w-3 shrink-0 text-emerald-400" />
                    )}
                </div>
                <div className="flex items-center gap-1">
                    <Badge
                        variant="secondary"
                        className="text-[10px] font-black"
                    >
                        {tasks.length}
                    </Badge>
                    {!isUnknown && (
                        <ColumnMenu
                            column={col}
                            columns={columns}
                            taskCount={tasks.length}
                            onUpdated={onColumnUpdated}
                            onDeleted={onColumnDeleted}
                            onReordered={onColumnReordered}
                        />
                    )}
                </div>
            </div>

            <div className="flex flex-1 flex-col gap-2">
                <SortableContext
                    items={taskIds}
                    strategy={verticalListSortingStrategy}
                >
                    {tasks.map((task) => (
                        <SortableTaskCard
                            key={task.id}
                            task={task}
                            columns={columns}
                            draggingRef={draggingRef}
                            onTaskClick={onTaskClick}
                            onDelete={onDelete}
                            onMove={onMove}
                        />
                    ))}
                </SortableContext>
                {tasks.length === 0 && (
                    <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-border py-8 text-xs text-muted-foreground italic">
                        {t('personal.kanban.emptyColumn')}
                    </div>
                )}
            </div>
        </div>
    );
}
