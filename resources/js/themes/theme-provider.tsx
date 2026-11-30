import { router } from '@inertiajs/react';
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
} from 'react';
import type { ReactNode } from 'react';
import { DEFAULT_THEME, isThemeId, THEMES } from './registry';
import type { ThemeId } from './types';
import { clearConsoleMenuSeen } from './use-console-menu';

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

    return initialTheme && isThemeId(initialTheme)
        ? initialTheme
        : DEFAULT_THEME;
}

function focusThemePicker(attempt = 0): void {
    const button = document.querySelector<HTMLButtonElement>(
        '[data-theme-picker][aria-pressed="true"]',
    );

    if (button) {
        button.focus({ preventScroll: true });

        return;
    }

    if (attempt < 20) {
        window.setTimeout(() => focusThemePicker(attempt + 1), 50);
    }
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
    const restoreRef = useRef<{
        scrollY: number;
        mainScroll: number;
    } | null>(null);

    useEffect(() => {
        applyTheme(theme);
    }, [theme]);

    useEffect(() => {
        return router.on('navigate', (event) => {
            const props = event.detail.page.props as {
                auth?: { user?: { ui_theme?: string } | null };
            };
            const stored = props.auth?.user?.ui_theme;
            const next = stored && isThemeId(stored) ? stored : DEFAULT_THEME;

            setThemeState((current) => (current === next ? current : next));
        });
    }, []);

    useEffect(() => {
        const restore = restoreRef.current;

        if (!restore) {
            return;
        }

        restoreRef.current = null;

        window.requestAnimationFrame(() => {
            window.scrollTo(0, restore.scrollY);

            const content =
                document.querySelector<HTMLElement>('#theme-content');

            if (content) {
                content.scrollTop = restore.mainScroll;
            }

            focusThemePicker();
        });
    }, [theme]);

    const setTheme = useCallback(
        (next: ThemeId) => {
            if (next === theme) {
                return;
            }

            const previous = theme;

            restoreRef.current = {
                scrollY: window.scrollY,
                mainScroll:
                    document.querySelector<HTMLElement>('#theme-content')
                        ?.scrollTop ?? 0,
            };
            clearConsoleMenuSeen(next);
            setThemeState(next);

            router.put(
                '/settings/appearance',
                { theme: next },
                {
                    preserveScroll: true,
                    preserveState: true,
                    onError: () => setThemeState(previous),
                    onFinish: () => {
                        window.setTimeout(() => focusThemePicker(), 0);
                    },
                },
            );
        },
        [theme],
    );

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
