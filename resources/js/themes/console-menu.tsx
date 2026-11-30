import type { ReactNode, RefObject } from 'react';
import {
    Dialog,
    DialogDescription,
    DialogFullscreenContent,
    DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import type { ThemeId } from './types';

type ConsoleMenuProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    theme: ThemeId;
    label: string;
    description: string;
    children: ReactNode;
    className?: string;
    initialFocusRef?: RefObject<HTMLElement | null>;
    restoreFocusRef?: RefObject<HTMLElement | null>;
    onEscapeKeyDown?: (event: KeyboardEvent) => void;
    onClosed?: () => void;
};

/**
 * Full-screen Radix dialog shared by the console menus. It owns the focus
 * trap, Escape, scroll lock and focus restoration; each theme supplies its own
 * layout and animation.
 */
export function ConsoleMenu({
    open,
    onOpenChange,
    theme,
    label,
    description,
    children,
    className,
    initialFocusRef,
    restoreFocusRef,
    onEscapeKeyDown,
    onClosed,
}: ConsoleMenuProps) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogFullscreenContent
                aria-describedby={undefined}
                className={cn(
                    'console-menu',
                    `console-menu--${theme}`,
                    className,
                )}
                onOpenAutoFocus={(event) => {
                    const target = initialFocusRef?.current;

                    if (target) {
                        event.preventDefault();
                        target.focus({ preventScroll: true });
                    }
                }}
                onCloseAutoFocus={(event) => {
                    onClosed?.();

                    const target = restoreFocusRef?.current;

                    if (target) {
                        event.preventDefault();
                        target.focus({ preventScroll: true });
                    }
                }}
                onEscapeKeyDown={onEscapeKeyDown}
            >
                <DialogTitle className="sr-only">{label}</DialogTitle>
                <DialogDescription className="sr-only">
                    {description}
                </DialogDescription>
                {children}
            </DialogFullscreenContent>
        </Dialog>
    );
}
