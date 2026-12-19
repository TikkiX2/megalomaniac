import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SheetFooter } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { useTranslation } from '@/lib/i18n';
import type { MediaReviewAutosave } from '@/types/media';

interface MediaDetailFooterProps {
    saving: boolean;
    refreshing: boolean;
    repeating: boolean;
    loading: boolean;
    ready: boolean;
    /** Any write or background reload in flight, notes included. */
    busy: boolean;
    /** Autosave state of the review editor; the footer is its status line. */
    autosave: MediaReviewAutosave;
    formError: string | null;
    refreshError: string | null;
    notice: string | null;
    onClose: () => void;
    onSave: () => void;
}

/**
 * Sticky action bar of the sheet.
 *
 * It doubles as the status line: saving shows a compact skeleton, a failed
 * save or background refresh is announced as an alert, and a background
 * reload shows a spinner instead of hiding the loaded body. The review
 * autosave reports here too, after the explicit writes: it is a background
 * write, so it never hides a blocking one.
 */
export default function MediaDetailFooter({
    saving,
    refreshing,
    repeating,
    loading,
    ready,
    busy,
    autosave,
    formError,
    refreshError,
    notice,
    onClose,
    onSave,
}: MediaDetailFooterProps) {
    const { t } = useTranslation();

    return (
        <SheetFooter className="shrink-0 flex-row items-center justify-between gap-2 border-t border-border bg-card/60 px-4 py-3">
            <div className="min-w-0 flex-1 text-xs font-bold text-primary">
                {saving ? (
                    <Skeleton className="h-3 w-24" />
                ) : repeating ? (
                    <span
                        role="status"
                        className="inline-flex items-center gap-1.5 text-muted-foreground"
                    >
                        <Loader2 aria-hidden className="h-3 w-3 animate-spin" />
                        {t('media.footer.startingCycle')}
                    </span>
                ) : formError !== null ? (
                    <span role="alert" className="text-destructive">
                        {formError}
                    </span>
                ) : refreshError !== null ? (
                    <span role="alert" className="text-destructive">
                        {refreshError}
                    </span>
                ) : autosave === 'error' ? (
                    <span role="alert" className="text-destructive">
                        {t('media.footer.reviewSaveError')}
                    </span>
                ) : refreshing ? (
                    <span
                        role="status"
                        className="inline-flex items-center gap-1.5 text-muted-foreground"
                    >
                        <Loader2 aria-hidden className="h-3 w-3 animate-spin" />
                        {t('media.footer.refreshing')}
                    </span>
                ) : notice !== null ? (
                    <span role="status">{notice}</span>
                ) : autosave === 'pending' || autosave === 'saving' ? (
                    <span
                        role="status"
                        className="inline-flex items-center gap-1.5 text-muted-foreground"
                    >
                        <Loader2 aria-hidden className="h-3 w-3 animate-spin" />
                        {t('media.footer.saving')}
                    </span>
                ) : autosave === 'saved' ? (
                    <span role="status">{t('common.saved')}</span>
                ) : null}
            </div>

            <div className="flex shrink-0 items-center gap-2">
                <Button
                    type="button"
                    variant="ghost"
                    onClick={onClose}
                    disabled={busy}
                >
                    {t('common.cancel')}
                </Button>
                <Button
                    type="button"
                    onClick={onSave}
                    disabled={busy || loading || !ready}
                    className="glow-primary"
                >
                    {saving && (
                        <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
                    )}
                    {t('common.saveChanges')}
                </Button>
            </div>
        </SheetFooter>
    );
}
