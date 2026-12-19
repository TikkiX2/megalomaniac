import { Star, X } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import { formatRating, RATING_MAX, RATING_MIN, RATING_STEP } from './shared';

interface RatingInputProps {
    value: number | null;
    onChange: (value: number | null) => void;
    disabled?: boolean;
}

const STARS = [0, 1, 2, 3, 4];

/**
 * 0–10 rating in 0.1 steps.
 *
 * The stars are a decorative read of the value; the range input is the
 * keyboard/mobile control and the clear button removes the rating entirely.
 * Nothing is nested inside a button, so focus order stays predictable.
 */
export default function RatingInput({
    value,
    onChange,
    disabled = false,
}: RatingInputProps) {
    const { t, locale } = useTranslation();
    const filledPercent =
        value === null
            ? 0
            : Math.min(100, Math.max(0, (value / RATING_MAX) * 100));

    return (
        <section className="space-y-2" aria-labelledby="media-rating-label">
            <div className="flex items-center justify-between gap-3">
                <span
                    id="media-rating-label"
                    className="text-[11px] font-black tracking-[0.18em] text-muted-foreground uppercase"
                >
                    {t('media.rating.title')}
                </span>

                <div className="flex items-center gap-2">
                    <span
                        aria-live="polite"
                        className="text-sm font-bold text-foreground tabular-nums"
                    >
                        {formatRating(value, t, locale)}
                    </span>
                    <button
                        type="button"
                        onClick={() => onChange(null)}
                        disabled={disabled || value === null}
                        aria-label={t('media.rating.clear')}
                        title={t('media.rating.clear')}
                        className="rounded-full p-1 text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40 motion-reduce:transition-none"
                    >
                        <X aria-hidden className="h-3.5 w-3.5" />
                    </button>
                </div>
            </div>

            <div
                aria-hidden
                className="relative flex w-fit gap-1 text-muted-foreground/40"
            >
                {STARS.map((star) => (
                    <Star key={star} className="h-5 w-5" />
                ))}

                <div
                    className="absolute inset-y-0 left-0 flex gap-1 overflow-hidden text-primary"
                    style={{ width: `${filledPercent}%` }}
                >
                    {STARS.map((star) => (
                        <Star
                            key={star}
                            className="h-5 w-5 shrink-0 fill-current"
                        />
                    ))}
                </div>
            </div>

            <input
                type="range"
                min={RATING_MIN}
                max={RATING_MAX}
                step={RATING_STEP}
                value={value ?? RATING_MIN}
                disabled={disabled}
                onChange={(event) => onChange(Number(event.target.value))}
                aria-label={t('media.rating.rangeLabel')}
                aria-valuetext={formatRating(value, t, locale)}
                className="h-9 w-full cursor-pointer accent-primary disabled:cursor-not-allowed disabled:opacity-50"
            />
        </section>
    );
}
