import {
    ArrowDown,
    ArrowUp,
    Check,
    Clock,
    MoreHorizontal,
    Pencil,
    RotateCcw,
    SkipForward,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Progress } from '@/components/ui/progress';
import type { TranslationKey, TranslationReplacements } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import type { PlanItem, PlanItemMedia } from '@/types/today';

type Translate = (
    key: TranslationKey,
    replacements?: TranslationReplacements,
) => string;

export const ANCHOR_LABEL_KEYS: Record<string, TranslationKey> = {
    wake_up: 'today.anchor.wake_up',
    after_meal: 'today.anchor.after_meal',
    after_gym: 'today.anchor.after_gym',
    after_shower: 'today.anchor.after_shower',
    before_sleep: 'today.anchor.before_sleep',
    no_anchor: 'today.anchor.no_anchor',
};

/** Traduce el ancla conocida; si llega un valor nuevo, lo deja tal cual. */
export function anchorLabel(anchor: string, t: Translate): string {
    const key = ANCHOR_LABEL_KEYS[anchor];

    return key ? t(key) : anchor;
}

/** Orden de los momentos del día en la secuencia. */
export const ANCHOR_ORDER = [
    'wake_up',
    'after_meal',
    'after_gym',
    'after_shower',
    'before_sleep',
    'no_anchor',
];

const PROGRESS_UNIT_KEYS: Record<string, TranslationKey> = {
    views: 'today.progress.views',
    tracks: 'today.progress.tracks',
    pages: 'today.progress.pages',
    chapters: 'today.progress.chapters',
    episodes: 'today.progress.episodes',
    hours: 'today.progress.hours',
};

const MENU_ITEM_CLASS = 'gap-2 px-2 py-1.5 text-xs font-bold';
const MENU_ICON_CLASS = 'size-3.5';

/** `12 / 24 episodios`, o solo el contador cuando no hay total. */
export function formatMediaProgress(
    media: Pick<
        PlanItemMedia,
        'progress_current' | 'progress_total' | 'progress_unit'
    >,
    t: Translate,
): string {
    const unitKey = media.progress_unit
        ? PROGRESS_UNIT_KEYS[media.progress_unit]
        : undefined;
    const unit = media.progress_unit
        ? unitKey
            ? t(unitKey)
            : media.progress_unit
        : '';
    const total = media.progress_total;

    if (total === null || total <= 0) {
        return media.progress_current > 0
            ? `${media.progress_current} ${unit}`.trim()
            : '';
    }

    return `${media.progress_current} / ${total} ${unit}`.trim();
}

/** Porcentaje de la obra, solo cuando hay total (`0` si todavía no hay avance). */
function mediaPercent(media: PlanItemMedia): number | null {
    if (media.progress_total === null || media.progress_total <= 0) {
        return null;
    }

    return Math.min(
        100,
        Math.max(
            0,
            Math.round((media.progress_current / media.progress_total) * 100),
        ),
    );
}

interface Props {
    item: PlanItem;
    /** Primer pendiente de la secuencia: se marca con un anillo sutil. */
    isNext?: boolean;
    onDone: (closingNote?: string | null) => void;
    onSkip: () => void;
    onRestore: () => void;
    onEdit: () => void;
    onDelete: () => void;
    onMove: (direction: 'up' | 'down') => void;
}

/**
 * Fila del día como tarjeta del riel: checkbox grande, título, proyecto,
 * hora/duración, portada y progreso de media, y un menú de acciones compacto.
 * Las acciones son las mismas de siempre (hecho, saltear, restaurar, editar,
 * mover, eliminar); borrar sigue bloqueado para las ocurrencias de una regla.
 */
