import { Head, Link } from '@inertiajs/react';
import { Flame } from 'lucide-react';
import CalendarGrid from '@/components/journal/CalendarGrid';
import type { JournalCalendarDay } from '@/components/journal/CalendarGrid';
import JournalSubnav from '@/components/journal/JournalSubnav';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/lib/i18n';
import { cn } from '@/lib/utils';

interface JournalCalendarProps {
    month: string;
    days: JournalCalendarDay[];
    streak: number;
    today: string;
    prevMonth: string;
    nextMonth: string;
}

function formatMonth(month: string, locale: 'es' | 'en'): string {
    const [year, monthNumber] = month.split('-').map(Number);

    return new Date(year, monthNumber - 1, 1).toLocaleDateString(
        locale === 'en' ? 'en-US' : 'es-AR',
        {
            month: 'long',
            year: 'numeric',
        },
    );
}

export default function JournalCalendar({
    month,
    days,
    streak,
    today,
    prevMonth,
    nextMonth,
}: JournalCalendarProps) {
    const { t, locale } = useTranslation();

    return (
        <>
            <Head title={t('journal.calendar.metaTitle')} />
            <div className="mx-auto w-full max-w-3xl px-2 py-4 md:p-6">
                <header className="mb-6 flex flex-col gap-3">
                    <div>
                        <p className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                            {t('journal.kicker')}
                        </p>
                        <h1 className="text-xl font-semibold text-foreground/90">
                            {t('journal.calendar.title')}
                        </h1>
                    </div>

                    <div className="flex items-center gap-3">
                        <Button
                            asChild
                            variant="ghost"
                            size="icon"
                            className="size-11"
                        >
                            <Link
                                href={`/diario/calendario?month=${prevMonth}`}
                                aria-label={t('journal.calendar.prevMonth')}
                            >
                                <span
                                    aria-hidden="true"
                                    className="text-2xl leading-none"
                                >
                                    ‹
                                </span>
                            </Link>
                        </Button>

                        <p className="flex-1 text-center text-sm font-semibold text-foreground/90 first-letter:uppercase">
                            {formatMonth(month, locale)}
                        </p>

                        <Button
                            asChild
                            variant="ghost"
                            size="icon"
                            className="size-11"
                        >
                            <Link
                                href={`/diario/calendario?month=${nextMonth}`}
                                aria-label={t('journal.calendar.nextMonth')}
                            >
                                <span
                                    aria-hidden="true"
                                    className="text-2xl leading-none"
                                >
                                    ›
                                </span>
                            </Link>
                        </Button>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                        <Button
                            asChild
                            variant="ghost"
                            size="sm"
                            className="min-h-11 text-muted-foreground"
                        >
                            <Link href="/diario/calendario">
                                {t('journal.calendar.currentMonth')}
                            </Link>
                        </Button>

                        <p
                            className={cn(
                                'flex items-center gap-2 text-sm tabular-nums',
                                streak === 0
                                    ? 'text-muted-foreground'
                                    : 'text-foreground/90',
                            )}
                            aria-label={t('journal.rail.streakAria')}
                        >
                            <Flame
                                aria-hidden="true"
                                className={cn(
                                    'size-4',
                                    streak === 0
                                        ? 'text-muted-foreground'
                                        : 'text-primary',
                                )}
                            />
                            {streak === 0
                                ? t('journal.rail.noStreak')
                                : streak === 1
                                  ? t('journal.rail.streakOne')
                                  : t('journal.rail.streakMany', {
                                        count: streak,
                                    })}
                        </p>
                    </div>
                </header>

                <JournalSubnav />

                <section
                    aria-label={t('journal.calendar.monthAria')}
                    className="rounded-lg border border-border bg-card/40 px-2 py-3 md:p-4"
                >
                    <CalendarGrid month={month} days={days} today={today} />
                </section>

                <div className="mt-6 flex justify-center">
                    <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="min-h-11"
                    >
                        <Link href={`/diario/${today}`}>
                            {t('journal.calendar.goToday')}
                        </Link>
                    </Button>
                </div>
            </div>
        </>
    );
}
