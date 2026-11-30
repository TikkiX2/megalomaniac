import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { ThemeId } from './types';

const STORAGE_PREFIX = 'console-menu-seen';

function storageKey(theme: ThemeId): string {
    return `${STORAGE_PREFIX}:${theme}`;
}

export function clearConsoleMenuSeen(theme: ThemeId): void {
    try {
        window.sessionStorage.removeItem(storageKey(theme));
    } catch {
        // sessionStorage can be unavailable in private modes.
    }
}

function readMenuOpen(theme: ThemeId): boolean {
    try {
        return window.sessionStorage.getItem(storageKey(theme)) !== '1';
    } catch {
        return false;
    }
}

/**
 * The console menu is the welcome surface of the session: it opens the first
 * time a theme is mounted, then stays closed until the user presses Home.
 */
export function useConsoleMenu(theme: ThemeId): {
    menuOpen: boolean;
    setMenuOpen: (open: boolean) => void;
    homeRef: RefObject<HTMLButtonElement | null>;
} {
    const [menuOpen, setMenuOpen] = useState<boolean>(() =>
        readMenuOpen(theme),
    );
    const homeRef = useRef<HTMLButtonElement | null>(null);

    useEffect(() => {
        try {
            window.sessionStorage.setItem(storageKey(theme), '1');
        } catch {
            // Ignore storage failures; the menu still works for this mount.
        }
    }, [theme]);

    return { menuOpen, setMenuOpen, homeRef };
}
