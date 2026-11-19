import { router } from '@inertiajs/react';
import { Loader2, Pencil, Save, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import media from '@/routes/media';
import type {
    MediaProgressNoteItem,
    MediaProgressUnit,
    MediaTypeValue,
} from '@/types/media';
import { formatDateLabel } from './shared';

/** Mirrors the `body` rule of `StoreMediaProgressNoteRequest`. */
const NOTE_BODY_LIMIT = 2000;

interface MediaNotesProps {
    entryId: number;
    type: MediaTypeValue;
    /** Progress unit of the entry; the notes only exist for three of them. */
    progressUnit: MediaProgressUnit | null;
    /** Current progress; its unit is the default target of the editor. */
    current: number;
    notes: MediaProgressNoteItem[];
    /** A save or a background reload of the sheet blocks the actions too. */
    disabled: boolean;
    /** Tells the sheet that a note write is in flight, so it blocks its own. */
    onBusyChange: (busy: boolean) => void;
    /** Confirms the write in the sheet: marks its flash as seen and reloads. */
    onChanged: (flash: unknown, notice: string) => void;
}

/**
 * Whether the type has numbered units, mirroring `MediaType::supportsUnitNotes`.
 *
 * A movie is one unit, an album plays as a whole and the hours of a game are
 * not positions: none of them get per-unit notes.
 */
function supportsUnitNotes(type: MediaTypeValue): boolean {
    return type === 'anime' || type === 'manga' || type === 'book';
}

/** `episodio`, `capítulo` or `página`; the entry's label is the authority. */
function noteNoun(
    type: MediaTypeValue,
    progressUnit: MediaProgressUnit | null,
): string {
    switch (progressUnit) {
        case 'episodes':
            return 'episodio';
        case 'chapters':
            return 'capítulo';
        case 'pages':
            return 'página';
        default:
            break;
    }

    switch (type) {
        case 'manga':
            return 'capítulo';
        case 'book':
            return 'página';
        default:
            return 'episodio';
    }
}

/** `página` is the only feminine unit; the rest take the masculine copy. */
function noteIsFeminine(noun: string): boolean {
    return noun === 'página';
}

/** `del episodio`, `del capítulo` or `de la página`. */
function notePhrase(noun: string): string {
    return `${noteIsFeminine(noun) ? 'de la' : 'del'} ${noun}`;
}

/** `este episodio`, `este capítulo` or `esta página`. */
function noteDemonstrative(noun: string): string {
    return `${noteIsFeminine(noun) ? 'esta' : 'este'} ${noun}`;
}

function findNote(
    notes: MediaProgressNoteItem[],
    unitIndex: number,
): MediaProgressNoteItem | undefined {
    return notes.find((note) => note.unit_index === unitIndex);
}

/** `15 nov 2026`, accepting the ISO timestamp of the payload. */
function noteDate(value: string | null): string | null {
    return value === null ? null : formatDateLabel(value.slice(0, 10));
}

/**
 * Per-unit notes of an entry: the editor of the current unit and the list of
 * every note already saved.
 *
 * The editor defaults to the unit the user is on (`progress_current`) and
 * follows it while nothing is written; starting to type pins the editor to
 * that unit, and editing a note from the list pins it too. That way a
 * background progress bump never retargets text that belongs to another
 * episode, chapter or page.
 *
 * Writes are explicit: there is no autosave. Saving an existing unit is the
 * upsert the API already applies, and deleting is scoped to one unit.
 */
export default function MediaNotes({
    entryId,
    type,
    progressUnit,
    current,
    notes,
    disabled,
    onBusyChange,
    onChanged,
}: MediaNotesProps) {
    const noun = noteNoun(type, progressUnit);
    const phrase = notePhrase(noun);
    const currentUnit = Math.max(1, Math.trunc(current));

    // `null` means "the editor follows the current unit".
    const [pinnedUnit, setPinnedUnit] = useState<number | null>(null);
    const selectedUnit = pinnedUnit ?? currentUnit;
    const selectedNote = findNote(notes, selectedUnit);

    const [body, setBody] = useState(
        () => findNote(notes, currentUnit)?.body ?? '',
    );
    const [saving, setSaving] = useState(false);
    const [deletingUnit, setDeletingUnit] = useState<number | null>(null);
    const [confirmUnit, setConfirmUnit] = useState<number | null>(null);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const textareaRef = useRef<HTMLTextAreaElement>(null);
    // The unit whose saved text the textarea holds. A background refresh of
    // the detail must not throw away an unsaved draft, so the body only
    // follows the props when the selected unit actually changes.
    const loadedUnitRef = useRef(currentUnit);

    const locked = disabled || saving || deletingUnit !== null;
    const textareaId = `media-note-${entryId}`;
    const counterId = `media-note-counter-${entryId}`;
    const errorId = `media-note-error-${entryId}`;

    useEffect(() => {
        if (loadedUnitRef.current === selectedUnit) {
            return;
        }

        loadedUnitRef.current = selectedUnit;
        setBody(findNote(notes, selectedUnit)?.body ?? '');
        setError(null);
    }, [selectedUnit, notes]);

    if (!supportsUnitNotes(type)) {
        return null;
    }

    const sortedNotes = [...notes].sort(
        (first, second) => first.unit_index - second.unit_index,
    );
    const confirmNote =
        confirmUnit === null ? undefined : findNote(notes, confirmUnit);

    /**
     * Waits for the request flags to clear: the textarea is disabled while a
     * write is in flight, so focusing it inside `onSuccess` would be a no-op.
     */
    const focusEditor = () => {
        window.requestAnimationFrame(() => textareaRef.current?.focus());
    };

    const selectUnit = (unitIndex: number, nextBody: string) => {
        loadedUnitRef.current = unitIndex;
        setPinnedUnit(unitIndex === currentUnit ? null : unitIndex);
        setBody(nextBody);
        setError(null);
        textareaRef.current?.focus();
    };

    const save = () => {
        if (locked) {
            return;
        }

        const trimmed = body.trim();

        if (trimmed === '') {
            setError('Escribí la nota antes de guardarla.');
            textareaRef.current?.focus();

            return;
        }

        setSaving(true);
        setError(null);
        onBusyChange(true);

        router.post(
            media.notes.store(entryId).url,
            { unit_index: selectedUnit, body: trimmed },
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: (page) => {
                    // The server trims too; keep the field on the saved copy.
                    setBody(trimmed);
                    loadedUnitRef.current = selectedUnit;

                    if (selectedUnit === currentUnit) {
                        // Nothing is unsaved anymore: let the editor follow
                        // the next progress bump again.
                        setPinnedUnit(null);
                    }

                    onChanged(page.props.flash, 'Nota guardada.');
                    focusEditor();
                },
                onError: (errors) => {
                    setError(
                        errors.body ??
                            errors.unit_index ??
                            'No se pudo guardar la nota. Inténtalo de nuevo.',
                    );
                },
                onFinish: () => {
                    setSaving(false);
                    onBusyChange(false);
                },
            },
        );
    };

    const requestDelete = (unitIndex: number) => {
        if (locked) {
            return;
        }

        setDeleteError(null);
        setConfirmUnit(unitIndex);
    };

    const handleConfirmOpenChange = (open: boolean) => {
        // A note delete is irreversible and cannot be dismissed mid-request:
        // the dialog stays open until the server answers.
        if (open || deletingUnit !== null) {
            return;
        }

        setConfirmUnit(null);
        setDeleteError(null);
    };

    const confirmDelete = () => {
        if (confirmUnit === null || locked) {
            return;
        }

        const unitIndex = confirmUnit;

        setDeletingUnit(unitIndex);
        setDeleteError(null);
        onBusyChange(true);

        router.delete(
            media.notes.destroy({ mediaEntry: entryId, unit: unitIndex }).url,
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: (page) => {
                    if (unitIndex === selectedUnit) {
                        // The editor stays on the unit so a new note can be
                        // written right away.
                        loadedUnitRef.current = unitIndex;
                        setBody('');
                    }

                    setConfirmUnit(null);
                    onChanged(page.props.flash, 'Nota eliminada.');
                    focusEditor();
                },
                onError: (errors) => {
                    // The dialog stays open with the error so the user can
                    // retry or cancel without losing the target unit.
                    setDeleteError(
                        errors.unit_index ??
                            'No se pudo eliminar la nota. Inténtalo de nuevo.',
                    );
                },
                onFinish: () => {
                    setDeletingUnit(null);
                    onBusyChange(false);
                },
            },
        );
    };

    return (
        <>
            <section className="space-y-2" aria-labelledby="media-notes-label">
                <div className="flex items-center justify-between gap-2">
                    <span
                        id="media-notes-label"
                        className="text-[11px] font-black tracking-[0.18em] text-muted-foreground uppercase"
                    >
                        Notas
                    </span>
                    <span
                        className="rounded-full border border-border bg-secondary px-2 py-0.5 text-[10px] font-black text-muted-foreground"
                        aria-label={`${sortedNotes.length} ${
                            sortedNotes.length === 1
                                ? 'nota guardada'
                                : 'notas guardadas'
                        }`}
                    >
                        {sortedNotes.length}
                    </span>
                </div>

                <div className="space-y-2 rounded-xl border border-border bg-card/60 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                        <label
                            htmlFor={textareaId}
                            className="text-[11px] font-bold text-foreground"
                        >
                            Nota {phrase} {selectedUnit}
                        </label>

                        {selectedUnit !== currentUnit && (
                            <button
                                type="button"
                                onClick={() =>
                                    selectUnit(
                                        currentUnit,
                                        findNote(notes, currentUnit)?.body ??
                                            '',
                                    )
                                }
                                disabled={locked}
                                className="rounded text-[11px] font-bold text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                Ir a la unidad actual ({currentUnit})
                            </button>
                        )}
                    </div>

                    <Textarea
                        ref={textareaRef}
                        id={textareaId}
                        value={body}
                        onChange={(event) => {
                            setBody(event.target.value);
                            setError(null);

                            // The text belongs to this unit: pin the editor so a
                            // later progress bump does not move it.
                            if (pinnedUnit === null) {
                                setPinnedUnit(currentUnit);
                            }
                        }}
                        rows={3}
                        maxLength={NOTE_BODY_LIMIT}
                        disabled={locked}
                        placeholder={`Qué te pareció ${noteDemonstrative(noun)}…`}
                        aria-invalid={error === null ? undefined : true}
                        aria-describedby={
                            error === null
                                ? counterId
                                : `${counterId} ${errorId}`
                        }
                        className="min-h-20 resize-y border-border bg-background text-sm"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                            id={counterId}
                            className="text-[10px] font-bold text-muted-foreground tabular-nums"
                        >
                            {body.length}/{NOTE_BODY_LIMIT}
                        </span>

                        <div className="flex items-center gap-2">
                            {selectedNote !== undefined && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => requestDelete(selectedUnit)}
                                    disabled={locked}
                                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                >
                                    <Trash2 aria-hidden className="h-4 w-4" />
                                    Eliminar
                                </Button>
                            )}

                            <Button
                                type="button"
                                size="sm"
                                onClick={save}
                                disabled={locked}
                                aria-busy={saving}
                            >
                                {saving ? (
                                    <Loader2
                                        aria-hidden
                                        className="h-4 w-4 animate-spin"
                                    />
                                ) : (
                                    <Save aria-hidden className="h-4 w-4" />
                                )}
                                Guardar
                            </Button>
                        </div>
                    </div>

                    {error !== null && (
                        <p
                            id={errorId}
                            role="alert"
                            className="text-xs font-bold text-destructive"
                        >
                            {error}
                        </p>
                    )}
                </div>

                {sortedNotes.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-border bg-card/40 px-3 py-4 text-center text-xs text-muted-foreground">
                        {`Todavía no hay notas. Escribí la nota ${phrase} ${currentUnit}.`}
                    </p>
                ) : (
                    <ol className="space-y-2">
                        {sortedNotes.map((note) => {
                            const date = noteDate(note.updated_at);
                            const selected = note.unit_index === selectedUnit;

                            return (
                                <li
                                    key={note.id}
                                    className={cn(
                                        'rounded-xl border px-3 py-2.5',
                                        selected
                                            ? 'border-primary/50 bg-primary/10'
                                            : 'border-border bg-card/60',
                                    )}
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <p className="text-[11px] font-black tracking-wide text-foreground uppercase">
                                            {noun.charAt(0).toUpperCase() +
                                                noun.slice(1)}{' '}
                                            {note.unit_index}
                                        </p>

                                        <div className="flex shrink-0 items-center gap-1">
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                onClick={() =>
                                                    selectUnit(
                                                        note.unit_index,
                                                        note.body,
                                                    )
                                                }
                                                disabled={locked}
                                                aria-label={`Editar la nota ${phrase} ${note.unit_index}`}
                                                className="h-8 w-8 text-muted-foreground hover:text-foreground"
                                            >
                                                <Pencil
                                                    aria-hidden
                                                    className="size-3.5"
                                                />
                                            </Button>

                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                onClick={() =>
                                                    requestDelete(
                                                        note.unit_index,
                                                    )
                                                }
                                                disabled={locked}
                                                aria-label={`Eliminar la nota ${phrase} ${note.unit_index}`}
                                                className="h-8 w-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                            >
                                                <Trash2
                                                    aria-hidden
                                                    className="size-3.5"
                                                />
                                            </Button>
                                        </div>
                                    </div>

                                    <p className="mt-1 text-xs leading-relaxed break-words whitespace-pre-line text-muted-foreground">
                                        {note.body}
                                    </p>

                                    {date !== null && (
                                        <p className="mt-1 text-[10px] text-muted-foreground/70">
                                            Actualizada el {date}
                                        </p>
                                    )}
                                </li>
                            );
                        })}
                    </ol>
                )}
            </section>

            <Dialog
                open={confirmUnit !== null}
                onOpenChange={handleConfirmOpenChange}
            >
                <DialogContent className="border-border bg-card sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Eliminar nota</DialogTitle>
                        <DialogDescription>
                            {confirmUnit === null
                                ? 'Se eliminará la nota seleccionada.'
                                : `Se eliminará la nota ${phrase} ${confirmUnit}. Esta acción no se puede deshacer.`}
                        </DialogDescription>
                    </DialogHeader>

                    {confirmNote !== undefined && (
                        <p className="max-h-24 overflow-y-auto rounded-lg border border-border bg-background/60 px-3 py-2 text-xs leading-relaxed break-words whitespace-pre-line text-muted-foreground">
                            {confirmNote.body}
                        </p>
                    )}

                    {deleteError !== null && (
                        <p
                            role="alert"
                            className="text-sm font-bold text-destructive"
                        >
                            {deleteError}
                        </p>
                    )}

                    <DialogFooter className="gap-2">
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={() => handleConfirmOpenChange(false)}
                            disabled={deletingUnit !== null}
                        >
                            Cancelar
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            onClick={confirmDelete}
                            disabled={
                                deletingUnit !== null || confirmUnit === null
                            }
                        >
                            {deletingUnit !== null && (
                                <Loader2
                                    aria-hidden
                                    className="h-4 w-4 animate-spin"
                                />
                            )}
                            Eliminar
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
