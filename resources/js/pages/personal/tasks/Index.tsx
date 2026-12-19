import { Head, router, useForm } from '@inertiajs/react';
import {
    Plus,
    Table as TableIcon,
    Kanban,
    Calendar as CalendarIcon,
    ListTodo,
    GalleryVertical,
    GanttChart,
    Sparkles,
} from 'lucide-react';
import React, { useState, useEffect } from 'react';
import { AiInsightCard } from '@/components/ai/AiInsightCard';
import YooptaEditor from '@/components/freelance/YooptaEditor';
import { PRIORITY_OPTIONS } from '@/components/personal/labels';
import ProjectSidebar from '@/components/personal/ProjectSidebar';
import SavedViewsBar from '@/components/personal/SavedViewsBar';
import TaskFilters from '@/components/personal/TaskFilters';
import TaskProperties from '@/components/personal/TaskProperties';
import TaskCalendar from '@/components/personal/views/TaskCalendar';
import TaskGallery from '@/components/personal/views/TaskGallery';
import TaskKanban from '@/components/personal/views/TaskKanban';
import TaskList from '@/components/personal/views/TaskList';
import TaskTable from '@/components/personal/views/TaskTable';
import TaskTimeline from '@/components/personal/views/TaskTimeline';
import TaskDetailDialog from '@/components/tasks/TaskDetailDialog';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useTranslation } from '@/lib/i18n';
import type {
    BoardColumn,
    PersonalProject,
    PersonalTask,
    TaskSavedView,
    TaskViewType,
} from '@/types/personal';
import {
    update as updateTaskRoute,
    destroy as destroyTaskRoute,
} from '@/actions/App/Http/Controllers/Personal/PersonalTaskController';

interface Props {
    tasks: { data: PersonalTask[]; links: any; meta?: any };
    projects: PersonalProject[];
    savedViews: TaskSavedView[];
    boardColumns: BoardColumn[];
    filters: Record<string, any>;
}

