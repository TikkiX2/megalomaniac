import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SheetFooter } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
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
                        Iniciando nuevo ciclo…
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
                        No se pudo guardar la reseña. Se reintentará al seguir
                        escribiendo.
                    </span>
                ) : refreshing ? (
                    <span
                        role="status"
                        className="inline-flex items-center gap-1.5 text-muted-foreground"
                    >
                        <Loader2 aria-hidden className="h-3 w-3 animate-spin" />
                        Actualizando…
                    </span>
                ) : notice !== null ? (
                    <span role="status">{notice}</span>
                ) : autosave === 'pending' || autosave === 'saving' ? (
                    <span
                        role="status"
                        className="inline-flex items-center gap-1.5 text-muted-foreground"
                    >
                        <Loader2 aria-hidden className="h-3 w-3 animate-spin" />
                        Guardando…
                    </span>
                ) : autosave === 'saved' ? (
                    <span role="status">Guardado</span>
                ) : null}
            </div>

            <div className="flex shrink-0 items-center gap-2">
                <Button
                    type="button"
                    variant="ghost"
                    onClick={onClose}
                    disabled={busy}
                >
                    Cancelar
                </Button>
                <Button
                    type="button"
                    onClick={onSave}
                    disabled={busy || loading || !ready}
                    className="shadow-[0_0_18px_rgba(239,68,68,0.25)]"
                >
                    {saving && (
                        <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
                    )}
                    Guardar cambios
                </Button>
            </div>
        </SheetFooter>
    );
}
