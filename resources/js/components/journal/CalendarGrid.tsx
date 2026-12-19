import { Link } from '@inertiajs/react';
import { Lock } from 'lucide-react';
import type { TranslationKey, TranslationReplacements } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { MOODS } from './MoodPicker';

export interface JournalCalendarDay {
    date: string;
    mood: number | null;
    public: boolean;
    moments: number;
}

interface CalendarGridProps {
    month: string;
    days: JournalCalendarDay[];
    today: string;
    compact?: boolean;
}

const WEEKDAY_KEYS: TranslationKey[] = [
    'journal.weekday.mon',
    'journal.weekday.tue',
    'journal.weekday.wed',
    'journal.weekday.thu',
    'journal.weekday.fri',
    'journal.weekday.sat',
    'journal.weekday.sun',
];

function formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = `${date.getMonth() + 1}`.padStart(2, '0');
    const day = `${date.getDate()}`.padStart(2, '0');

    return `${year}-${month}-${day}`;
}

function formatLongDate(date: Date, locale: string): string {
    return date.toLocaleDateString(locale === 'en' ? 'en-US' : 'es-AR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
    });
}

/**
 * Six weeks of cells, Monday first, including the leading and trailing days
 * of the adjacent months.
 */
function buildCells(
    month: string,
): { date: string; day: number; inMonth: boolean }[] {
    const [year, monthNumber] = month.split('-').map(Number);
    const first = new Date(year, monthNumber - 1, 1);
    const offset = (first.getDay() + 6) % 7;

    return Array.from({ length: 42 }, (_, index) => {
        const date = new Date(year, monthNumber - 1, index - offset + 1);

        return {
            date: formatDate(date),
            day: date.getDate(),
            inMonth: date.getMonth() === monthNumber - 1,
        };
    });
}

function describeDay(
    day: JournalCalendarDay,
    t: (key: TranslationKey, replacements?: TranslationReplacements) => string,
    locale: 'es' | 'en',
): string {
    const parts: string[] = [];

    if (day.moments > 0) {
        parts.push(
            day.moments === 1
                ? t('journal.calendar.momentsOne')
                : t('journal.calendar.momentsMany', { count: day.moments }),
        );
    }

    const mood = MOODS.find((entry) => entry.value === day.mood);

    if (mood !== undefined) {
        parts.push(
            t('journal.calendar.moodPrefix', {
                mood: t(mood.labelKey).toLocaleLowerCase(
                    locale === 'en' ? 'en' : 'es',
                ),
            }),
        );
    }

    return parts.join(' · ');
}

export default function CalendarGrid({
    month,
    days,
    today,
    compact = false,
}: CalendarGridProps) {
    const { t, locale } = useTranslation();
    const byDate = new Map(days.map((day) => [day.date, day]));
    const cells = buildCells(month);

    // Seven 44px targets need ~344px of usable width: a 320px viewport lands
    // near 39px, while everything from 360px up reaches 44px or more.
    return (
        <div
            role="group"
            className={cn('grid grid-cols-7', compact ? 'gap-1' : 'gap-0.5')}
            aria-label={t('journal.calendar.groupAria', { month })}
        >
            {WEEKDAY_KEYS.map((weekdayKey) => (
                <div
                    key={weekdayKey}
                    aria-hidden="true"
                    className={cn(
                        'pb-1 text-center text-[10px] font-black tracking-widest text-muted-foreground uppercase',
                        compact ? 'text-[9px]' : '',
                    )}
                >
                    {t(weekdayKey)}
                </div>
            ))}

            {cells.map((cell) => {
                const day = byDate.get(cell.date);

                if (!cell.inMonth) {
                    return (
                        <div
                            key={cell.date}
                            aria-hidden="true"
                            className={cn(
                                'flex flex-col items-center justify-center rounded-md text-muted-foreground/30',
                                compact
                                    ? 'aspect-square text-[11px]'
                                    : 'min-h-11 text-xs',
                            )}
                        >
                            {cell.day}
                        </div>
                    );
                }

                const isToday = cell.date === today;
                const hasContent = day !== undefined;
                const label = formatLongDate(
                    new Date(`${cell.date}T12:00:00`),
                    locale,
                );
                const description =
                    day === undefined ? '' : describeDay(day, t, locale);

                return (
                    <Link
                        key={cell.date}
                        href={`/diario/${cell.date}`}
                        title={
                            day?.public === true && description !== ''
                                ? description
                                : undefined
                        }
                        aria-label={
                            day === undefined
                                ? label
                                : day.public
                                  ? `${label}: ${description === '' ? t('journal.calendar.dayWithContent') : description}`
                                  : `${label}: ${t('journal.calendar.dayPrivate')}`
                        }
                        aria-current={isToday ? 'date' : undefined}
                        className={cn(
                            'relative flex flex-col items-center justify-center gap-0.5 rounded-md border border-transparent text-foreground/80 transition-colors outline-none hover:border-primary/40 hover:text-foreground focus-visible:ring-3 focus-visible:ring-primary/40',
                            compact
                                ? 'aspect-square text-[11px]'
                                : 'min-h-11 min-w-0 text-sm',
                            isToday
                                ? 'border-primary/60 text-foreground ring-1 ring-primary/60'
                                : '',
                        )}
                    >
                        <span className="font-semibold tabular-nums">
                            {cell.day}
                        </span>

                        {hasContent &&
                            (day.public ? (
                                <span
                                    aria-hidden="true"
                                    className={cn(
                                        'rounded-full bg-primary',
                                        compact ? 'size-1' : 'size-1.5',
                                    )}
                                />
                            ) : (
                                <Lock
                                    aria-hidden="true"
                                    className={cn(
                                        'text-muted-foreground',
                                        compact ? 'size-2.5' : 'size-3',
                                    )}
                                />
                            ))}
                    </Link>
                );
            })}
        </div>
    );
}
