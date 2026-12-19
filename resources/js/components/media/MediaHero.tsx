import { ArrowRight, Star } from 'lucide-react';
import type { ReactNode } from 'react';
import { Progress } from '@/components/ui/progress';
import { useTranslation } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { MediaEntrySummary } from '@/types/media';
import { CoverImage } from './MediaPoster';
import {
    cardAriaLabel,
    formatProgress,
    formatRatingValue,
    heroReviewLabel,
    progressAriaLabel,
    progressFillMotion,
} from './shared';
import StatusBadge from './StatusBadge';

interface MediaHeroProps {
    hero: MediaEntrySummary | null;
    onOpen: (id: number) => void;
    selected?: boolean;
}

/**
 * "Keep going" band above the library.
 *
 * Two panels on wide screens: the artwork and the next step on the left, the
 * review excerpt and the rating on the right. The whole band is a single
 * button, so it opens the same detail sheet as every card. The page only
 * renders it when the list is not narrowed by filters, because the hero
 * always speaks for the whole library; with no in-progress entry it renders
 * nothing at all.
 */
export default function MediaHero({
    hero,
    onOpen,
    selected = false,
}: MediaHeroProps) {
    const { t, locale } = useTranslation();

    if (hero === null) {
        return null;
    }

    const hasAside = hero.rating !== null || hero.review_excerpt !== null;
    const reviewLabel = heroReviewLabel(hero.review_excerpt);
    // The whole band is the button, so the quote has to travel inside the
    // accessible name; otherwise the visible review panel is skipped.
    const cardLabel = cardAriaLabel(hero, t, locale);
    const ariaLabel =
        reviewLabel === null
            ? t('media.hero.ariaLabel', { label: cardLabel })
            : t('media.hero.ariaLabelWithReview', {
                  label: cardLabel,
                  review: reviewLabel,
              });

    return (
        <button
            type="button"
            onClick={() => onOpen(hero.id)}
            aria-label={ariaLabel}
            aria-current={selected ? 'true' : undefined}
            className={cn(
                'group relative block w-full animate-in overflow-hidden rounded-2xl border bg-card text-left shadow-lg shadow-black/40 transition-colors duration-500 fade-in-0 outline-none slide-in-from-bottom-2 hover:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:animate-none motion-reduce:transition-none',
                selected
                    ? 'border-primary ring-2 ring-primary/30'
                    : 'border-border',
            )}
        >
            <div
                aria-hidden
                className="absolute inset-0 scale-105 opacity-40 blur-sm"
            >
                <CoverImage entry={hero} />
            </div>
            <div
                aria-hidden
                className="absolute inset-0 bg-gradient-to-r from-background via-background/90 to-background/60"
            />

            <div
                className={cn(
                    'relative grid gap-4 p-5 sm:p-6',
                    hasAside &&
                        'lg:grid-cols-[minmax(0,1fr)_15rem] lg:items-center lg:gap-6',
                )}
            >
                <div className="min-w-0 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 text-[10px] font-black tracking-[0.25em] text-primary uppercase">
                            {t('media.hero.continue')}
                            <ArrowRight
                                aria-hidden
                                className="h-3 w-3 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
                            />
                        </span>
                        <StatusBadge
                            status={hero.status}
                            label={hero.status_label}
                        />
                    </div>

                    <div className="space-y-1">
                        <p className="text-[10px] font-black tracking-[0.2em] text-muted-foreground/80 uppercase">
                            {hero.type_label}
                        </p>
                        <h2 className="line-clamp-2 text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">
                            {hero.title}
                        </h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                        {hero.year !== null && <HeroPill>{hero.year}</HeroPill>}
                        {hero.creator !== null && (
                            <HeroPill className="max-w-[14rem] truncate">
                                {hero.creator}
                            </HeroPill>
                        )}
                        <HeroPill>{hero.external_source_label}</HeroPill>
                        {hero.favorite && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-muted-foreground">
                                <Star
                                    aria-hidden
                                    className="h-3 w-3 fill-primary text-primary"
                                />
                                {t('media.favorite.badge')}
                            </span>
                        )}
                    </div>

                    <div className="max-w-sm space-y-1.5">
                        <Progress
                            value={hero.progress_percent}
                            aria-label={progressAriaLabel(hero, t)}
                            aria-valuenow={hero.progress_percent}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            className={cn(
                                'h-1.5 bg-background/70',
                                progressFillMotion,
                            )}
                        />
                        <div className="flex items-center justify-between text-[11px] font-bold text-muted-foreground">
                            <span className="truncate">
                                {formatProgress(hero) ||
                                    t('media.progress.none')}
                            </span>
                            <span className="tabular-nums">
                                {hero.progress_percent}%
                            </span>
                        </div>
                    </div>
                </div>

                {hasAside && (
                    <div className="min-w-0 space-y-2 border-t border-border/70 pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
                        <div className="flex items-baseline gap-1.5">
                            <Star
                                aria-hidden
                                className="h-4 w-4 shrink-0 translate-y-0.5 fill-primary text-primary"
                            />
                            {hero.rating === null ? (
                                <span className="text-xs font-bold text-muted-foreground">
                                    {t('media.rating.unrated')}
                                </span>
                            ) : (
                                <>
                                    <span className="text-lg font-extrabold text-foreground tabular-nums">
                                        {formatRatingValue(hero.rating, locale)}
                                    </span>
                                    <span className="text-[11px] font-bold text-muted-foreground">
                                        {t('media.rating.outOf')}
                                    </span>
                                </>
                            )}
                        </div>

                        {hero.review_excerpt !== null && (
                            <div className="space-y-1">
                                <p className="text-[10px] font-black tracking-[0.2em] text-muted-foreground/80 uppercase">
                                    {t('media.hero.yourReview')}
                                </p>
                                <p className="line-clamp-4 text-xs leading-relaxed text-muted-foreground italic">
                                    {hero.review_excerpt}
                                </p>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </button>
    );
}

interface HeroPillProps {
    children: ReactNode;
    className?: string;
}

/** Quiet metadata chip that keeps the title as the only loud element. */
function HeroPill({ children, className }: HeroPillProps) {
    return (
        <span
            className={cn(
                'rounded-full border border-border/70 bg-background/50 px-2 py-0.5 text-[10px] font-bold text-muted-foreground',
                className,
            )}
        >
            {children}
        </span>
    );
}
