import { createInertiaApp } from '@inertiajs/react';
import createServer from '@inertiajs/react/server';
import ReactDOMServer from 'react-dom/server';
import { resolvePage } from './lib/resolve-page';
import { ThemeProvider } from './themes/theme-provider';

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';

createServer((page) =>
    createInertiaApp({
        page,
        render: ReactDOMServer.renderToString,
        title: (title) => (title ? `${title} - ${appName}` : appName),
        resolve: resolvePage,
        setup: ({ App, props }) => {
            const initialTheme = (
                props.initialPage.props as {
                    auth?: { user?: { ui_theme?: string } };
                }
            ).auth?.user?.ui_theme;

            return (
                <ThemeProvider initialTheme={initialTheme}>
                    <App {...props} />
                </ThemeProvider>
            );
        },
    }),
);
