import {
    TASK_STATUS_LABEL_KEYS,
    enumLabel,
} from '@/components/personal/labels';
import { Badge } from '@/components/ui/badge';
import { useTranslation } from '@/lib/i18n';
import type { PersonalTask } from '@/types/personal';

interface Props {
    tasks: PersonalTask[];
    onTaskClick?: (task: PersonalTask) => void;
}

export default function TaskTimeline({ tasks, onTaskClick }: Props) {
    const { t, locale } = useTranslation();
    const dateLocale = locale === 'en' ? 'en-US' : 'es-ES';
    const tasksWithDates = tasks.filter(
        (task) => task.start_date || task.due_date,
    );
    const tasksWithoutDates = tasks.filter(
        (task) => !task.start_date && !task.due_date,
    );

    if (tasksWithDates.length === 0) {
        return (
            <div className="flex flex-col gap-4">
                <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center">
                    <p className="text-muted-foreground italic">
                        {t('personal.timeline.empty')}
                    </p>
                    <p className="mt-2 text-xs text-muted-foreground">
                        {t('personal.timeline.showingUndated', {
                            count: tasks.length,
                        })}
                    </p>
                </div>
                {tasksWithoutDates.length > 0 && (
                    <div className="grid gap-2 md:grid-cols-2">
                        {tasksWithoutDates.map((task) => (
                            <button
                                key={task.id}
                                onClick={() => onTaskClick?.(task)}
                                className="rounded-lg border border-border bg-card p-3 text-left hover:bg-accent"
                            >
                                <p className="text-sm font-semibold">
                                    {task.title}
                                </p>
                                <Badge
                                    variant="outline"
                                    className="mt-1 text-[9px]"
                                >
                                    {enumLabel(
                                        t,
                                        TASK_STATUS_LABEL_KEYS,
                                        task.status,
                                    )}
                                </Badge>
                            </button>
                        ))}
                    </div>
                )}
            </div>
        );
    }

    // Compute timeline range
    const dates = tasksWithDates
        .flatMap(
            (task) =>
                [task.start_date, task.due_date].filter(Boolean) as string[],
        )
        .map((d) => new Date(d).getTime());
    const min = Math.min(...dates);
    const max = Math.max(...dates);
    const range = max - min || 86400000;
    const todayPos = ((Date.now() - min) / range) * 100;

    return (
        <div className="flex flex-col gap-4 overflow-auto rounded-xl border border-border bg-card p-4">
            <div className="flex justify-between text-xs text-muted-foreground">
                <span>{new Date(min).toLocaleDateString(dateLocale)}</span>
                <span>{t('personal.calendar.today')}</span>
                <span>{new Date(max).toLocaleDateString(dateLocale)}</span>
            </div>

            <div className="relative flex min-w-0 flex-col gap-2 md:min-w-[600px]">
                {/* Today line */}
                {todayPos >= 0 && todayPos <= 100 && (
                    <div
                        className="absolute top-0 bottom-0 z-10 w-0.5 bg-destructive/50"
                        style={{ left: `${todayPos}%` }}
                    />
                )}

                {tasksWithDates.map((task) => {
                    const start = task.start_date
                        ? new Date(task.start_date).getTime()
                        : task.due_date
                          ? new Date(task.due_date).getTime()
                          : min;
                    const end = task.due_date
                        ? new Date(task.due_date).getTime()
                        : start;
                    const left = ((start - min) / range) * 100;
                    const width = Math.max(2, ((end - start) / range) * 100);
                    const isDone = task.is_done;

                    return (
                        <div
                            key={task.id}
                            className="flex h-8 items-center gap-2"
                        >
                            <span className="w-40 shrink-0 truncate pr-2 text-right text-xs font-medium">
                                {task.title}
                            </span>
                            <div className="relative h-6 flex-1 rounded bg-muted">
                                <button
                                    onClick={() => onTaskClick?.(task)}
                                    className={`absolute flex h-6 items-center truncate rounded px-2 text-[10px] font-bold text-primary-foreground ${isDone ? 'bg-emerald-500' : 'bg-primary'} hover:opacity-80`}
                                    style={{
                                        left: `${left}%`,
                                        width: `${width}%`,
                                        minWidth: '40px',
                                    }}
                                    title={`${task.title} — ${enumLabel(t, TASK_STATUS_LABEL_KEYS, task.status)}`}
                                >
                                    {enumLabel(
                                        t,
                                        TASK_STATUS_LABEL_KEYS,
                                        task.status,
                                    )}
                                </button>
                            </div>
                        </div>
                    );
                })}
            </div>

            {tasksWithoutDates.length > 0 && (
                <div className="border-t border-border pt-4">
                    <p className="mb-2 text-xs font-black tracking-widest text-muted-foreground uppercase">
                        {t('personal.timeline.noDates', {
                            count: tasksWithoutDates.length,
                        })}
                    </p>
                    <div className="flex flex-wrap gap-2">
                        {tasksWithoutDates.map((task) => (
                            <button
                                key={task.id}
                                onClick={() => onTaskClick?.(task)}
                                className="rounded border border-border bg-muted px-2 py-1 text-xs hover:bg-accent"
                            >
                                {task.title}
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
