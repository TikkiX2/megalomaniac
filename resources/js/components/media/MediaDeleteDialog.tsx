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
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="border-border bg-card sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Eliminar obra</DialogTitle>
                    <DialogDescription>
                        Se eliminará «{title}» de tu biblioteca junto con su
                        reseña y su progreso. Esta acción no se puede deshacer.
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
                        Cancelar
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
                        Eliminar
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
