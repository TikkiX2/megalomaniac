import { Head, Link, router } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import type { JournalCalendarDay } from '@/components/journal/CalendarGrid';
import DayEditor from '@/components/journal/DayEditor';
import type { JournalDayPayload } from '@/components/journal/DayEditor';
import JournalRail from '@/components/journal/JournalRail';
import JournalSubnav from '@/components/journal/JournalSubnav';
import LockedNotice from '@/components/journal/LockedNotice';
import type { JournalMemory } from '@/components/journal/MemoryCard';
import MomentCard from '@/components/journal/MomentCard';
import type {
    JournalMomentPayload,
    JournalMomentPerson,
} from '@/components/journal/MomentCard';
import MomentDialog from '@/components/journal/MomentDialog';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { useTranslation } from '@/lib/i18n';

interface FlashProps {
    success?: string | null;
    error?: string | null;
}

interface JournalCalendarRailProps {
    month: string;
    days: JournalCalendarDay[];
    streak: number;
}

interface JournalIndexProps {
    date: string;
    today: string;
    locked: boolean;
    unlock_expires_at: string | null;
    has_private: boolean;
    day: JournalDayPayload | null;
    moments: JournalMomentPayload[];
    people: JournalMomentPerson[];
    calendar: JournalCalendarRailProps;
    prevDate: string;
    nextDate: string;
    onThisDay: JournalMemory | null;
    flash?: FlashProps;
}

interface MomentEditorState {
    moment: JournalMomentPayload | null;
}

function formatLongDate(date: string, locale: 'es' | 'en'): string {
    const [year, month, day] = date.split('-').map(Number);

    return new Date(year, month - 1, day).toLocaleDateString(
        locale === 'en' ? 'en-US' : 'es-AR',
        {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
        },
    );
}

