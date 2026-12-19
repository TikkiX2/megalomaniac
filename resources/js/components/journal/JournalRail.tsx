import { Link } from '@inertiajs/react';
import { Flame, History } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import CalendarGrid from './CalendarGrid';
import type { JournalCalendarDay } from './CalendarGrid';
import type { JournalMemory } from './MemoryCard';

interface JournalRailProps {
    month: string;
    days: JournalCalendarDay[];
    streak: number;
    today: string;
    onThisDay?: JournalMemory | null;
    showTeaser?: boolean;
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

export default function JournalRail({
    month,
    days,
    streak,
    today,
    onThisDay = null,
    showTeaser = true,
}: JournalRailProps) {
    const { t, locale } = useTranslation();

    return (
        <aside className="flex flex-col gap-4">
            <section className="rounded-lg border border-border bg-card/60 p-3">
                <header className="mb-2 flex items-baseline justify-between gap-2">
                    <p className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                        {formatMonth(month, locale)}
                    </p>
                    <Link
                        href={`/diario/calendario?month=${month}`}
                        className="rounded-sm text-[11px] text-muted-foreground transition-colors outline-none hover:text-foreground/90 focus-visible:ring-3 focus-visible:ring-primary/40"
                    >
                        {t('journal.rail.viewCalendar')}
                    </Link>
                </header>

                <CalendarGrid compact month={month} days={days} today={today} />
            </section>

            <section
                className={cn(
                    'flex items-center gap-3 rounded-lg border border-border bg-card/60 p-3',
                    streak === 0
                        ? 'text-muted-foreground'
                        : 'text-foreground/90',
                )}
                aria-label={t('journal.rail.streakAria')}
            >
                <Flame
                    aria-hidden="true"
                    className={cn(
                        'size-4 shrink-0',
                        streak === 0 ? 'text-muted-foreground' : 'text-primary',
                    )}
                />
                <div className="min-w-0">
                    <p className="text-sm font-semibold tabular-nums">
                        {streak === 0
                            ? t('journal.rail.noStreak')
                            : streak === 1
                              ? t('journal.rail.streakOne')
                              : t('journal.rail.streakMany', {
                                    count: streak,
                                })}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                        {streak === 0
                            ? t('journal.rail.writeToday')
                            : t('journal.rail.daysWithContent')}
                    </p>
                </div>
            </section>

            {showTeaser && (
                <section
                    data-slot="repaso-teaser"
                    className="rounded-lg border border-border bg-card/60 p-3"
                >
                    <header className="mb-2 flex items-baseline justify-between gap-2">
                        <p className="flex items-center gap-1.5 text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                            <History aria-hidden="true" className="size-3.5" />
                            {t('journal.rail.review')}
                        </p>
                        <Link
                            href="/diario/repaso"
                            className="rounded-sm text-[11px] text-muted-foreground transition-colors outline-none hover:text-foreground/90 focus-visible:ring-3 focus-visible:ring-primary/40"
                        >
                            {t('journal.rail.viewReview')}
                        </Link>
                    </header>

                    {onThisDay === null ? (
                        <p className="text-[11px] text-muted-foreground">
                            {t('journal.rail.onThisDayEmpty')}
                        </p>
                    ) : (
                        <Link
                            href="/diario/repaso"
                            className="block rounded-md outline-none focus-visible:ring-3 focus-visible:ring-primary/40"
                        >
                            <time
                                dateTime={onThisDay.date}
                                className="text-[10px] font-black tracking-widest text-primary uppercase tabular-nums"
                            >
                                {onThisDay.date.slice(0, 4)}
                            </time>
                            <p className="mt-1 line-clamp-3 text-[13px] leading-relaxed text-foreground/80">
                                {onThisDay.excerpt ||
                                    t('journal.common.noText')}
                            </p>
                        </Link>
                    )}
                </section>
            )}
        </aside>
    );
}
