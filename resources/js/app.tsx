import { createInertiaApp } from '@inertiajs/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../css/app.css';
import { resolvePage } from './lib/resolve-page';
import { ThemeProvider } from './themes/theme-provider';

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';

createInertiaApp({
    title: (title) => (title ? `${title} - ${appName}` : appName),
    resolve: resolvePage,
    setup({ el, App, props }) {
        const root = createRoot(el);
        const initialTheme = (
            props.initialPage.props as {
                auth?: { user?: { ui_theme?: string } };
            }
        ).auth?.user?.ui_theme;

        root.render(
            <StrictMode>
                <ThemeProvider initialTheme={initialTheme}>
                    <App {...props} />
                </ThemeProvider>
            </StrictMode>,
        );
    },
    progress: {
        color: '#4B5563',
    },
});
