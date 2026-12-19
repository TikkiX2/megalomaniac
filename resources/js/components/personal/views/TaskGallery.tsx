import { Calendar, Clock } from 'lucide-react';
import {
    PRIORITY_LABEL_KEYS,
    TASK_STATUS_LABEL_KEYS,
    enumLabel,
} from '@/components/personal/labels';
import { yooptaToText } from '@/components/tasks/yoopta';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { useTranslation } from '@/lib/i18n';
import type { PersonalTask } from '@/types/personal';

interface Props {
    tasks: PersonalTask[];
    onTaskClick?: (task: PersonalTask) => void;
}

export default function TaskGallery({ tasks, onTaskClick }: Props) {
    const { t, locale } = useTranslation();

    if (tasks.length === 0) {
        return (
            <div className="rounded-xl border border-dashed border-border bg-card py-12 text-center text-muted-foreground italic">
                {t('personal.gallery.empty')}
            </div>
        );
    }

    return (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {tasks.map((task) => (
                <Card
                    key={task.id}
                    className="group cursor-pointer overflow-hidden border-border bg-card transition-colors hover:border-primary/30"
                    onClick={() => onTaskClick?.(task)}
                >
                    <div
                        className="h-2 w-full"
                        style={{
                            backgroundColor:
                                (task.project as any)?.color || '#EF4444',
                        }}
                    />
                    <CardContent className="flex flex-col gap-3 p-4">
                        <div>
                            <h3 className="line-clamp-2 text-sm leading-tight font-bold">
                                {task.title}
                            </h3>
                            {yooptaToText(task.description) && (
                                <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                                    {yooptaToText(task.description).slice(
                                        0,
                                        80,
                                    )}
                                </p>
                            )}
                        </div>
                        <div className="flex flex-wrap gap-1">
                            <Badge
                                variant="outline"
                                className="text-[9px] font-black uppercase"
                            >
                                {enumLabel(
                                    t,
                                    TASK_STATUS_LABEL_KEYS,
                                    task.status,
                                )}
                            </Badge>
                            {task.priority && (
                                <Badge
                                    variant="secondary"
                                    className="text-[9px]"
                                >
                                    {enumLabel(
                                        t,
                                        PRIORITY_LABEL_KEYS,
                                        task.priority,
                                    )}
                                </Badge>
                            )}
                        </div>
                        {(task.due_date || task.estimated_time) && (
                            <div className="flex gap-3 text-xs text-muted-foreground">
                                {task.due_date && (
                                    <span className="flex items-center gap-1">
                                        <Calendar className="h-3 w-3" />
                                        {new Date(
                                            task.due_date,
                                        ).toLocaleDateString(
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
                        {task.project && (
                            <Badge
                                variant="secondary"
                                className="w-fit text-[10px]"
                            >
                                {task.project.name}
                            </Badge>
                        )}
                        {task.tags && task.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                                {task.tags.map((tag) => (
                                    <Badge
                                        key={tag}
                                        variant="outline"
                                        className="text-[8px]"
                                    >
                                        {tag}
                                    </Badge>
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>
            ))}
        </div>
    );
}
