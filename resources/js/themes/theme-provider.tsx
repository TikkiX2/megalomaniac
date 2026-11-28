import { router } from '@inertiajs/react';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { DEFAULT_THEME, isThemeId, THEMES } from './registry';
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
    const definition = THEMES.find((entry) => entry.id === theme);
    const scheme = definition?.scheme ?? 'dark';

    root.dataset.theme = theme;
    root.classList.toggle('dark', scheme === 'dark');
    root.style.colorScheme = scheme;
    localStorage.setItem('ui_theme', theme);
    document.cookie = `ui_theme=${theme};path=/;max-age=31536000;SameSite=Lax`;

    document
        .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
        .forEach((meta) => {
            meta.setAttribute(
                'content',
                definition?.preview.background ?? '#1c0f0f',
            );
        });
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

    useEffect(() => {
        applyTheme(theme);
    }, [theme]);

    const setTheme = useCallback((next: ThemeId) => {
        setThemeState(next);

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