export default function DayItemRow({
    item,
    isNext = false,
    onDone,
    onSkip,
    onRestore,
    onEdit,
    onDelete,
    onMove,
}: Props) {
    const { t } = useTranslation();
    const isDone = item.state === 'done';
    const isReleased = item.state === 'released';
    const [noteOpen, setNoteOpen] = useState(false);
    const [note, setNote] = useState(item.closing_note ?? '');

    const saveNote = () => {
        onDone(note.trim() === '' ? null : note.trim());
        setNoteOpen(false);
    };

    const progress = item.media ? formatMediaProgress(item.media, t) : '';
    const percent = item.media ? mediaPercent(item.media) : null;

    const cardClass = [
        'group flex items-start gap-2.5 rounded-xl border bg-background/40 p-2.5 transition-colors motion-reduce:transition-none',
        isNext ? 'border-primary/60 ring-1 ring-primary/30' : 'border-border',
        isDone ? 'bg-background/20' : '',
        isReleased ? 'border-dashed opacity-70' : '',
    ]
        .filter((part) => part !== '')
        .join(' ');

    return (
        <article data-day-item={item.id} className={cardClass}>
            <button
                type="button"
                onClick={() => onDone()}
                disabled={isReleased}
                aria-pressed={isDone}
                aria-label={
                    isDone
                        ? t('today.row.markPendingAria', { title: item.title })
                        : t('today.row.markDoneAria', { title: item.title })
                }
                title={
                    isDone
                        ? t('today.row.markPending')
                        : t('today.row.markDone')
                }
                className="-m-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed motion-reduce:transition-none"
            >
                <span
                    aria-hidden="true"
                    className={`flex h-6 w-6 items-center justify-center rounded-full border transition motion-reduce:transition-none ${
                        isDone
                            ? 'border-primary bg-primary text-primary-foreground'
                            : isReleased
                              ? 'border-dashed border-border bg-transparent'
                              : 'border-border bg-background group-hover:border-primary/60'
                    }`}
                >
                    <Check
                        className={`h-3.5 w-3.5 ${isDone ? 'opacity-100' : 'opacity-0'}`}
                        strokeWidth={3}
                    />
                </span>
            </button>

            <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p
                    className={`min-w-0 text-sm leading-snug font-bold break-words ${
                        isDone || isReleased
                            ? 'text-muted-foreground'
                            : 'text-foreground'
                    } ${isDone ? 'line-through decoration-muted-foreground/60' : ''}`}
                >
                    {item.title}
                </p>

                {(item.project !== null ||
                    item.start_time !== null ||
                    item.duration_min !== null ||
                    isReleased) && (
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-bold text-muted-foreground tabular-nums">
                        {item.project && (
                            <span className="flex min-w-0 items-center gap-1 rounded-full border border-border/80 bg-background/50 px-1.5 py-0.5 text-[10px] font-black tracking-wider uppercase">
                                <span
                                    aria-hidden="true"
                                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground"
                                    style={
                                        item.project.color
                                            ? {
                                                  backgroundColor:
                                                      item.project.color,
                                              }
                                            : undefined
                                    }
                                />
                                <span className="truncate">
                                    {item.project.name}
                                </span>
                            </span>
                        )}
                        {item.start_time && (
                            <span className="flex items-center gap-1">
                                <Clock className="size-3" aria-hidden="true" />
                                {item.start_time.slice(0, 5)}
                            </span>
                        )}
                        {item.duration_min !== null && (
                            <span>
                                {t('today.common.durationMin', {
                                    count: item.duration_min,
                                })}
                            </span>
                        )}
                        {isReleased && (
                            <span className="text-[10px] font-black tracking-wider uppercase">
                                {t('today.row.skipped')}
                            </span>
                        )}
                    </div>
                )}

                {progress !== '' && (
                    <div className="flex items-center gap-2">
                        {percent !== null && (
                            <Progress
                                value={percent}
                                aria-label={t('today.row.progressAria', {
                                    title: item.title,
                                    percent,
                                })}
                                className="h-1 w-20 shrink-0 bg-border"
                            />
                        )}
                        <span className="text-[10px] font-bold text-muted-foreground tabular-nums">
                            {progress}
                        </span>
                    </div>
                )}

                {isDone && !noteOpen && !item.closing_note && (
                    <button
                        type="button"
                        onClick={() => setNoteOpen(true)}
                        className="w-fit rounded text-left text-xs font-bold text-muted-foreground underline-offset-2 transition hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none"
                    >
                        {t('today.row.addNote')}
                    </button>
                )}

                {isDone && !noteOpen && item.closing_note && (
                    <p className="text-xs text-muted-foreground italic">
                        “{item.closing_note}”
                    </p>
                )}

                {isDone && noteOpen && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                        <input
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') saveNote();
                            }}
                            placeholder={t('today.row.notePlaceholder')}
                            aria-label={t('today.row.closingNoteAria')}
                            autoFocus
                            className="h-11 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                        />
                        <button
                            type="button"
                            onClick={saveNote}
                            className="h-11 rounded-lg bg-primary px-4 text-xs font-black text-primary-foreground transition hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none"
                        >
                            {t('common.save')}
                        </button>
                    </div>
                )}
            </div>

            {item.media?.cover_url && (
                <img
                    src={item.media.cover_url}
                    alt=""
                    loading="lazy"
                    className="h-14 w-10 shrink-0 rounded-md object-cover ring-1 ring-border"
                />
            )}

            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <button
                        type="button"
                        aria-label={t('today.row.actionsAria', {
                            title: item.title,
                        })}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none"
                    >
                        <MoreHorizontal className="size-4" aria-hidden="true" />
                    </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                    align="end"
                    className="w-44 border-border bg-card text-foreground"
                >
                    <DropdownMenuItem
                        className={MENU_ITEM_CLASS}
                        onSelect={onEdit}
                    >
                        <Pencil
                            className={MENU_ICON_CLASS}
                            aria-hidden="true"
                        />
                        {t('common.edit')}
                    </DropdownMenuItem>

                    {isReleased ? (
                        <DropdownMenuItem
                            className={MENU_ITEM_CLASS}
                            onSelect={onRestore}
                        >
                            <RotateCcw
                                className={MENU_ICON_CLASS}
                                aria-hidden="true"
                            />
                            {t('today.common.restore')}
                        </DropdownMenuItem>
                    ) : (
                        !isDone && (
                            <DropdownMenuItem
                                className={MENU_ITEM_CLASS}
                                onSelect={onSkip}
                            >
                                <SkipForward
                                    className={MENU_ICON_CLASS}
                                    aria-hidden="true"
                                />
                                {t('today.row.skip')}
                            </DropdownMenuItem>
                        )
                    )}

                    <DropdownMenuItem
                        className={MENU_ITEM_CLASS}
                        onSelect={() => onMove('up')}
                    >
                        <ArrowUp
                            className={MENU_ICON_CLASS}
                            aria-hidden="true"
                        />
                        {t('today.row.moveUp')}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                        className={MENU_ITEM_CLASS}
                        onSelect={() => onMove('down')}
                    >
                        <ArrowDown
                            className={MENU_ICON_CLASS}
                            aria-hidden="true"
                        />
                        {t('today.row.moveDown')}
                    </DropdownMenuItem>

                    {item.rule_id === null ? (
                        <>
                            <DropdownMenuSeparator className="bg-border" />
                            <DropdownMenuItem
                                className={`${MENU_ITEM_CLASS} text-primary focus:bg-primary/10 focus:text-primary`}
                                onSelect={onDelete}
                            >
                                <Trash2
                                    className={MENU_ICON_CLASS}
                                    aria-hidden="true"
                                />
                                {t('common.delete')}
                            </DropdownMenuItem>
                        </>
                    ) : (
                        <>
                            <DropdownMenuSeparator className="bg-border" />
                            <DropdownMenuItem
                                disabled
                                className="px-2 py-1.5 text-[10px] leading-snug font-bold whitespace-normal text-muted-foreground"
                            >
                                {t('today.row.ruleDeleteBlocked')}
                            </DropdownMenuItem>
                        </>
                    )}
                </DropdownMenuContent>
            </DropdownMenu>
        </article>
    );
}