export default function JournalIndex({
    date,
    today,
    locked,
    unlock_expires_at,
    has_private,
    day,
    moments,
    people,
    calendar,
    prevDate,
    nextDate,
    onThisDay,
    flash,
}: JournalIndexProps) {
    const { t, locale } = useTranslation();
    const [editor, setEditor] = useState<MomentEditorState | null>(null);
    const [pendingDelete, setPendingDelete] =
        useState<JournalMomentPayload | null>(null);
    const [deleting, setDeleting] = useState(false);

    const editorMoment =
        editor === null || editor.moment === null
            ? null
            : (moments.find((moment) => moment.id === editor.moment?.id) ??
              editor.moment);

    const confirmDelete = () => {
        if (pendingDelete === null) {
            return;
        }

        router.delete(`/diario/momentos/${pendingDelete.id}`, {
            preserveScroll: true,
            onStart: () => setDeleting(true),
            onFinish: () => {
                setDeleting(false);
                setPendingDelete(null);
            },
        });
    };

    return (
        <>
            <Head title={t('journal.meta.title')} />
            <div className="mx-auto flex w-full max-w-6xl flex-col p-4 md:p-6 lg:flex-row lg:items-start lg:justify-center lg:gap-8">
                <div className="mx-auto w-full max-w-3xl min-w-0">
                    <header className="mb-6 flex flex-col gap-2">
                        <div className="flex items-center gap-3">
                            <Button
                                asChild
                                variant="ghost"
                                size="icon"
                                className="size-11"
                            >
                                <Link
                                    href={`/diario/${prevDate}`}
                                    aria-label={t('journal.index.prevDay')}
                                >
                                    <span
                                        aria-hidden="true"
                                        className="text-2xl leading-none"
                                    >
                                        ‹
                                    </span>
                                </Link>
                            </Button>

                            <div className="flex-1 text-center">
                                <p className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('journal.kicker')}
                                </p>
                                <h1 className="text-xl font-semibold text-foreground/90">
                                    {formatLongDate(date, locale)}
                                </h1>
                            </div>

                            <Button
                                asChild
                                variant="ghost"
                                size="icon"
                                className="size-11"
                            >
                                <Link
                                    href={`/diario/${nextDate}`}
                                    aria-label={t('journal.index.nextDay')}
                                >
                                    <span
                                        aria-hidden="true"
                                        className="text-2xl leading-none"
                                    >
                                        ›
                                    </span>
                                </Link>
                            </Button>
                        </div>

                        {date !== today && (
                            <div className="flex justify-center">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="min-h-11"
                                    onClick={() => router.get('/diario')}
                                >
                                    {t('journal.index.today')}
                                </Button>
                            </div>
                        )}
                    </header>

                    <JournalSubnav />

                    <div className="mb-6 lg:hidden">
                        <JournalRail
                            month={calendar.month}
                            days={calendar.days}
                            streak={calendar.streak}
                            today={today}
                            showTeaser={false}
                        />
                    </div>

                    {flash?.success && (
                        <div
                            role="status"
                            className="mb-4 rounded-md border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-primary"
                        >
                            {flash.success}
                        </div>
                    )}

                    {locked && has_private && (
                        <LockedNotice
                            expiresAt={unlock_expires_at}
                            action="/diario/desbloquear"
                        />
                    )}

                    <DayEditor
                        key={`${date}-${day?.locked ? 'locked' : 'open'}`}
                        date={date}
                        day={day}
                    />

                    <section className="mt-10">
                        <div className="mb-4 flex items-baseline justify-between">
                            <h2 className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                {t('journal.momentsHeading')}
                            </h2>
                            {moments.length > 0 && (
                                <span className="text-[11px] text-muted-foreground tabular-nums">
                                    {moments.length}
                                </span>
                            )}
                        </div>

                        {moments.length === 0 ? (
                            <button
                                type="button"
                                onClick={() => setEditor({ moment: null })}
                                className="flex min-h-24 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-border text-sm text-muted-foreground transition-colors outline-none hover:border-primary/40 hover:text-foreground/90 focus-visible:ring-3 focus-visible:ring-primary/40"
                            >
                                <Plus aria-hidden="true" className="size-4" />
                                {t('journal.momentsAddFirst')}
                            </button>
                        ) : (
                            <div>
                                {moments.map((moment) => (
                                    <MomentCard
                                        key={moment.id}
                                        moment={moment}
                                        onEdit={(target) =>
                                            setEditor({ moment: target })
                                        }
                                        onDelete={(target) =>
                                            setPendingDelete(target)
                                        }
                                    />
                                ))}

                                <div className="flex gap-2">
                                    <span
                                        aria-hidden="true"
                                        className="w-12 shrink-0"
                                    />
                                    <div className="relative flex w-6 shrink-0 justify-center">
                                        <span
                                            aria-hidden="true"
                                            className="absolute top-0 bottom-1/2 w-px bg-border"
                                        />
                                    </div>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        onClick={() =>
                                            setEditor({ moment: null })
                                        }
                                        className="min-h-11 justify-start px-0 text-sm text-muted-foreground hover:bg-transparent hover:text-foreground/90"
                                    >
                                        <Plus
                                            aria-hidden="true"
                                            className="size-4"
                                        />
                                        {t('journal.momentsAdd')}
                                    </Button>
                                </div>
                            </div>
                        )}
                    </section>
                </div>

                <div className="mt-8 hidden lg:sticky lg:top-6 lg:mt-0 lg:block lg:w-64 lg:shrink-0">
                    <JournalRail
                        month={calendar.month}
                        days={calendar.days}
                        streak={calendar.streak}
                        today={today}
                        onThisDay={onThisDay}
                    />
                </div>
            </div>

            {editor !== null && (
                <MomentDialog
                    key={editorMoment?.id ?? 'new'}
                    open
                    onOpenChange={(open) => {
                        if (!open) {
                            setEditor(null);
                        }
                    }}
                    date={date}
                    moment={editorMoment}
                    people={people}
                />
            )}

            <Dialog
                open={pendingDelete !== null}
                onOpenChange={(open) => {
                    if (!open && !deleting) {
                        setPendingDelete(null);
                    }
                }}
            >
                <DialogContent className="border-border bg-card sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            {t('journal.moment.deleteTitle')}
                        </DialogTitle>
                        <DialogDescription>
                            {t('journal.moment.deleteDescription')}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="gap-2">
                        <Button
                            variant="ghost"
                            onClick={() => setPendingDelete(null)}
                            disabled={deleting}
                            className="min-h-11"
                        >
                            {t('common.cancel')}
                        </Button>
                        <Button
                            onClick={confirmDelete}
                            disabled={deleting}
                            className="min-h-11 bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                            {deleting
                                ? t('journal.moment.deleting')
                                : t('common.delete')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
