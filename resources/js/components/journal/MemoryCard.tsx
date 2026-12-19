import { Link } from '@inertiajs/react';
import { Lock } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';

export interface JournalMemory {
    date: string;
    excerpt: string | null;
    moments_count?: number;
    is_private: boolean;
    photo_url?: string | null;
    locked?: boolean;
}

/**
 * A memory as it comes from the search and review endpoints, where the same
 * shape serves both days and moments.
 */
export interface JournalMemoryRef extends JournalMemory {
    id: number;
    type: 'day' | 'moment';
}

interface MemoryCardProps {
    memory: JournalMemory;
    href?: string;
}

function dateParts(
    date: string,
    locale: 'es' | 'en',
): { day: string; month: string; year: string } {
    const [year, month, day] = date.split('-').map(Number);

    if (!year || !month || !day) {
        return { day: day ? String(day) : '—', month: '', year: '' };
    }

    const monthLabel = new Date(year, month - 1, 1).toLocaleDateString(
        locale === 'en' ? 'en-US' : 'es-AR',
        { month: 'short' },
    );

    return {
        day: String(day).padStart(2, '0'),
        month: monthLabel,
        year: String(year),
    };
}

export default function MemoryCard({ memory, href }: MemoryCardProps) {
    const { t, locale } = useTranslation();
    const { day, month, year } = dateParts(memory.date, locale);
    const count = memory.moments_count ?? 0;

    return (
        <Link
            href={href ?? `/diario/${memory.date}`}
            className="group flex gap-3 rounded-lg border border-border bg-card/40 p-3 transition-colors outline-none hover:border-primary/40 focus-visible:ring-3 focus-visible:ring-primary/40"
        >
            <time
                dateTime={memory.date}
                className="flex w-14 shrink-0 flex-col items-center self-start rounded-md border border-border bg-background/60 px-1 py-1.5 text-center"
            >
                <span className="text-lg leading-none font-bold text-foreground/90 tabular-nums">
                    {day}
                </span>
                <span className="mt-1 text-[10px] font-black tracking-widest text-primary uppercase">
                    {month}
                </span>
                <span className="text-[10px] text-muted-foreground tabular-nums">
                    {year}
                </span>
            </time>

            <div className="min-w-0 flex-1">
                {memory.locked ? (
                    <p className="flex items-center gap-1.5 text-[15px] leading-relaxed text-muted-foreground italic">
                        <Lock
                            aria-hidden="true"
                            className="size-3.5 shrink-0"
                        />
                        {t('journal.common.privateLocked')}
                    </p>
                ) : memory.excerpt ? (
                    <p className="line-clamp-3 text-[15px] leading-relaxed text-foreground/80">
                        {memory.excerpt}
                    </p>
                ) : (
                    <p className="text-[15px] leading-relaxed text-muted-foreground italic">
                        {t('journal.common.noText')}
                    </p>
                )}

                {(count > 0 || (memory.is_private && !memory.locked)) && (
                    <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                        {count > 0 && (
                            <span className="tabular-nums">
                                {count === 1
                                    ? t('journal.memory.momentsOne')
                                    : t('journal.memory.momentsMany', {
                                          count,
                                      })}
                            </span>
                        )}

                        {memory.is_private && !memory.locked && (
                            <span className="flex items-center gap-1">
                                <Lock aria-hidden="true" className="size-3" />
                                {t('journal.common.private')}
                            </span>
                        )}
                    </p>
                )}
            </div>

            {!memory.locked && memory.photo_url ? (
                <img
                    src={memory.photo_url}
                    alt=""
                    loading="lazy"
                    className="size-16 shrink-0 self-center rounded-md border border-border object-cover"
                />
            ) : null}
        </Link>
    );
}
