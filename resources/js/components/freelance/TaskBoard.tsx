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
import { router, useForm } from '@inertiajs/react';
import {
    Plus,
    MoreHorizontal,
    Calendar,
    User,
    Clock,
    ChevronLeft,
    ChevronRight,
    AlertTriangle,
    GripVertical,
} from 'lucide-react';
import React, { useRef, useState } from 'react';
import {
    store,
    destroy,
    move,
} from '@/actions/App/Http/Controllers/Freelance/ProjectTaskController';
import { update as updateTaskRoute } from '@/actions/App/Http/Controllers/Freelance/ProjectTaskController';
import { boardCollisionDetection } from '@/components/tasks/collisionDetection';
import {
    AddColumnButton,
    ColumnMenu,
    columnAccentClass,
    columnDotClass,
} from '@/components/tasks/ColumnManager';
import TaskDetailDialog from '@/components/tasks/TaskDetailDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
    DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { csrfHeaders } from '@/lib/csrf';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import type { BoardColumn, YooptaValue } from '@/types/personal';

interface Task {
    id: number;
    title: string;
    description?: YooptaValue;
    status: string;
    priority: string;
    due_date?: string | null;
    responsible?: string | null;
    tags?: string[];
    area?: string | null;
    is_done?: boolean;
}

interface TaskBoardProps {
    project: { id: number; name?: string | null };
    tasks: Task[];
    columns: BoardColumn[];
}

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
    en_progreso: 1,
    Review: 1,
    Done: 2,
    Completada: 2,
    Completed: 2,
    done: 2,
    completada: 2,
};

