import { router } from '@inertiajs/react';
import { ArrowUpDown, Pencil, Trash } from 'lucide-react';
import {
    PRIORITY_LABEL_KEYS,
    TASK_STATUS_LABEL_KEYS,
    enumLabel,
} from '@/components/personal/labels';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { useTranslation } from '@/lib/i18n';
import type { PersonalTask } from '@/types/personal';

interface Props {
    tasks: PersonalTask[];
    sortField?: string;
    sortDirection?: string;
    onTaskClick?: (task: PersonalTask) => void;
    onSort?: (field: string) => void;
}

const statusStyle: Record<string, string> = {
    Pending: 'bg-amber-500/20 text-amber-600 border-amber-500/20',
    'To Do': 'bg-amber-500/20 text-amber-600 border-amber-500/20',
    'In Progress': 'bg-primary/20 text-primary border-primary/20',
    'En Progreso': 'bg-primary/20 text-primary border-primary/20',
    Done: 'bg-emerald-500/20 text-emerald-600 border-emerald-500/20',
    Completada: 'bg-emerald-500/20 text-emerald-600',
    Completed: 'bg-emerald-500/20 text-emerald-600',
    Cancelled: 'bg-rose-500/20 text-rose-500 border-rose-500/20',
    Postponed: 'bg-violet-500/20 text-violet-400 border-violet-500/20',
};

const priorityStyle: Record<string, string> = {
    Low: 'bg-muted text-muted-foreground',
    Normal: 'bg-sky-500/20 text-sky-600',
    High: 'bg-amber-500/20 text-amber-600',
    Urgent: 'bg-destructive/20 text-destructive',
};

export default function TaskTable({
    tasks,
    sortField,
    sortDirection,
    onTaskClick,
    onSort,
}: Props) {
    const { t, locale } = useTranslation();
    const handleDelete = (id: number) => {
        if (confirm(t('personal.tasks.deleteConfirm')))
            router.delete(`/personal/tasks/${id}`, { preserveScroll: true });
    };

    const handleStatusToggle = (task: PersonalTask) => {
        const isDone = task.is_done;
        router.patch(
            `/personal/tasks/${task.id}`,
            { status: isDone ? 'Pending' : 'Done' },
            { preserveScroll: true },
        );
    };

    if (tasks.length === 0) {
        return (
            <div className="rounded-xl border border-dashed border-border bg-card py-12 text-center text-muted-foreground italic">
                {t('personal.table.empty')}
            </div>
        );
    }

    return (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
            <Table>
                <TableHeader className="bg-muted/50">
                    <TableRow className="border-border hover:bg-transparent">
                        <TableHead className="w-10"></TableHead>
                        <TableHead
                            className="cursor-pointer text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                            onClick={() => onSort?.('title')}
                        >
                            <span className="flex items-center gap-1">
                                {t('personal.table.task')}{' '}
                                <ArrowUpDown className="h-3 w-3" />
                            </span>
                        </TableHead>
                        <TableHead
                            className="cursor-pointer text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                            onClick={() => onSort?.('status')}
                        >
                            {t('personal.fields.status')}
                        </TableHead>
                        <TableHead
                            className="cursor-pointer text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                            onClick={() => onSort?.('priority')}
                        >
                            {t('personal.fields.priority')}
                        </TableHead>
                        <TableHead
                            className="cursor-pointer text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                            onClick={() => onSort?.('due_date')}
                        >
                            {t('personal.fields.dueDate')}
                        </TableHead>
                        <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                            {t('personal.fields.project')}
                        </TableHead>
                        <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                            {t('personal.fields.tags')}
                        </TableHead>
                        <TableHead className="w-20"></TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {tasks.map((task) => (
                        <TableRow
                            key={task.id}
                            className="cursor-pointer border-border hover:bg-accent/50"
                            onClick={() => onTaskClick?.(task)}
                        >
                            <TableCell onClick={(e) => e.stopPropagation()}>
                                <Checkbox
                                    checked={task.is_done}
                                    onCheckedChange={() =>
                                        handleStatusToggle(task)
                                    }
                                />
                            </TableCell>
                            <TableCell>
                                <div className="flex flex-col">
                                    <span
                                        className={`text-sm font-semibold ${task.is_done ? 'text-muted-foreground line-through' : ''}`}
                                    >
                                        {task.title}
                                    </span>
                                    {task.estimated_time && (
                                        <span className="text-xs text-muted-foreground">
                                            {task.estimated_time} min
                                        </span>
                                    )}
                                </div>
                            </TableCell>
                            <TableCell>
                                <Badge
                                    variant="outline"
                                    className={`border text-[10px] font-black uppercase ${statusStyle[task.status] || 'bg-muted'}`}
                                >
                                    {enumLabel(
                                        t,
                                        TASK_STATUS_LABEL_KEYS,
                                        task.status,
                                    )}
                                </Badge>
                            </TableCell>
                            <TableCell>
                                {task.priority ? (
                                    <Badge
                                        variant="outline"
                                        className={`text-[10px] ${priorityStyle[task.priority] || ''}`}
                                    >
                                        {enumLabel(
                                            t,
                                            PRIORITY_LABEL_KEYS,
                                            task.priority,
                                        )}
                                    </Badge>
                                ) : (
                                    <span className="text-xs text-muted-foreground">
                                        —
                                    </span>
                                )}
                            </TableCell>
                            <TableCell className="text-xs">
                                {task.due_date ? (
                                    <span
                                        className={
                                            new Date(task.due_date) <
                                                new Date() && !task.is_done
                                                ? 'font-bold text-destructive'
                                                : ''
                                        }
                                    >
                                        {new Date(
                                            task.due_date,
                                        ).toLocaleDateString(
                                            locale === 'en' ? 'en-US' : 'es-ES',
                                        )}
                                    </span>
                                ) : (
                                    '—'
                                )}
                            </TableCell>
                            <TableCell>
                                {task.project ? (
                                    <Badge
                                        variant="secondary"
                                        className="text-[10px]"
                                        style={{
                                            backgroundColor: (
                                                task.project as any
                                            ).color
                                                ? `${(task.project as any).color}20`
                                                : undefined,
                                        }}
                                    >
                                        {task.project.name}
                                    </Badge>
                                ) : (
                                    <span className="text-xs text-muted-foreground">
                                        {t('personal.common.noProject')}
                                    </span>
                                )}
                            </TableCell>
                            <TableCell>
                                <div className="flex flex-wrap gap-1">
                                    {task.tags?.slice(0, 2).map((tag) => (
                                        <Badge
                                            key={tag}
                                            variant="secondary"
                                            className="px-1 text-[9px]"
                                        >
                                            {tag}
                                        </Badge>
                                    ))}
                                    {task.tags && task.tags.length > 2 && (
                                        <span className="text-[10px] text-muted-foreground">
                                            +{task.tags.length - 2}
                                        </span>
                                    )}
                                </div>
                            </TableCell>
                            <TableCell onClick={(e) => e.stopPropagation()}>
                                <div className="flex gap-1">
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-7 w-7"
                                        onClick={() => onTaskClick?.(task)}
                                    >
                                        <Pencil className="h-3 w-3" />
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-7 w-7 text-destructive hover:text-destructive"
                                        onClick={() => handleDelete(task.id)}
                                    >
                                        <Trash className="h-3 w-3" />
                                    </Button>
                                </div>
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
    );
}