export default function PersonalTasksIndex({
    tasks,
    projects,
    savedViews,
    boardColumns,
    filters,
}: Props) {
    const { t } = useTranslation();
    const [view, setView] = useState<TaskViewType>(() => {
        const saved = localStorage.getItem(
            'personal-tasks-view',
        ) as TaskViewType | null;
        return saved || 'table';
    });
    const [dialogOpen, setDialogOpen] = useState(false);
    const [selectedTask, setSelectedTask] = useState<PersonalTask | null>(null);
    const [taskOverrides, setTaskOverrides] = useState<
        Record<number, PersonalTask>
    >({});
    const [deletedTaskIds, setDeletedTaskIds] = useState<number[]>([]);
    const [syncedTasks, setSyncedTasks] = useState(tasks);

    if (tasks !== syncedTasks) {
        setSyncedTasks(tasks);
        setTaskOverrides({});
        setDeletedTaskIds([]);
    }

    const mergedTasks = tasks.data
        .filter((task) => !deletedTaskIds.includes(task.id))
        .map((task) =>
            taskOverrides[task.id]
                ? { ...task, ...taskOverrides[task.id] }
                : task,
        );
    const [description, setDescription] = useState<any>(null);
    const [taskInsight, setTaskInsight] = useState<string | null>(null);
    const [insightLoading, setInsightLoading] = useState(false);

    useEffect(() => {
        localStorage.setItem('personal-tasks-view', view);
    }, [view]);

    useEffect(() => {
        const handler = (e: any) => {
            const v: TaskSavedView = e.detail;
            if (
                v.view_type &&
                [
                    'table',
                    'kanban',
                    'calendar',
                    'list',
                    'gallery',
                    'timeline',
                ].includes(v.view_type)
            ) {
                setView(v.view_type as TaskViewType);
            }
        };
        window.addEventListener('saved-view-apply', handler as any);
        return () =>
            window.removeEventListener('saved-view-apply', handler as any);
    }, []);

    const { data, setData, post, processing, reset, errors } = useForm({
        title: '',
        description: null as any,
        status:
            boardColumns.find((column) => !column.is_done)?.key ?? 'Pending',
        priority: 'Normal',
        project_id: filters.project_id ? String(filters.project_id) : '',
        due_date: '',
        start_date: '',
        estimated_time: '',
        tags: '',
    });

    const handleCreate = (e: React.FormEvent) => {
        e.preventDefault();
        post('/personal/tasks', {
            preserveScroll: true,
            onSuccess: () => {
                setDialogOpen(false);
                reset();
                setDescription(null);
            },
        } as any);
    };

    // Keep form description in sync
    useEffect(() => {
        setData('description', description);
    }, [description]);

    const handleTaskClick = (task: PersonalTask) => setSelectedTask(task);
    const handleDateClick = (date: string) => {
        setData('due_date', date);
        setDialogOpen(true);
    };

    const handleProjectSelect = (id: number | null) => {
        router.get(
            '/personal/tasks',
            { ...filters, project_id: id ?? undefined },
            { preserveState: true, replace: true },
        );
    };

    const handleSort = (field: string) => {
        const direction =
            filters.sort === field && filters.direction === 'asc'
                ? 'desc'
                : 'asc';
        router.get(
            '/personal/tasks',
            { ...filters, sort: field, direction },
            { preserveState: true },
        );
    };

    return (
        <>
            <Head title={t('personal.tasks.title')} />
            <div className="flex animate-in flex-col gap-6 p-4 duration-700 fade-in md:p-6 lg:flex-row">
                {/* Project Sidebar - desktop */}
                <div className="hidden w-64 shrink-0 lg:block">
                    <div className="sticky top-6 rounded-xl border border-border bg-card p-4">
                        <ProjectSidebar
                            projects={projects}
                            activeProjectId={
                                filters.project_id
                                    ? Number(filters.project_id)
                                    : null
                            }
                            onSelect={handleProjectSelect}
                            onCreateProject={() =>
                                (window.location.href = '/personal/projects')
                            }
                        />
                    </div>
                </div>

                {/* Main content */}
                <div className="flex min-w-0 flex-1 flex-col gap-4">
                    <div className="flex items-center gap-3">
                        <Button
                            variant="outline"
                            onClick={() => {
                                setInsightLoading(true);
                                fetch('/ai/insights/tasks')
                                    .then((res) =>
                                        res.ok ? res.json() : { insight: null },
                                    )
                                    .then((data) =>
                                        setTaskInsight(data.insight),
                                    )
                                    .catch(() => {})
                                    .finally(() => setInsightLoading(false));
                            }}
                            disabled={insightLoading}
                            className="shrink-0 border-border bg-card font-bold text-muted-foreground hover:bg-foreground/5"
                        >
                            <Sparkles className="mr-2 h-4 w-4" />
                            {insightLoading
                                ? t('personal.tasks.aiAnalyzing')
                                : t('personal.tasks.aiPrioritize')}
                        </Button>
                        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                            <DialogTrigger asChild>
                                <Button className="shrink-0 bg-primary font-bold">
                                    <Plus className="mr-2 h-4 w-4" />
                                    {t('personal.tasks.newTitle')}
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="max-w-lg border-border bg-card">
                                <DialogHeader>
                                    <DialogTitle>
                                        {t('personal.tasks.newTitle')}
                                    </DialogTitle>
                                </DialogHeader>
                                <form
                                    onSubmit={handleCreate}
                                    className="flex flex-col gap-4"
                                >
                                    <div className="flex flex-col gap-2">
                                        <Label>
                                            {t('personal.fields.titleRequired')}
                                        </Label>
                                        <Input
                                            value={data.title}
                                            onChange={(e) =>
                                                setData('title', e.target.value)
                                            }
                                            placeholder={t(
                                                'personal.tasks.titlePlaceholder',
                                            )}
                                            required
                                            className="border-border bg-background"
                                        />
                                        {errors.title && (
                                            <p className="text-xs text-destructive">
                                                {errors.title}
                                            </p>
                                        )}
                                    </div>
                                    <div className="flex flex-col gap-2">
                                        <Label>
                                            {t('personal.fields.description')}
                                        </Label>
                                        <YooptaEditor
                                            value={description}
                                            onChange={setDescription}
                                        />
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="flex flex-col gap-2">
                                            <Label>
                                                {t('personal.fields.status')}
                                            </Label>
                                            <Select
                                                value={data.status}
                                                onValueChange={(v) =>
                                                    setData('status', v)
                                                }
                                            >
                                                <SelectTrigger className="border-border bg-background">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {boardColumns.map(
                                                        (column) => (
                                                            <SelectItem
                                                                key={column.id}
                                                                value={
                                                                    column.key
                                                                }
                                                            >
                                                                {column.label}
                                                            </SelectItem>
                                                        ),
                                                    )}
                                                </SelectContent>
                                            </Select>
                                            {errors.status && (
                                                <p className="text-xs text-destructive">
                                                    {errors.status}
                                                </p>
                                            )}
                                        </div>
                                        <div className="flex flex-col gap-2">
                                            <Label>
                                                {t('personal.fields.priority')}
                                            </Label>
                                            <Select
                                                value={data.priority}
                                                onValueChange={(v) =>
                                                    setData('priority', v)
                                                }
                                            >
                                                <SelectTrigger className="border-border bg-background">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {PRIORITY_OPTIONS.map(
                                                        (option) => (
                                                            <SelectItem
                                                                key={
                                                                    option.value
                                                                }
                                                                value={
                                                                    option.value
                                                                }
                                                            >
                                                                {t(
                                                                    option.labelKey,
                                                                )}
                                                            </SelectItem>
                                                        ),
                                                    )}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>
                                    <div className="flex flex-col gap-2">
                                        <Label>
                                            {t('personal.fields.project')}
                                        </Label>
                                        <Select
                                            value={data.project_id || 'none'}
                                            onValueChange={(v) =>
                                                setData(
                                                    'project_id',
                                                    v === 'none' ? '' : v,
                                                )
                                            }
                                        >
                                            <SelectTrigger className="border-border bg-background">
                                                <SelectValue
                                                    placeholder={t(
                                                        'personal.common.noProject',
                                                    )}
                                                />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="none">
                                                    {t(
                                                        'personal.common.noProject',
                                                    )}
                                                </SelectItem>
                                                {projects.map((p) => (
                                                    <SelectItem
                                                        key={p.id}
                                                        value={String(p.id)}
                                                    >
                                                        {p.name}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="flex flex-col gap-2">
                                            <Label>
                                                {t('personal.fields.dueDate')}
                                            </Label>
                                            <Input
                                                type="date"
                                                value={data.due_date}
                                                onChange={(e) =>
                                                    setData(
                                                        'due_date',
                                                        e.target.value,
                                                    )
                                                }
                                                className="border-border bg-background"
                                            />
                                        </div>
                                        <div className="flex flex-col gap-2">
                                            <Label>
                                                {t('personal.fields.startDate')}
                                            </Label>
                                            <Input
                                                type="date"
                                                value={data.start_date}
                                                onChange={(e) =>
                                                    setData(
                                                        'start_date',
                                                        e.target.value,
                                                    )
                                                }
                                                className="border-border bg-background"
                                            />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="flex flex-col gap-2">
                                            <Label>
                                                {t(
                                                    'personal.fields.estimatedTime',
                                                )}
                                            </Label>
                                            <Input
                                                type="number"
                                                value={data.estimated_time}
                                                onChange={(e) =>
                                                    setData(
                                                        'estimated_time',
                                                        e.target.value,
                                                    )
                                                }
                                                className="border-border bg-background"
                                            />
                                        </div>
                                        <div className="flex flex-col gap-2">
                                            <Label>
                                                {t('personal.tasks.tagsComma')}
                                            </Label>
                                            <Input
                                                value={data.tags}
                                                onChange={(e) =>
                                                    setData(
                                                        'tags',
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder={t(
                                                    'personal.tasks.tagsPlaceholder',
                                                )}
                                                className="border-border bg-background"
                                            />
                                        </div>
                                    </div>
                                    <Button
                                        type="submit"
                                        disabled={processing}
                                        className="bg-primary font-bold"
                                    >
                                        {t('personal.tasks.create')}
                                    </Button>
                                </form>
                            </DialogContent>
                        </Dialog>
                    </div>

                    {/* Mobile project selector */}
                    <div className="lg:hidden">
                        <Select
                            value={
                                filters.project_id
                                    ? String(filters.project_id)
                                    : 'all'
                            }
                            onValueChange={(v) =>
                                handleProjectSelect(
                                    v === 'all' ? null : Number(v),
                                )
                            }
                        >
                            <SelectTrigger className="border-border bg-card">
                                <SelectValue
                                    placeholder={t('personal.fields.project')}
                                />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">
                                    {t('personal.common.allProjects')}
                                </SelectItem>
                                {projects.map((p) => (
                                    <SelectItem key={p.id} value={String(p.id)}>
                                        {p.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <SavedViewsBar
                        savedViews={savedViews}
                        currentView={view}
                        currentFilters={filters}
                    />

                    <TaskFilters
                        filters={filters}
                        projects={projects}
                        columns={boardColumns}
                    />

                    <Tabs
                        value={view}
                        onValueChange={(v) => setView(v as TaskViewType)}
                        className="w-full"
                    >
                        <TabsList className="w-full justify-start overflow-auto border border-border bg-card">
                            <TabsTrigger value="table" className="gap-1">
                                <TableIcon className="h-4 w-4" />
                                {t('personal.views.table')}
                            </TabsTrigger>
                            <TabsTrigger value="kanban" className="gap-1">
                                <Kanban className="h-4 w-4" />
                                {t('personal.views.kanban')}
                            </TabsTrigger>
                            <TabsTrigger value="calendar" className="gap-1">
                                <CalendarIcon className="h-4 w-4" />
                                {t('personal.views.calendar')}
                            </TabsTrigger>
                            <TabsTrigger value="list" className="gap-1">
                                <ListTodo className="h-4 w-4" />
                                {t('personal.views.list')}
                            </TabsTrigger>
                            <TabsTrigger value="gallery" className="gap-1">
                                <GalleryVertical className="h-4 w-4" />
                                {t('personal.views.gallery')}
                            </TabsTrigger>
                            <TabsTrigger value="timeline" className="gap-1">
                                <GanttChart className="h-4 w-4" />
                                {t('personal.views.timeline')}
                            </TabsTrigger>
                        </TabsList>
                    </Tabs>

                    {/* AI Task Prioritization */}
                    {(taskInsight || insightLoading) && (
                        <AiInsightCard
                            title={t('personal.tasks.aiInsightTitle')}
                            insight={taskInsight}
                            loading={insightLoading}
                            icon="auto_awesome"
                        />
                    )}

                    <div className="min-h-[400px]">
                        {view === 'table' && (
                            <TaskTable
                                tasks={mergedTasks}
                                sortField={filters.sort}
                                sortDirection={filters.direction}
                                onTaskClick={handleTaskClick}
                                onSort={handleSort}
                            />
                        )}
                        {view === 'kanban' && (
                            <TaskKanban
                                tasks={mergedTasks}
                                columns={boardColumns}
                                projectId={
                                    filters.project_id
                                        ? Number(filters.project_id)
                                        : null
                                }
                                onTaskClick={handleTaskClick}
                            />
                        )}
                        {view === 'calendar' && (
                            <TaskCalendar
                                tasks={mergedTasks}
                                onTaskClick={handleTaskClick}
                                onDateClick={handleDateClick}
                            />
                        )}
                        {view === 'list' && (
                            <TaskList
                                tasks={mergedTasks}
                                groupBy={filters.group_by || null}
                                onTaskClick={handleTaskClick}
                            />
                        )}
                        {view === 'gallery' && (
                            <TaskGallery
                                tasks={mergedTasks}
                                onTaskClick={handleTaskClick}
                            />
                        )}
                        {view === 'timeline' && (
                            <TaskTimeline
                                tasks={mergedTasks}
                                onTaskClick={handleTaskClick}
                            />
                        )}
                    </div>
                </div>
            </div>

            {/* Task detail popup */}
            <TaskDetailDialog
                open={!!selectedTask}
                onOpenChange={(open) => !open && setSelectedTask(null)}
                task={selectedTask}
                columns={boardColumns}
                variant="personal"
                updateUrl={(taskId) => updateTaskRoute.url(taskId)}
                deleteUrl={(taskId) => destroyTaskRoute.url(taskId)}
                onSaved={(updated) => {
                    setTaskOverrides((prev) => ({
                        ...prev,
                        [updated.id]: updated as unknown as PersonalTask,
                    }));
                    setSelectedTask((prev) =>
                        prev && prev.id === updated.id
                            ? ({
                                  ...prev,
                                  ...updated,
                              } as unknown as PersonalTask)
                            : prev,
                    );
                }}
                onDeleted={(taskId) => {
                    setDeletedTaskIds((prev) => [...prev, taskId]);
                    setSelectedTask(null);
                }}
                extraFields={
                    selectedTask ? <TaskProperties task={selectedTask} /> : null
                }
            />
        </>
    );
}
