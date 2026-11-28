import { router } from '@inertiajs/react';
import { createContext, useCallback, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import { DEFAULT_THEME, isThemeId } from './registry';
import type { ThemeId } from './types';

type ThemeContextValue = {
    theme: ThemeId;
    setTheme: (theme: ThemeId) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readInitialTheme(initialTheme?: string): ThemeId {
    if (typeof document !== 'undefined') {
        const domTheme = document.documentElement.dataset.theme ?? '';

        if (isThemeId(domTheme)) {
            return domTheme;
        }
    }

    return initialTheme && isThemeId(initialTheme) ? initialTheme : DEFAULT_THEME;
}

function applyTheme(theme: ThemeId): void {
    const root = document.documentElement;

    root.dataset.theme = theme;
    root.classList.add('dark');
    root.style.colorScheme = 'dark';
    localStorage.setItem('ui_theme', theme);
    document.cookie = `ui_theme=${theme};path=/;max-age=31536000;SameSite=Lax`;
}

export function ThemeProvider({
    children,
    initialTheme,
}: {
    children: ReactNode;
    initialTheme?: string;
}) {
    const [theme, setThemeState] = useState<ThemeId>(() =>
        readInitialTheme(initialTheme),
    );

    const setTheme = useCallback((next: ThemeId) => {
        setThemeState(next);
        applyTheme(next);

        router.put(
            '/settings/appearance',
            { theme: next },
            {
                preserveScroll: true,
                preserveState: true,
            },
        );
    }, []);

    return (
        <ThemeContext.Provider value={{ theme, setTheme }}>
            {children}
        </ThemeContext.Provider>
    );
}

export function useTheme(): ThemeContextValue {
    const context = useContext(ThemeContext);

    if (!context) {
        throw new Error('useTheme must be used inside ThemeProvider');
    }

    return context;
}
