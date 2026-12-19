import { Head, Link, router } from '@inertiajs/react';
import { Dices, History } from 'lucide-react';
import { useState } from 'react';
import JournalSubnav from '@/components/journal/JournalSubnav';
import MemoryCard from '@/components/journal/MemoryCard';
import type { JournalMemoryRef } from '@/components/journal/MemoryCard';
import ReflectionCard, {
    ReflectionHistory,
} from '@/components/journal/ReflectionCard';
import type { JournalReflectionData } from '@/components/journal/ReflectionCard';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/lib/i18n';

interface JournalReviewProps {
    onThisDay: JournalMemoryRef[];
    random: JournalMemoryRef | null;
    today: string;
    weekStart: string;
    reflection: JournalReflectionData | null;
    reflections: JournalReflectionData[];
}

function formatLongDate(date: string, locale: 'es' | 'en'): string {
    const [year, month, day] = date.split('-').map(Number);

    return new Date(year, month - 1, day).toLocaleDateString(
        locale === 'en' ? 'en-US' : 'es-AR',
        {
            day: 'numeric',
            month: 'long',
        },
    );
}

export default function JournalReview({
    onThisDay,
    random,
    today,
    weekStart,
    reflection,
    reflections,
}: JournalReviewProps) {
    const { t, locale } = useTranslation();
    const [shuffling, setShuffling] = useState(false);

    const shuffle = () => {
        router.reload({
            only: ['random'],
            onStart: () => setShuffling(true),
            onFinish: () => setShuffling(false),
        });
    };

    return (
        <>
            <Head title={t('journal.review.metaTitle')} />
            <div className="mx-auto w-full max-w-3xl p-4 md:p-6">
                <header className="mb-6 flex flex-col gap-1">
                    <p className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                        {t('journal.kicker')}
                    </p>
                    <div className="flex items-baseline justify-between gap-3">
                        <h1 className="text-xl font-semibold text-foreground/90">
                            {t('journal.review.title')}
                        </h1>
                        <p className="text-[11px] text-muted-foreground">
                            {formatLongDate(today, locale)}
                        </p>
                    </div>
                </header>

                <JournalSubnav />

                <ReflectionCard reflection={reflection} weekStart={weekStart} />

                <ReflectionHistory reflections={reflections} />

                <section aria-labelledby="review-on-this-day" className="mb-10">
                    <h2
                        id="review-on-this-day"
                        className="mb-2 flex items-center gap-2 px-1 text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                    >
                        <History aria-hidden="true" className="size-3.5" />
                        {t('journal.review.onThisDay')}
                    </h2>

                    {onThisDay.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-border px-4 py-10 text-center">
                            <p className="text-sm font-semibold text-foreground/90">
                                {t('journal.review.onThisDayEmptyTitle')}
                            </p>
                            <p className="mt-1 text-[13px] text-muted-foreground">
                                {t('journal.review.onThisDayEmptyDesc')}
                            </p>
                        </div>
                    ) : (
                        <div className="flex flex-col gap-2">
                            {onThisDay.map((memory) => (
                                <MemoryCard
                                    key={`${memory.type}-${memory.id}`}
                                    memory={memory}
                                    href={`/diario/${memory.date}`}
                                />
                            ))}
                        </div>
                    )}
                </section>

                <section aria-labelledby="review-random">
                    <div className="mb-2 flex items-center justify-between gap-2 px-1">
                        <h2
                            id="review-random"
                            className="flex items-center gap-2 text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                        >
                            <Dices aria-hidden="true" className="size-3.5" />
                            {t('journal.review.randomTitle')}
                        </h2>
                        {random !== null && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={shuffle}
                                disabled={shuffling}
                                className="min-h-11"
                            >
                                {t('journal.review.another')}
                            </Button>
                        )}
                    </div>

                    {random === null ? (
                        <div className="rounded-lg border border-dashed border-border px-4 py-10 text-center">
                            <p className="text-sm font-semibold text-foreground/90">
                                {t('journal.review.randomEmptyTitle')}
                            </p>
                            <p className="mt-1 text-[13px] text-muted-foreground">
                                {t('journal.review.randomEmptyDesc')}
                            </p>
                            <Button asChild className="mt-4 min-h-11">
                                <Link href="/diario">
                                    {t('journal.all.writeToday')}
                                </Link>
                            </Button>
                        </div>
                    ) : (
                        <MemoryCard
                            key={`${random.type}-${random.id}`}
                            memory={random}
                            href={`/diario/${random.date}`}
                        />
                    )}
                </section>
            </div>
        </>
    );
}
