import { Star } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import type { MediaSessionItem } from '@/types/media';
import type { MediaLocale, MediaTranslate } from './shared';
import { formatDateLabel, formatRatingValue } from './shared';

interface MediaSessionRowProps {
    session: MediaSessionItem;
}

/** `15 nov 2026`, accepting both `Y-m-d` and full ISO timestamps. */
function shortDate(value: string, locale: MediaLocale): string {
    return formatDateLabel(value.slice(0, 10), locale);
}

/**
 * One finished cycle of the work.
 *
 * `started_at`/`finished_at` are nullable on purpose: older rows may have been
 * snapshotted without dates, so the row falls back to the creation timestamp
 * and finally to an explicit "sin fechas" copy instead of hiding.
 */
function sessionDates(
    session: MediaSessionItem,
    t: MediaTranslate,
    locale: MediaLocale,
): string {
    const { started_at: started, finished_at: finished } = session;

    if (started !== null && finished !== null) {
        return `${shortDate(started, locale)} — ${shortDate(finished, locale)}`;
    }

    if (finished !== null) {
        return t('media.sessions.finishedAt', {
            date: shortDate(finished, locale),
        });
    }

    if (started !== null) {
        return t('media.sessions.startedAt', {
            date: shortDate(started, locale),
        });
    }

    if (session.created_at !== null) {
        return t('media.sessions.recordedAt', {
            date: shortDate(session.created_at, locale),
        });
    }

    return t('media.sessions.noDates');
}

/** `12 episodios`, or `null` when the run was stored without a total. */
function sessionProgress(session: MediaSessionItem): string | null {
    if (session.progress_total === null) {
        return null;
    }

    return `${session.progress_total} ${session.unit_label ?? ''}`.trim();
}

export default function MediaSessionRow({ session }: MediaSessionRowProps) {
    const { t, locale } = useTranslation();
    const progress = sessionProgress(session);

    return (
        <li className="rounded-xl border border-border bg-card/60 px-3 py-2.5">
            <div className="flex items-start justify-between gap-3">
                <p className="min-w-0 text-[11px] font-bold text-foreground">
                    {sessionDates(session, t, locale)}
                </p>

                {session.rating !== null && (
                    <span
                        className="inline-flex shrink-0 items-center gap-1 text-[11px] font-black text-primary"
                        aria-label={t('media.sessions.ratingAria', {
                            value: formatRatingValue(session.rating, locale),
                        })}
                    >
                        <Star aria-hidden className="h-3 w-3 fill-primary" />
                        {formatRatingValue(session.rating, locale)}
                    </span>
                )}
            </div>

            {progress !== null && (
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {progress}
                </p>
            )}

            {session.review_text !== null && session.review_text !== '' && (
                <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                    {session.review_text}
                </p>
            )}
        </li>
    );
}
