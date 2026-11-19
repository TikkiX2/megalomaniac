import { useState } from 'react';
import type { PlanItem, PlanItemMedia } from '@/types/today';

export const ANCHOR_LABELS: Record<string, string> = {
    wake_up: 'al levantarme',
    after_meal: 'después de comer',
    after_gym: 'después del gimnasio',
    after_shower: 'después de bañarme',
    before_sleep: 'antes de dormir',
    no_anchor: 'sin ancla',
};

/** Orden de los momentos del día en la secuencia. */
export const ANCHOR_ORDER = ['wake_up', 'after_meal', 'after_gym', 'after_shower', 'before_sleep', 'no_anchor'];

const PROGRESS_UNIT_LABELS: Record<string, string> = {
    views: 'vistas',
    tracks: 'pistas',
    pages: 'páginas',
    chapters: 'capítulos',
    episodes: 'episodios',
    hours: 'horas',
};

/** `12 / 24 episodios`, o solo el contador cuando no hay total. */
export function formatMediaProgress(media: Pick<PlanItemMedia, 'progress_current' | 'progress_total' | 'progress_unit'>): string {
    const unit = media.progress_unit ? (PROGRESS_UNIT_LABELS[media.progress_unit] ?? media.progress_unit) : '';
    const total = media.progress_total;

    if (total === null || total <= 0) {
        return media.progress_current > 0 ? `${media.progress_current} ${unit}`.trim() : '';
    }

    return `${media.progress_current} / ${total} ${unit}`.trim();
}

interface Props {
    item: PlanItem;
    depth: number;
    onDone: (closingNote?: string | null) => void;
    onSkip: () => void;
    onRestore: () => void;
    onEdit: () => void;
    onDelete: () => void;
    onMove: (direction: 'up' | 'down') => void;
}

const ACTION_CLASS = 'flex h-11 items-center rounded-lg px-2 text-xs font-bold text-muted-foreground transition hover:text-foreground';
const ICON_ACTION_CLASS =
    'flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition hover:text-foreground';

export default function DayItemRow({ item, depth, onDone, onSkip, onRestore, onEdit, onDelete, onMove }: Props) {
    const isDone = item.state === 'done';
    const isReleased = item.state === 'released';
    const [noteOpen, setNoteOpen] = useState(false);
    const [note, setNote] = useState(item.closing_note ?? '');

    const saveNote = () => {
        onDone(note.trim() === '' ? null : note.trim());
        setNoteOpen(false);
    };

    const progress = item.media ? formatMediaProgress(item.media) : '';

    return (
        <div
            className={`flex items-start gap-2 py-2 ${depth > 0 ? 'border-l border-border pl-3' : ''}`}
            style={depth > 0 ? { marginLeft: Math.min(depth, 5) * 12 } : undefined}
        >
            <button
                type="button"
                onClick={() => onDone()}
                disabled={isReleased}
                aria-label={isDone ? 'Marcar pendiente' : 'Marcar hecho'}
                aria-pressed={isDone}
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border text-sm font-black transition ${
                    isDone
                        ? 'border-primary bg-primary text-white'
                        : isReleased
                          ? 'cursor-not-allowed border-border bg-background text-transparent'
                          : 'border-border bg-background text-transparent hover:border-primary/60'
                }`}
            >
                ✓
            </button>

            <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex min-w-0 items-center gap-2">
                    {item.media?.cover_url && (
                        <img
                            src={item.media.cover_url}
                            alt=""
                            loading="lazy"
                            className="h-10 w-8 shrink-0 rounded object-cover"
                        />
                    )}
                    <span
                        className={`min-w-0 truncate text-sm font-bold sm:text-base ${
                            isDone || isReleased ? 'text-muted-foreground' : 'text-foreground'
                        } ${isDone ? 'line-through' : ''}`}
                    >
                        {item.title}
                    </span>
                    {item.project && (
                        <span className="flex shrink-0 items-center gap-1 text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                            <span
                                className="h-1.5 w-1.5 rounded-full bg-muted-foreground"
                                style={item.project.color ? { backgroundColor: item.project.color } : undefined}
                            />
                            {item.project.name}
                        </span>
                    )}
                </div>

                {(item.start_time || item.duration_min !== null || progress) && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-muted-foreground">
                        {item.start_time && <span>{item.start_time.slice(0, 5)}</span>}
                        {item.duration_min !== null && <span>{item.duration_min} min</span>}
                        {progress && <span>{progress}</span>}
                    </div>
                )}

                {isDone && !noteOpen && !item.closing_note && (
                    <button
                        type="button"
                        onClick={() => setNoteOpen(true)}
                        className="w-fit text-left text-xs font-bold text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                    >
                        Agregar nota
                    </button>
                )}

                {isDone && !noteOpen && item.closing_note && (
                    <p className="text-xs italic text-muted-foreground">“{item.closing_note}”</p>
                )}

                {isDone && noteOpen && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                        <input
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') saveNote();
                            }}
                            placeholder="¿cómo te sentiste?"
                            autoFocus
                            className="h-11 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                        />
                        <button
                            type="button"
                            onClick={saveNote}
                            className="h-11 rounded-lg bg-primary px-4 text-xs font-black text-white transition hover:bg-primary/90"
                        >
                            Guardar
                        </button>
                    </div>
                )}
            </div>

            <div className="flex shrink-0 flex-wrap items-center justify-end gap-0.5">
                <button type="button" onClick={() => onMove('up')} aria-label="Subir" className={ICON_ACTION_CLASS}>
                    <span className="material-symbols-outlined text-[18px]">arrow_upward</span>
                </button>
                <button type="button" onClick={() => onMove('down')} aria-label="Bajar" className={ICON_ACTION_CLASS}>
                    <span className="material-symbols-outlined text-[18px]">arrow_downward</span>
                </button>
                <button type="button" onClick={onEdit} className={ACTION_CLASS}>
                    Editar
                </button>
                {isReleased ? (
                    <button type="button" onClick={onRestore} className={ACTION_CLASS}>
                        Restaurar
                    </button>
                ) : (
                    !isDone && (
                        <button type="button" onClick={onSkip} className={ACTION_CLASS}>
                            Saltear
                        </button>
                    )
                )}
                {item.rule_id === null && (
                    <button type="button" onClick={onDelete} className={ACTION_CLASS}>
                        Eliminar
                    </button>
                )}
            </div>
        </div>
    );
}
