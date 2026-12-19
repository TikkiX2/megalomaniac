import { Loader2, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/lib/i18n';
import type { MediaSessionItem } from '@/types/media';
import MediaSessionRow from './MediaSessionRow';

interface MediaSessionsProps {
    sessions: MediaSessionItem[];
    sessionCount: number;
    /** Only a finished work can start a new cycle. */
    canRepeat: boolean;
    repeating: boolean;
    /** A save or a background reload blocks the action too. */
    disabled: boolean;
    onRepeat: () => void;
}

/**
 * Read-only history of the finished cycles, plus the action that starts a new
 * one.
 *
 * The repeat button lives here because both belong to the same idea: the
 * snapshot the entry is about to push into this list. While the request runs
 * the button spins and stays disabled, so a second click cannot reach the
 * server before the new status arrives.
 */
export default function MediaSessions({
    sessions,
    sessionCount,
    canRepeat,
    repeating,
    disabled,
    onRepeat,
}: MediaSessionsProps) {
    const { t } = useTranslation();

    return (
        <section className="space-y-2" aria-labelledby="media-sessions-label">
            <div className="flex items-center justify-between gap-2">
                <span
                    id="media-sessions-label"
                    className="text-[11px] font-black tracking-[0.18em] text-muted-foreground uppercase"
                >
                    {t('media.sessions.title')}
                </span>
                <span
                    className="rounded-full border border-border bg-secondary px-2 py-0.5 text-[10px] font-black text-muted-foreground"
                    aria-label={t(
                        sessionCount === 1
                            ? 'media.sessions.countOne'
                            : 'media.sessions.countMany',
                        { count: sessionCount },
                    )}
                >
                    {sessionCount}
                </span>
            </div>

            {canRepeat && (
                <Button
                    type="button"
                    variant="outline"
                    onClick={onRepeat}
                    disabled={disabled || repeating}
                    aria-busy={repeating}
                    className="w-full justify-start border-primary/40 bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary"
                >
                    {repeating ? (
                        <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
                    ) : (
                        <RotateCcw aria-hidden className="h-4 w-4" />
                    )}
                    {t('media.sessions.repeat')}
                </Button>
            )}

            {sessions.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border bg-card/40 px-3 py-4 text-center text-xs text-muted-foreground">
                    {t('media.sessions.empty')}
                </p>
            ) : (
                <ol className="space-y-2">
                    {sessions.map((session) => (
                        <MediaSessionRow key={session.id} session={session} />
                    ))}
                </ol>
            )}
        </section>
    );
}