const PRIORITY_KEYS: Record<string, TranslationKey> = {
    Low: 'freelance.priority.low',
    Baja: 'freelance.priority.low',
    Normal: 'freelance.priority.normal',
    High: 'freelance.priority.high',
    Alta: 'freelance.priority.high',
    Urgent: 'freelance.priority.urgent',
    Urgente: 'freelance.priority.urgent',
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

function isOverdue(task: Task): boolean {
    if (!task.due_date) return false;

    const due = new Date(task.due_date);
    if (isNaN(due.getTime())) return false;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    due.setHours(0, 0, 0, 0);

    return due < today && !task.is_done;
}

function formatDueDate(
    due: string | null | undefined,
    locale: 'es' | 'en',
    emptyLabel: string,
): string {
    if (!due) return emptyLabel;
    const d = new Date(due);
    if (isNaN(d.getTime())) return emptyLabel;
    return d.toLocaleDateString(locale === 'en' ? 'en-US' : 'es-ES', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
}

export default function TaskBoard({ project, tasks, columns }: TaskBoardProps) {
    const { t } = useTranslation();
    const safeTasks = Array.isArray(tasks) ? tasks : [];
    const safeColumns = Array.isArray(columns) ? columns : [];

    const [open, setOpen] = useState(false);
    const [activeTask, setActiveTask] = useState<Task | null>(null);
    const [selectedTask, setSelectedTask] = useState<Task | null>(null);
    const [boardTasks, setBoardTasks] = useState<Task[]>(safeTasks);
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

    const { data, setData, post, processing, errors, reset, transform } =
        useForm({
            title: '',
            description: '',
            status: safeColumns[0]?.key ?? 'To Do',
            priority: 'Normal' as string,
            due_date: '',
        });

    const hasUnknown = boardTasks.some(
        (task) =>
            resolveColumnKey(task.status, boardColumns) === UNKNOWN_COLUMN.key,
    );
    const renderedColumns = hasUnknown
        ? [...boardColumns, UNKNOWN_COLUMN]
        : boardColumns;

    const grouped: Record<string, Task[]> = {};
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
                .filter((task): task is Task => Boolean(task));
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
                const response = await fetch(move.url(taskId), {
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
                        t('freelance.taskBoard.moveError', {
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

    const moveTask = (task: Task, targetKey: string, orderedIds: number[]) => {
        applyOptimisticMove(task.id, targetKey, orderedIds);
        persistMove(task.id, targetKey, orderedIds);
    };

    const handleStatusChange = (task: Task, newStatus: string) => {
        const targetIds = (grouped[newStatus] ?? [])
            .filter((item) => item.id !== task.id)
            .map((item) => item.id);
        moveTask(task, newStatus, [...targetIds, task.id]);
    };

    const handleDelete = (id: number) => {
        if (confirm(t('freelance.taskBoard.deleteConfirm'))) {
            router.delete(destroy.url(id), { preserveScroll: true });
        }
    };

    const handleCreate = (e: React.FormEvent) => {
        e.preventDefault();
        transform((d) => ({
            ...d,
            title: d.title.trim(),
            description: d.description?.trim() ? d.description.trim() : null,
            due_date: d.due_date || null,
        }));
        post(store.url(project.id), {
            preserveScroll: true,
            onSuccess: () => {
                reset();
                setOpen(false);
            },
        });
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

    const totalOverdue = boardTasks.filter(isOverdue).length;

    return (
        <div className="flex flex-col gap-5">
            {/* Header */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                    <h2 className="text-xl font-black tracking-tight text-foreground">
                        {t('freelance.taskBoard.title')}
                    </h2>
                    {totalOverdue > 0 && (
                        <Badge className="glow-primary gap-1 border-destructive bg-destructive text-destructive-foreground">
                            <AlertTriangle className="h-3 w-3" />
                            {totalOverdue === 1
                                ? t('freelance.taskBoard.overdueOne')
                                : t('freelance.taskBoard.overdueMany', {
                                      count: totalOverdue,
                                  })}
                        </Badge>
                    )}
                </div>
                <div className="flex items-center gap-2">
                    <AddColumnButton
                        projectId={project.id}
                        onCreated={handleColumnCreated}
                    />
                    <Button
                        size="sm"
                        className="glow-primary bg-primary font-bold text-primary-foreground hover:bg-primary/90"
                        onClick={() => setOpen(true)}
                    >
                        <Plus className="h-4 w-4" />{' '}
                        {t('freelance.taskBoard.newTask')}
                    </Button>
                </div>
            </div>

            {/* Dialog creación */}
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="border-border bg-background text-foreground sm:max-w-[480px]">
                    <DialogHeader>
                        <DialogTitle className="text-foreground">
                            {t('freelance.taskBoard.newTask')}
                        </DialogTitle>
                        <DialogDescription className="text-muted-foreground">
                            {t('freelance.taskBoard.newTaskFor')}{' '}
                            <span className="font-bold text-foreground">
                                {project?.name ??
                                    t('freelance.taskBoard.thisProject')}
                            </span>
                            {t('freelance.taskBoard.newTaskForSuffix')}
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleCreate} className="space-y-4">
                        <div className="space-y-2">
                            <Label
                                htmlFor="task-title"
                                className="text-muted-foreground"
                            >
                                {t('freelance.taskBoard.titleLabel')}
                            </Label>
                            <Input
                                id="task-title"
                                value={data.title}
                                onChange={(e) =>
                                    setData('title', e.target.value)
                                }
                                placeholder={t(
                                    'freelance.taskBoard.titlePlaceholder',
                                )}
                                className="border-border bg-card text-foreground placeholder:text-muted-foreground"
                                required
                            />
                            {errors.title && (
                                <p className="text-xs text-primary">
                                    {errors.title}
                                </p>
                            )}
                        </div>

                        <div className="space-y-2">
                            <Label
                                htmlFor="task-description"
                                className="text-muted-foreground"
                            >
                                {t('freelance.taskBoard.descriptionLabel')}
                            </Label>
                            <Textarea
                                id="task-description"
                                value={data.description}
                                onChange={(e) =>
                                    setData('description', e.target.value)
                                }
                                placeholder={t(
                                    'freelance.taskBoard.descriptionPlaceholder',
                                )}
                                className="min-h-[80px] border-border bg-card text-foreground placeholder:text-muted-foreground"
                                rows={3}
                            />
                            {errors.description && (
                                <p className="text-xs text-primary">
                                    {errors.description}
                                </p>
                            )}
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label className="text-muted-foreground">
                                    {t('freelance.taskBoard.statusLabel')}
                                </Label>
                                <Select
                                    value={data.status}
                                    onValueChange={(v) => setData('status', v)}
                                >
                                    <SelectTrigger className="border-border bg-card text-foreground">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="border-border bg-card text-foreground">
                                        {boardColumns.map((column) => (
                                            <SelectItem
                                                key={column.key}
                                                value={column.key}
                                            >
                                                {column.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {errors.status && (
                                    <p className="text-xs text-primary">
                                        {errors.status}
                                    </p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <Label className="text-muted-foreground">
                                    {t('freelance.taskBoard.priorityLabel')}
                                </Label>
                                <Select
                                    value={data.priority}
                                    onValueChange={(v) =>
                                        setData('priority', v)
                                    }
                                >
                                    <SelectTrigger className="border-border bg-card text-foreground">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="border-border bg-card text-foreground">
                                        <SelectItem value="Low">
                                            {t('freelance.priority.low')}
                                        </SelectItem>
                                        <SelectItem value="Normal">
                                            {t('freelance.priority.normal')}
                                        </SelectItem>
                                        <SelectItem value="High">
                                            {t('freelance.priority.high')}
                                        </SelectItem>
                                        <SelectItem value="Urgent">
                                            {t('freelance.priority.urgent')}
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                                {errors.priority && (
                                    <p className="text-xs text-primary">
                                        {errors.priority}
                                    </p>
                                )}
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label
                                htmlFor="task-due_date"
                                className="text-muted-foreground"
                            >
                                {t('freelance.taskBoard.dueDateLabel')}
                            </Label>
                            <Input
                                id="task-due_date"
                                type="date"
                                value={data.due_date}
                                onChange={(e) =>
                                    setData('due_date', e.target.value)
                                }
                                className="border-border bg-card text-foreground"
                            />
                            {errors.due_date && (
                                <p className="text-xs text-primary">
                                    {errors.due_date}
                                </p>
                            )}
                        </div>

                        <DialogFooter className="gap-2 sm:gap-2">
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={() => setOpen(false)}
                                className="text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
                                disabled={processing}
                            >
                                {t('common.cancel')}
                            </Button>
                            <Button
                                type="submit"
                                disabled={processing || !data.title.trim()}
                                className="glow-primary bg-primary font-black text-primary-foreground hover:bg-primary/90"
                            >
                                {processing
                                    ? t('freelance.taskBoard.saving')
                                    : t('freelance.taskBoard.createTask')}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Kanban grid */}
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
                            onStatusChange={handleStatusChange}
                            onDelete={handleDelete}
                            onOpen={setSelectedTask}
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

            {/* Leyenda overdue */}
            {totalOverdue > 0 && (
                <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <span className="inline-block h-2 w-2 rounded-full bg-destructive" />{' '}
                    {t('freelance.taskBoard.overdueLegend')}
                </p>
            )}

            <TaskDetailDialog
                open={!!selectedTask}
                onOpenChange={(isOpen) => !isOpen && setSelectedTask(null)}
                task={selectedTask}
                columns={boardColumns}
                variant="freelance"
                updateUrl={(taskId) => updateTaskRoute.url(taskId)}
                deleteUrl={(taskId) => destroy.url(taskId)}
                onSaved={(updated) => {
                    setBoardTasks((prev) =>
                        prev.map((task) =>
                            task.id === updated.id
                                ? ({ ...task, ...updated } as unknown as Task)
                                : task,
                        ),
                    );
                    setSelectedTask((prev) =>
                        prev && prev.id === updated.id
                            ? ({ ...prev, ...updated } as unknown as Task)
                            : prev,
                    );
                }}
                onDeleted={(taskId) => {
                    setBoardTasks((prev) =>
                        prev.filter((task) => task.id !== taskId),
                    );
                    setSelectedTask(null);
                }}
            />
        </div>
    );
}

function DroppableColumn({
    col,
    columns,
    tasks,
    draggingRef,
    onStatusChange,
    onDelete,
    onOpen,
    onColumnUpdated,
    onColumnDeleted,
    onColumnReordered,
}: {
    col: BoardColumn;
    columns: BoardColumn[];
    tasks: Task[];
    draggingRef: { current: boolean };
    onStatusChange: (task: Task, newStatus: string) => void;
    onDelete: (id: number) => void;
    onOpen: (task: Task) => void;
    onColumnUpdated: (column: BoardColumn) => void;
    onColumnDeleted: (columnId: number, destinationKey: string | null) => void;
    onColumnReordered: (orderedIds: number[]) => void;
}) {
    const { t } = useTranslation();
    const { setNodeRef, isOver } = useDroppable({ id: col.key });
    const taskIds = tasks.map((task) => String(task.id));
    const isUnknown = col.key === UNKNOWN_COLUMN.key;
    const overdueInCol = tasks.filter(isOverdue).length;

    return (
        <div
            ref={setNodeRef}
            className={`flex w-[320px] shrink-0 flex-col overflow-hidden rounded-xl border transition-colors ${
                isOver
                    ? 'border-primary/50 bg-primary/5'
                    : 'border-border bg-background'
            }`}
        >
            {/* Col header */}
            <div
                className={`flex items-center justify-between border-b border-border bg-card px-4 py-3 ${columnAccentClass(col.color)} border-l-2`}
            >
                <div className="flex min-w-0 items-center gap-2.5">
                    <span
                        className={`h-2.5 w-2.5 shrink-0 rounded-full ${columnDotClass(col.color)} shadow-[0_0_8px_currentColor]`}
                    />
                    <h3 className="truncate text-[11px] font-black tracking-widest text-foreground uppercase">
                        {isUnknown
                            ? t('freelance.taskBoard.unknownColumn')
                            : col.label}
                    </h3>
                    {overdueInCol > 0 && !col.is_done && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-destructive px-1.5 py-0.5 text-[10px] font-black tracking-wider text-destructive-foreground uppercase">
                            <Clock className="h-3 w-3" /> {overdueInCol}
                        </span>
                    )}
                </div>
                <div className="flex items-center gap-1">
                    <span className="inline-flex h-6 min-w-[28px] items-center justify-center rounded-full border border-border bg-muted px-2 text-xs font-black text-muted-foreground">
                        {tasks.length}
                    </span>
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

            {/* Col body */}
            <div className="flex min-h-[420px] flex-col gap-3 bg-background p-3">
                <SortableContext
                    items={taskIds}
                    strategy={verticalListSortingStrategy}
                >
                    {tasks.map((task) => (
                        <TaskCard
                            key={task.id}
                            task={task}
                            columns={columns}
                            draggingRef={draggingRef}
                            onStatusChange={onStatusChange}
                            onDelete={() => onDelete(task.id)}
                            onOpen={() => onOpen(task)}
                            isOverdue={isOverdue(task)}
                        />
                    ))}
                </SortableContext>
                {tasks.length === 0 && (
                    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-card/40 px-4 py-10">
                        <p className="text-xs font-medium text-muted-foreground italic">
                            {t('freelance.taskBoard.noTasks')}
                        </p>
                        <p className="mt-1 text-[10px] text-muted-foreground/60">
                            {t('freelance.taskBoard.dragHint')}
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}

function TaskCard({
    task,
    columns,
    draggingRef,
    onStatusChange,
    onDelete,
    onOpen,
    isOverdue,
}: {
    task: Task;
    columns: BoardColumn[];
    draggingRef: { current: boolean };
    onStatusChange: (task: Task, newStatus: string) => void;
    onDelete: () => void;
    onOpen: () => void;
    isOverdue: boolean;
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

    const priorityMap: Record<string, string> = {
        High: 'text-primary bg-primary/10 border-primary/20',
        Alta: 'text-primary bg-primary/10 border-primary/20',
        Urgent: 'text-purple-300 bg-purple-500/10 border-purple-500/20',
        Urgente: 'text-purple-300 bg-purple-500/10 border-purple-500/20',
        Normal: 'text-muted-foreground bg-muted border-border',
        Low: 'text-muted-foreground bg-background border-border',
        Baja: 'text-muted-foreground bg-background border-border',
    };

    const currentIdx = columns.findIndex(
        (column) => column.key === resolveColumnKey(task.status, columns),
    );
    const currentCol = currentIdx >= 0 ? columns[currentIdx] : null;
    const prevCol = currentIdx > 0 ? columns[currentIdx - 1] : null;
    const nextCol =
        currentIdx >= 0 && currentIdx < columns.length - 1
            ? columns[currentIdx + 1]
            : null;

    return (
        <Card
            ref={setNodeRef}
            style={style}
            className="hover:glow-primary-lg group cursor-grab border-border bg-card shadow-sm transition-all hover:border-primary/20 active:cursor-grabbing"
            {...attributes}
            {...listeners}
            onClick={() => {
                if (!draggingRef.current) {
                    onOpen();
                }
            }}
        >
            <CardContent className="space-y-3 p-3">
                {/* Title row with grip + dropdown */}
                <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-start gap-2">
                        <span
                            aria-hidden="true"
                            className="mt-0.5 shrink-0 text-muted-foreground/60"
                        >
                            <GripVertical className="h-3.5 w-3.5" />
                        </span>
                        <h4 className="line-clamp-2 text-sm leading-tight font-semibold text-foreground">
                            {task.title}
                        </h4>
                    </div>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 shrink-0 text-muted-foreground opacity-60 transition-opacity group-hover:opacity-100 hover:bg-foreground/5 hover:text-foreground"
                                aria-label={t(
                                    'freelance.taskBoard.moveTaskAria',
                                )}
                                onPointerDown={(e) => e.stopPropagation()}
                                onKeyDown={(e) => e.stopPropagation()}
                                onClick={(e) => e.stopPropagation()}
                            >
                                <MoreHorizontal className="h-4 w-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                            align="end"
                            className="min-w-[180px] border-border bg-card text-foreground"
                        >
                            {columns
                                .filter(
                                    (column) =>
                                        column.key !==
                                        resolveColumnKey(task.status, columns),
                                )
                                .map((column) => (
                                    <DropdownMenuItem
                                        key={column.key}
                                        onClick={() =>
                                            onStatusChange(task, column.key)
                                        }
                                        className="cursor-pointer focus:bg-foreground/5 focus:text-foreground"
                                    >
                                        <span
                                            className={`h-2 w-2 rounded-full ${columnDotClass(column.color)} mr-2`}
                                        />
                                        {t('freelance.taskBoard.moveTo', {
                                            column: column.label,
                                        })}
                                    </DropdownMenuItem>
                                ))}
                            <DropdownMenuSeparator className="bg-muted" />
                            <DropdownMenuItem
                                className="cursor-pointer text-primary focus:bg-primary/10 focus:text-primary"
                                onClick={onDelete}
                            >
                                {t('common.delete')}
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>

                {/* Badges: priority + overdue + tags */}
                <div className="flex flex-wrap items-center gap-1.5 pl-5">
                    {task.priority && (
                        <Badge
                            variant="outline"
                            className={`h-5 border px-1.5 py-0 text-[10px] font-black tracking-wider uppercase ${priorityMap[task.priority] ?? 'border-border bg-muted text-muted-foreground'}`}
                        >
                            {PRIORITY_KEYS[task.priority]
                                ? t(PRIORITY_KEYS[task.priority])
                                : task.priority}
                        </Badge>
                    )}
                    {isOverdue && (
                        <Badge className="h-5 gap-1 border-destructive bg-destructive text-[10px] font-black tracking-wider text-destructive-foreground uppercase shadow-[0_0_8px_rgba(153,27,27,0.5)]">
                            <AlertTriangle className="h-3 w-3" />{' '}
                            {t('freelance.taskBoard.overdueBadge')}
                        </Badge>
                    )}
                    {task.tags?.slice(0, 3).map((tag) => (
                        <Badge
                            key={tag}
                            variant="secondary"
                            className="h-5 border border-border bg-background px-1.5 text-[10px] font-medium text-muted-foreground"
                        >
                            {tag}
                        </Badge>
                    ))}
                    {task.tags && task.tags.length > 3 && (
                        <span className="text-[10px] text-muted-foreground">
                            +{task.tags.length - 3}
                        </span>
                    )}
                </div>

                {/* Meta row */}
                <div className="flex items-center justify-between pl-5 text-[11px] text-muted-foreground">
                    <span
                        className={`flex items-center gap-1 ${isOverdue ? 'font-bold text-primary' : ''}`}
                    >
                        <Calendar className="h-3 w-3" />
                        {formatDueDate(
                            task.due_date,
                            locale,
                            t('freelance.common.noDate'),
                        )}
                    </span>
                    {task.responsible && (
                        <span className="flex max-w-[110px] items-center gap-1 truncate">
                            <User className="h-3 w-3 shrink-0" />
                            <span className="truncate">{task.responsible}</span>
                        </span>
                    )}
                </div>

                {/* Quick move buttons */}
                <div className="flex items-center gap-1.5 pt-1 pl-5">
                    {prevCol ? (
                        <Button
                            variant="outline"
                            size="sm"
                            className="h-7 flex-1 border-border bg-background text-[11px] font-bold text-muted-foreground hover:border-border hover:bg-foreground/5 hover:text-foreground"
                            onClick={(e) => {
                                e.stopPropagation();
                                onStatusChange(task, prevCol.key);
                            }}
                            onPointerDown={(e) => e.stopPropagation()}
                            onKeyDown={(e) => e.stopPropagation()}
                            aria-label={t('freelance.taskBoard.moveTo', {
                                column: prevCol.label,
                            })}
                        >
                            <ChevronLeft className="h-3 w-3" /> {prevCol.label}
                        </Button>
                    ) : (
                        <span className="flex-1" />
                    )}
                    {nextCol ? (
                        <Button
                            size="sm"
                            className="glow-primary h-7 flex-1 bg-primary text-[11px] font-black text-primary-foreground hover:bg-primary/90"
                            onClick={(e) => {
                                e.stopPropagation();
                                onStatusChange(task, nextCol.key);
                            }}
                            onPointerDown={(e) => e.stopPropagation()}
                            onKeyDown={(e) => e.stopPropagation()}
                            aria-label={t('freelance.taskBoard.moveTo', {
                                column: nextCol.label,
                            })}
                        >
                            {nextCol.label} <ChevronRight className="h-3 w-3" />
                        </Button>
                    ) : (
                        <Badge
                            variant="outline"
                            className={`h-7 flex-1 justify-center text-[10px] font-black tracking-wider uppercase ${currentCol?.is_done ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400' : 'border-border bg-muted text-muted-foreground'}`}
                        >
                            {currentCol?.is_done ? '✓ ' : ''}
                            {currentCol?.label ?? '—'}
                        </Badge>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}

function TaskOverlay({ task }: { task: Task }) {
    const { t } = useTranslation();
    const priorityMap: Record<string, string> = {
        High: 'text-primary bg-primary/10 border-primary/20',
        Alta: 'text-primary bg-primary/10 border-primary/20',
        Urgent: 'text-purple-300 bg-purple-500/10 border-purple-500/20',
        Normal: 'text-muted-foreground bg-muted border-border',
    };

    return (
        <Card className="w-[280px] rotate-2 border-primary/50 bg-card opacity-90 shadow-2xl">
            <CardContent className="space-y-2 p-3">
                <div className="flex items-center gap-2">
                    <GripVertical className="h-3.5 w-3.5 text-primary" />
                    <p className="text-sm leading-tight font-semibold text-foreground">
                        {task.title}
                    </p>
                </div>
                <div className="flex flex-wrap gap-1.5 pl-5">
                    {task.priority && (
                        <Badge
                            variant="outline"
                            className={`h-5 border px-1.5 py-0 text-[10px] font-black tracking-wider uppercase ${priorityMap[task.priority] ?? 'border-border bg-muted text-muted-foreground'}`}
                        >
                            {PRIORITY_KEYS[task.priority]
                                ? t(PRIORITY_KEYS[task.priority])
                                : task.priority}
                        </Badge>
                    )}
                    {task.tags?.slice(0, 2).map((tag) => (
                        <Badge
                            key={tag}
                            variant="secondary"
                            className="h-5 border border-border bg-background px-1.5 text-[10px] font-medium text-muted-foreground"
                        >
                            {tag}
                        </Badge>
                    ))}
                </div>
            </CardContent>
        </Card>
    );
}
