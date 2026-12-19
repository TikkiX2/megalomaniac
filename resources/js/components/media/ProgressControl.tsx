import { router } from '@inertiajs/react';
import { Minus, Plus } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { useTranslation } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import media from '@/routes/media';
import { clampProgress, progressFillMotion } from './shared';

interface ProgressControlProps {
    entryId: number;
    current: number;
    total: number | null;
    /** Total in its string form: the editable draft of the input. */
    totalValue: string;
    unitLabel: string | null;
    percent: number;
    disabled?: boolean;
    onTotalChange: (value: string) => void;
    onChanged: () => void;
}

/**
 * Progress bump of the detail sheet.
 *
 * −/+ and the numeric input share one `current` payload; the server clamps an
 * overshoot and derives the status/dates, so the component never guesses.
 * The total is part of the editable draft of the sheet instead: it is typed
 * here and saved with the rest of the form, and the sheet's PATCH re-clamps
 * `current` when the total shrinks below it.
 */
export default function ProgressControl({
    entryId,
    current,
    total,
    totalValue,
    unitLabel,
    percent,
    disabled = false,
    onTotalChange,
    onChanged,
}: ProgressControlProps) {
    const { t } = useTranslation();
    const [posting, setPosting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [resetToken, setResetToken] = useState(0);

    const send = (value: number) => {
        if (posting || disabled) {
            return;
        }

        const next = clampProgress(value, total);

        if (next === current) {
            return;
        }

        setPosting(true);
        setError(null);

        router.post(
            media.progress(entryId).url,
            { current: next },
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => {
                    setError(null);
                    onChanged();
                },
                onError: () => {
                    // The field is keyed by `resetToken`, so a failure snaps
                    // it back to the last value the server confirmed.
                    setError(t('media.progress.updateError'));
                    setResetToken((token) => token + 1);
                },
                onFinish: () => setPosting(false),
            },
        );
    };

    return (
        <section
            className="space-y-2"
            aria-labelledby="media-progress-label"
            aria-busy={posting}
        >
            <div className="flex items-center justify-between gap-3">
                <span
                    id="media-progress-label"
                    className="text-[11px] font-black tracking-[0.18em] text-muted-foreground uppercase"
                >
                    {t('media.progress.title')}
                </span>
                <span className="text-sm font-bold text-foreground tabular-nums">
                    {percent}%
                </span>
            </div>
            <ProgressField
                key={`${entryId}-${current}-${resetToken}`}
                entryId={entryId}
                current={current}
                total={total}
                totalValue={totalValue}
                unitLabel={unitLabel}
                posting={posting}
                disabled={disabled}
                onSend={send}
                onTotalChange={onTotalChange}
            />
            <Progress
                value={percent}
                aria-label={t('media.progress.aria', { percent })}
                aria-valuenow={percent}
                aria-valuemin={0}
                aria-valuemax={100}
                className={cn('h-1.5 bg-secondary', progressFillMotion)}
            />
            {error !== null && (
                <p role="alert" className="text-xs font-bold text-destructive">
                    {error}
                </p>
            )}{' '}
        </section>
    );
}

interface ProgressFieldProps {
    entryId: number;
    current: number;
    total: number | null;
    totalValue: string;
    unitLabel: string | null;
    posting: boolean;
    disabled: boolean;
    onSend: (value: number) => void;
    onTotalChange: (value: string) => void;
}

/**
 * Local text state of the numeric input. It is keyed by `current` in the
 * parent, so a refetch after the POST remounts it with the server value.
 */
function ProgressField({
    entryId,
    current,
    total,
    totalValue,
    unitLabel,
    posting,
    disabled,
    onSend,
    onTotalChange,
}: ProgressFieldProps) {
    const { t } = useTranslation();
    const [draft, setDraft] = useState(String(current));
    const inputId = `media-progress-${entryId}`;
    const totalId = `media-progress-total-${entryId}`;
    const unitId = `media-progress-unit-${entryId}`;
    const unit = unitLabel ?? '';
    const locked = posting || disabled;

    const commitDraft = () => {
        const parsed = Number.parseInt(draft, 10);

        if (Number.isNaN(parsed)) {
            setDraft(String(current));

            return;
        }

        // Show the clamped value immediately; the server clamps again and is
        // the authority on whether the entry is finished.
        const next = clampProgress(parsed, total);

        setDraft(String(next));
        onSend(next);
    };

    return (
        <div className="flex items-center gap-2">
            <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => onSend(current - 1)}
                disabled={locked || current <= 0}
                aria-label={t('media.progress.decrease')}
                className="h-9 w-9 shrink-0 border-border bg-card"
            >
                <Minus aria-hidden className="h-4 w-4" />
            </Button>

            <label htmlFor={inputId} className="sr-only">
                {unit === ''
                    ? t('media.progress.currentLabel')
                    : t('media.progress.currentLabelUnit', { unit })}
            </label>
            <Input
                id={inputId}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={draft}
                onChange={(event) =>
                    setDraft(event.target.value.replace(/\D/g, ''))
                }
                onBlur={commitDraft}
                onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                        event.preventDefault();
                        commitDraft();
                    }
                }}
                disabled={locked}
                className="h-9 w-16 border-border bg-card px-2 text-center font-bold tabular-nums"
            />

            <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => onSend(current + 1)}
                disabled={
                    locked || (total !== null && total > 0 && current >= total)
                }
                aria-label={t('media.progress.increase')}
                className="h-9 w-9 shrink-0 border-border bg-card"
            >
                <Plus aria-hidden className="h-4 w-4" />
            </Button>

            <span
                aria-hidden
                className="shrink-0 text-sm text-muted-foreground"
            >
                /
            </span>

            <label htmlFor={totalId} className="sr-only">
                {unit === ''
                    ? t('media.progress.totalLabel')
                    : t('media.progress.totalLabelUnit', { unit })}
            </label>
            <Input
                id={totalId}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={totalValue}
                placeholder="—"
                aria-describedby={unit === '' ? undefined : unitId}
                onChange={(event) =>
                    // The column is an unsigned integer, so a 10+ digit total
                    // would overflow on a MySQL deployment.
                    onTotalChange(
                        event.target.value.replace(/\D/g, '').slice(0, 9),
                    )
                }
                disabled={locked}
                className="h-9 w-16 border-border bg-card px-2 text-center font-bold tabular-nums"
            />

            <span
                id={unitId}
                className="min-w-0 truncate text-sm text-muted-foreground"
            >
                {unit}
            </span>
        </div>
    );
}
