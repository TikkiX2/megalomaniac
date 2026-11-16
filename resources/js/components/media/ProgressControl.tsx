import { router } from '@inertiajs/react';
import { Minus, Plus } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import media from '@/routes/media';
import { clampProgress, progressFillMotion } from './shared';

interface ProgressControlProps {
    entryId: number;
    current: number;
    total: number | null;
    unitLabel: string | null;
    percent: number;
    onChanged: () => void;
}

/**
 * Progress bump of the detail sheet.
 *
 * −/+ and the numeric input share one `current` payload; the server clamps an
 * overshoot and derives the status/dates, so the component never guesses.
 */
export default function ProgressControl({
    entryId,
    current,
    total,
    unitLabel,
    percent,
    onChanged,
}: ProgressControlProps) {
    const [posting, setPosting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [resetToken, setResetToken] = useState(0);

    const send = (value: number) => {
        if (posting) {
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
                    setError(
                        'No se pudo actualizar el progreso. Inténtalo de nuevo.',
                    );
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
                    Progreso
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
                unitLabel={unitLabel}
                posting={posting}
                onSend={send}
            />
            <Progress
                value={percent}
                aria-label={`Progreso de la obra: ${percent}%`}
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
    unitLabel: string | null;
    posting: boolean;
    onSend: (value: number) => void;
}

/**
 * Local text state of the numeric input. It is keyed by `current` in the
 * parent, so a refetch after the POST remounts it with the server value.
 */
function ProgressField({
    entryId,
    current,
    total,
    unitLabel,
    posting,
    onSend,
}: ProgressFieldProps) {
    const [draft, setDraft] = useState(String(current));
    const inputId = `media-progress-${entryId}`;
    const unit = unitLabel ?? '';
    const totalLabel = total === null ? '—' : String(total);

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
                disabled={posting || current <= 0}
                aria-label="Restar uno al progreso"
                className="h-9 w-9 shrink-0 border-border bg-card"
            >
                <Minus aria-hidden className="h-4 w-4" />
            </Button>

            <label htmlFor={inputId} className="sr-only">
                Progreso actual{unit === '' ? '' : ` en ${unit}`}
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
                disabled={posting}
                className="h-9 w-16 border-border bg-card px-2 text-center font-bold tabular-nums"
            />

            <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => onSend(current + 1)}
                disabled={
                    posting || (total !== null && total > 0 && current >= total)
                }
                aria-label="Sumar uno al progreso"
                className="h-9 w-9 shrink-0 border-border bg-card"
            >
                <Plus aria-hidden className="h-4 w-4" />
            </Button>

            <span className="truncate text-sm text-muted-foreground tabular-nums">
                / {totalLabel}
                {unit === '' ? '' : ` ${unit}`}
            </span>
        </div>
    );
}
