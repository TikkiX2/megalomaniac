import { Loader2 } from 'lucide-react';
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

interface MediaDeleteDialogProps {
    open: boolean;
    title: string | null;
    deleting: boolean;
    error: string | null;
    onOpenChange: (open: boolean) => void;
    onConfirm: () => void;
}

/**
 * Irreversible delete confirmation. A failure keeps the dialog open with the
 * error inside, so the user can retry without reopening the sheet flow.
 */
export default function MediaDeleteDialog({
    open,
    title,
    deleting,
    error,
    onOpenChange,
    onConfirm,
}: MediaDeleteDialogProps) {
    const { t } = useTranslation();

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="border-border bg-card sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>{t('media.delete.title')}</DialogTitle>
                    <DialogDescription>
                        {t('media.delete.description', {
                            title: title ?? '',
                        })}
                    </DialogDescription>
                </DialogHeader>

                {error !== null && (
                    <p
                        role="alert"
                        className="text-sm font-bold text-destructive"
                    >
                        {error}
                    </p>
                )}

                <DialogFooter className="gap-2">
                    <Button
                        type="button"
                        variant="ghost"
                        onClick={() => onOpenChange(false)}
                        disabled={deleting}
                    >
                        {t('common.cancel')}
                    </Button>
                    <Button
                        type="button"
                        variant="destructive"
                        onClick={onConfirm}
                        disabled={deleting}
                    >
                        {deleting && (
                            <Loader2
                                aria-hidden
                                className="h-4 w-4 animate-spin"
                            />
                        )}
                        {t('common.delete')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
