import { X } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useTranslation } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/**
 * Write rules of a tag name, mirroring `MediaTagService` and
 * `UpdateMediaEntryRequest`: both bounds are validated server-side, so the
 * input enforces them before the payload leaves the browser.
 */
export const MAX_TAGS = 20;
export const MAX_TAG_LENGTH = 40;

/** Names are compared lowercased, like the server stores them. */
function normalizeTag(raw: string): string {
    return raw.replace(/\s+/gu, ' ').trim().toLowerCase();
}

/**
 * Whether a name would be rejected by the API: an id-shaped label makes a tag
 * indistinguishable from a numeric id, so the server refuses it.
 */
function isIdShaped(name: string): boolean {
    return /^\d+$/.test(name);
}

interface MediaTagsInputProps {
    /** Committed names; the server already normalized them. */
    value: string[];
    onChange: (tags: string[]) => void;
    /** Locks the input while a save or a background refresh is in flight. */
    disabled?: boolean;
}

/**
 * Chip input of the entry tags.
 *
 * Enter and comma commit the pending name, Backspace on the empty field
 * removes the last chip, and leaving the field commits what is typed so a
 * click on "Guardar" never drops a half-written tag. The draft of the sheet
 * owns the value: nothing is sent until the main `PATCH` runs, which saves the
 * whole list as `tags` (names, not ids).
 */
export default function MediaTagsInput({
    value,
    onChange,
    disabled = false,
}: MediaTagsInputProps) {
    const { t } = useTranslation();
    const inputId = useId();
    const hintId = `${inputId}-hint`;
    const errorId = `${inputId}-error`;
    const labelId = `${inputId}-label`;
    const inputRef = useRef<HTMLInputElement>(null);

    const [draft, setDraft] = useState('');
    const [error, setError] = useState<string | null>(null);

    /**
     * Adds every candidate that survives the client rules. The first rejection
     * is reported; the rest of the batch still lands, so pasting
     * `ópera, 12, ópera` keeps `ópera` and explains what was dropped.
     */
    const add = (candidates: string[]): void => {
        const next = [...value];
        let rejection: string | null = null;

        for (const raw of candidates) {
            const name = normalizeTag(raw);

            if (name === '') {
                continue;
            }

            if (next.length >= MAX_TAGS) {
                rejection = t('media.tags.maxTags', { count: MAX_TAGS });

                break;
            }

            if (name.length > MAX_TAG_LENGTH) {
                rejection = t('media.tags.maxLength', {
                    count: MAX_TAG_LENGTH,
                });

                continue;
            }

            if (isIdShaped(name)) {
                rejection = t('media.tags.numericOnly');

                continue;
            }

            // Duplicates are dropped silently: the same name spelled with
            // another case is the tag the user already has.
            if (next.some((tag) => tag.toLowerCase() === name)) {
                continue;
            }

            next.push(name);
        }

        setError(rejection);

        if (next.length !== value.length) {
            onChange(next);
        }
    };

    const commitDraft = (): void => {
        if (draft.trim() === '') {
            setDraft('');
            setError(null);

            return;
        }

        add([draft]);
        setDraft('');
    };

    const remove = (index: number): void => {
        onChange(value.filter((_, position) => position !== index));
        setError(null);
        inputRef.current?.focus();
    };

    /**
     * A comma can arrive typed or pasted. Everything before the last segment
     * is committed and the trailing text stays in the field, so pasting
     * `ópera, favorita, ` adds both chips and leaves the caret empty.
     */
    const changeDraft = (raw: string): void => {
        if (!raw.includes(',')) {
            setDraft(raw);

            if (error !== null) {
                setError(null);
            }

            return;
        }

        const segments = raw.split(',');
        const pending = segments.pop() ?? '';

        add(segments);
        setDraft(pending);
    };

    return (
        <section className="space-y-2" aria-labelledby={labelId}>
            <div className="flex items-center justify-between gap-3">
                <Label
                    id={labelId}
                    htmlFor={inputId}
                    className="text-[11px] font-black tracking-[0.18em] text-muted-foreground uppercase"
                >
                    {t('media.fields.tags')}
                </Label>
                <span
                    aria-hidden
                    className="text-[10px] font-bold text-muted-foreground tabular-nums"
                >
                    {value.length} / {MAX_TAGS}
                </span>
            </div>

            <div
                onClick={() => inputRef.current?.focus()}
                className={cn(
                    'flex flex-wrap items-center gap-1.5 rounded-md border bg-card px-2 py-1.5 transition-shadow focus-within:ring-2 focus-within:ring-ring',
                    error === null ? 'border-border' : 'border-destructive',
                    disabled && 'cursor-not-allowed opacity-60',
                )}
            >
                {value.map((name, index) => (
                    <span
                        key={name}
                        className="inline-flex max-w-full items-center gap-1 rounded-full border border-primary/30 bg-primary/15 py-0.5 pr-0.5 pl-2 text-[11px] font-bold text-primary"
                    >
                        <span className="max-w-40 truncate">{name}</span>
                        <button
                            type="button"
                            onClick={() => remove(index)}
                            disabled={disabled}
                            aria-label={t('media.tags.removeAria', {
                                name,
                            })}
                            className="rounded-full p-0.5 transition-colors outline-none hover:bg-primary/25 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none motion-reduce:transition-none"
                        >
                            <X aria-hidden className="h-3 w-3" />
                        </button>
                    </span>
                ))}

                <Input
                    ref={inputRef}
                    id={inputId}
                    type="text"
                    value={draft}
                    autoComplete="off"
                    placeholder={
                        value.length === 0
                            ? t('media.tags.placeholderEmpty')
                            : t('media.tags.placeholderMore')
                    }
                    disabled={disabled}
                    aria-invalid={error !== null || undefined}
                    aria-describedby={
                        error === null ? hintId : `${hintId} ${errorId}`
                    }
                    onChange={(event) => changeDraft(event.target.value)}
                    onBlur={commitDraft}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ',') {
                            event.preventDefault();
                            commitDraft();

                            return;
                        }

                        if (
                            event.key === 'Backspace' &&
                            draft === '' &&
                            value.length > 0
                        ) {
                            event.preventDefault();
                            remove(value.length - 1);
                        }
                    }}
                    className="h-7 min-w-28 flex-1 border-0 bg-transparent px-1 shadow-none focus-visible:ring-0 dark:bg-transparent"
                />
            </div>

            <p id={hintId} className="text-[11px] text-muted-foreground">
                {t('media.tags.hint')}
            </p>

            {error !== null && (
                <p
                    id={errorId}
                    role="alert"
                    className="text-xs font-bold text-destructive"
                >
                    {error}
                </p>
            )}
        </section>
    );
}
