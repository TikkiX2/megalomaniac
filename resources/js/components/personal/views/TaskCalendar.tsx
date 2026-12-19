import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import type { PersonalTask } from '@/types/personal';

interface Props {
    tasks: PersonalTask[];
    onTaskClick?: (task: PersonalTask) => void;
    onDateClick?: (date: string) => void;
}

const WEEKDAY_KEYS: TranslationKey[] = [
    'personal.calendar.weekdays.mon',
    'personal.calendar.weekdays.tue',
    'personal.calendar.weekdays.wed',
    'personal.calendar.weekdays.thu',
    'personal.calendar.weekdays.fri',
    'personal.calendar.weekdays.sat',
    'personal.calendar.weekdays.sun',
];

export default function TaskCalendar({
    tasks,
    onTaskClick,
    onDateClick,
}: Props) {
    const { t, locale } = useTranslation();
    const [current, setCurrent] = useState(() => new Date());

    const year = current.getFullYear();
    const month = current.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    // Adjust: Monday=0
    const startOffset = firstDay === 0 ? 6 : firstDay - 1;

    const days: (number | null)[] = Array(startOffset).fill(null);
    for (let d = 1; d <= daysInMonth; d++) days.push(d);
    while (days.length % 7 !== 0) days.push(null);

    const getTasksForDay = (day: number) => {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        return tasks.filter((task) => {
            const due = task.due_date ? task.due_date.slice(0, 10) : null;
            const start = task.start_date ? task.start_date.slice(0, 10) : null;
            return due === dateStr || start === dateStr;
        });
    };

    const isToday = (day: number) => {
        const now = new Date();
        return (
            now.getFullYear() === year &&
            now.getMonth() === month &&
            now.getDate() === day
        );
    };

    const monthName = current.toLocaleDateString(
        locale === 'en' ? 'en-US' : 'es-ES',
        { month: 'long', year: 'numeric' },
    );

    return (
        <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4">
            <div className="flex items-center justify-between">
                <h3 className="font-bold capitalize">{monthName}</h3>
                <div className="flex gap-1">
                    <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => setCurrent(new Date(year, month - 1, 1))}
                    >
                        <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrent(new Date())}
                    >
                        {t('personal.calendar.today')}
                    </Button>
                    <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => setCurrent(new Date(year, month + 1, 1))}
                    >
                        <ChevronRight className="h-4 w-4" />
                    </Button>
                </div>
            </div>

            <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg bg-border">
                {WEEKDAY_KEYS.map((d) => (
                    <div
                        key={d}
                        className="bg-muted py-2 text-center text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                    >
                        {t(d)}
                    </div>
                ))}
                {days.map((day, idx) => (
                    <div
                        key={idx}
                        className={`flex min-h-24 flex-col gap-1 p-1 ${day == null ? 'bg-muted/30' : 'cursor-pointer bg-card hover:bg-accent'} ${day != null && isToday(day) ? 'border border-primary/20 bg-primary/5' : ''}`}
                        onClick={() =>
                            day != null &&
                            onDateClick?.(
                                `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
                            )
                        }
                    >
                        {day != null && (
                            <>
                                <span
                                    className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${isToday(day) ? 'bg-primary text-primary-foreground' : ''}`}
                                >
                                    {day}
                                </span>
                                <div className="flex flex-col gap-0.5">
                                    {getTasksForDay(day)
                                        .slice(0, 3)
                                        .map((task) => (
                                            <button
                                                key={task.id}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onTaskClick?.(task);
                                                }}
                                                className="truncate rounded bg-primary/20 px-1 py-0.5 text-left text-[10px] leading-tight font-medium text-primary hover:bg-primary/30"
                                            >
                                                {task.title}
                                            </button>
                                        ))}
                                    {getTasksForDay(day).length > 3 && (
                                        <span className="text-[10px] text-muted-foreground">
                                            {t('personal.calendar.more', {
                                                count:
                                                    getTasksForDay(day).length -
                                                    3,
                                            })}
                                        </span>
                                    )}
                                </div>
                            </>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
}
