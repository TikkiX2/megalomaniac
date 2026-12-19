import { router } from '@inertiajs/react';
import { Calendar, Trash } from 'lucide-react';
import {
    PRIORITY_LABEL_KEYS,
    TASK_STATUS_LABEL_KEYS,
    enumLabel,
} from '@/components/personal/labels';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { useTranslation } from '@/lib/i18n';
import type { PersonalTask } from '@/types/personal';

interface Props {
    tasks: PersonalTask[];
    groupBy?: string | null;
    onTaskClick?: (task: PersonalTask) => void;
}

const NO_PROJECT_GROUP = '__no_project__';
const NO_STATUS_GROUP = '__no_status__';
const ALL_GROUP = '__all__';

export default function TaskList({ tasks, groupBy, onTaskClick }: Props) {
    const { t, locale } = useTranslation();
    const handleToggle = (task: PersonalTask) => {
        const isDone = task.is_done;
        router.patch(
            `/personal/tasks/${task.id}`,
            { status: isDone ? 'Pending' : 'Done' },
            { preserveScroll: true },
        );
    };

    const grouped: Record<string, PersonalTask[]> = {};
    if (groupBy === 'project_id' || groupBy === 'project') {
        tasks.forEach((task) => {
            const key = task.project?.name ?? NO_PROJECT_GROUP;
            grouped[key] = grouped[key] || [];
            grouped[key].push(task);
        });
    } else if (groupBy === 'status') {
        tasks.forEach((task) => {
            const key = task.status || NO_STATUS_GROUP;
            grouped[key] = grouped[key] || [];
            grouped[key].push(task);
        });
    } else {
        grouped[ALL_GROUP] = tasks;
    }

    if (tasks.length === 0) {
        return (
            <div className="rounded-xl border border-dashed border-border bg-card py-12 text-center text-muted-foreground italic">
                {t('personal.list.empty')}
            </div>
        );
    }

    const groupLabel = (group: string) => {
        if (group === NO_PROJECT_GROUP) {
            return t('personal.common.noProject');
        }
        if (group === NO_STATUS_GROUP) {
            return t('personal.tasks.noStatus');
        }
        if (group === ALL_GROUP) {
            return t('personal.list.all');
        }
        if (groupBy === 'status') {
            return enumLabel(t, TASK_STATUS_LABEL_KEYS, group);
        }

        return group;
    };

    return (
        <div className="flex flex-col gap-6">
            {Object.entries(grouped).map(([group, groupTasks]) => (
                <div key={group} className="flex flex-col gap-2">
                    <h3 className="flex items-center gap-2 text-xs font-black tracking-widest text-muted-foreground uppercase">
                        {groupLabel(group)}{' '}
                        <Badge variant="secondary" className="text-[10px]">
                            {groupTasks.length}
                        </Badge>
                    </h3>
                    <div className="flex flex-col gap-1 overflow-hidden rounded-xl border border-border bg-card">
                        {groupTasks.map((task) => (
                            <div
                                key={task.id}
                                className="group flex items-center gap-3 border-b border-border p-3 last:border-0 hover:bg-accent"
                            >
                                <Checkbox
                                    checked={task.is_done}
                                    onCheckedChange={() => handleToggle(task)}
                                />
                                <button
                                    onClick={() => onTaskClick?.(task)}
                                    className="flex-1 text-left"
                                >
                                    <p
                                        className={`text-sm font-medium ${task.is_done ? 'text-muted-foreground line-through' : ''}`}
                                    >
                                        {task.title}
                                    </p>
                                    <div className="mt-1 flex flex-wrap gap-2">
                                        {task.priority && (
                                            <Badge
                                                variant="outline"
                                                className="text-[9px]"
                                            >
                                                {enumLabel(
                                                    t,
                                                    PRIORITY_LABEL_KEYS,
                                                    task.priority,
                                                )}
                                            </Badge>
                                        )}
                                        {task.due_date && (
                                            <span className="flex items-center gap-1 text-xs text-muted-foreground">
                                                <Calendar className="h-3 w-3" />
                                                {new Date(
                                                    task.due_date,
                                                ).toLocaleDateString(
                                                    locale === 'en'
                                                        ? 'en-US'
                                                        : 'es-ES',
                                                )}
                                            </span>
                                        )}
                                        {task.project && (
                                            <Badge
                                                variant="secondary"
                                                className="text-[9px]"
                                            >
                                                {task.project.name}
                                            </Badge>
                                        )}
                                    </div>
                                </button>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 shrink-0 opacity-0 group-hover:opacity-100"
                                    onClick={() => {
                                        if (
                                            confirm(
                                                t(
                                                    'personal.tasks.deleteConfirmShort',
                                                ),
                                            )
                                        )
                                            router.delete(
                                                `/personal/tasks/${task.id}`,
                                                { preserveScroll: true },
                                            );
                                    }}
                                >
                                    <Trash className="h-3 w-3 text-destructive" />
                                </Button>
                            </div>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}
