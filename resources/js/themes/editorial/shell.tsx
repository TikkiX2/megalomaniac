import { Link, usePage } from '@inertiajs/react';
import { Settings } from 'lucide-react';
import { useMemo } from 'react';
import AppLogoIcon from '@/components/app-logo-icon';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { UserMenuContent } from '@/components/user-menu-content';
import { useInitials } from '@/hooks/use-initials';
import { useTranslation } from '@/lib/i18n';
import { findActiveArea, navAreas } from '@/lib/navigation-areas';
import { cn } from '@/lib/utils';
import type { SharedData } from '@/types';
import type { ShellProps } from '../types';
import { useClock } from '../use-clock';
import { useConsoleMenu } from '../use-console-menu';
import { EditorialMenu } from './menu';

export default function EditorialShell({ children }: ShellProps) {
    const { t, locale } = useTranslation();
    const page = usePage<SharedData & { approvals_pending_count: number }>();
    const { auth } = page.props;
    const pathname = page.url.split('?')[0];
    const getInitials = useInitials();
    const clock = useClock();
    const { menuOpen, setMenuOpen, homeRef } = useConsoleMenu('editorial');
    const settingsActive = pathname.startsWith('/settings');
    const activeArea = findActiveArea(pathname);
    const dateLocale = locale === 'en' ? 'en-US' : 'es-AR';
    const today = useMemo(() => {
        const formatter = new Intl.DateTimeFormat(dateLocale, {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
        });

        return formatter
            .format(new Date())
            .replace(/^\w/, (c) => c.toUpperCase());
    }, [dateLocale]);

    return (
        <div className="editorial-shell min-h-dvh">
            <a
                href="#theme-content"
                className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
            >
                {t('common.skipToContent')}
            </a>

            <div className="editorial-runner">
                <span>{today}</span>
                <span aria-hidden="true">·</span>
                <span>N.º 12</span>
                <span aria-hidden="true">·</span>
                <span>{clock}</span>
                <span className="editorial-runner-right">
                    {activeArea
                        ? t('shell.editorial.section', {
                              name: t(activeArea.titleKey),
                          })
                        : t('shell.editorial.digitalSupplement')}
                </span>
            </div>

            <header className="editorial-masthead">
                <div className="editorial-masthead-bar">
                    <button
                        ref={homeRef}
                        type="button"
                        onClick={() => setMenuOpen(true)}
                        aria-haspopup="dialog"
                        aria-expanded={menuOpen}
                        className="editorial-index-button"
                    >
                        <AppLogoIcon className="size-5" aria-hidden="true" />
                        {t('shell.editorial.index')}
                    </button>

                    <Link href="/" className="editorial-mini-wordmark">
                        Megalomaniac
                    </Link>

                    <div className="editorial-masthead-actions">
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <button
                                    type="button"
                                    className="editorial-avatar"
                                    aria-label={
                                        auth.user
                                            ? t('shell.user.menuOf', {
                                                  name: auth.user.name,
                                              })
                                            : t('shell.user.menu')
                                    }
                                >
                                    <span aria-hidden="true">
                                        {auth.user
                                            ? getInitials(auth.user.name)
                                            : '—'}
                                    </span>
                                </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                                align="end"
                                className="editorial-dropdown"
                            >
                                <UserMenuContent user={auth.user} />
                            </DropdownMenuContent>
                        </DropdownMenu>

                        <Link
                            href="/settings/appearance"
                            aria-label={t('shell.settingsAppearance')}
                            className={cn(
                                'editorial-icon-button',
                                settingsActive && 'is-active',
                            )}
                        >
                            <Settings className="size-4" aria-hidden="true" />
                        </Link>
                    </div>
                </div>

                <Link href="/" className="editorial-masthead-title">
                    Megalomaniac
                </Link>
                <p className="editorial-masthead-tagline">
                    {t('shell.editorial.tagline')}
                </p>

                <nav
                    aria-label={t('shell.editorial.sections')}
                    className="editorial-sections"
                >
                    {navAreas.map((area) => (
                        <Link
                            key={area.key}
                            href={area.href}
                            className={cn(
                                'editorial-nav-link',
                                activeArea?.key === area.key && 'is-active',
                            )}
                        >
                            {t(area.titleKey)}
                        </Link>
                    ))}
                    <Link
                        href="/settings/appearance"
                        className={cn(
                            'editorial-nav-link',
                            settingsActive && 'is-active',
                        )}
                    >
                        {t('shell.system.appearance')}
                    </Link>
                </nav>
            </header>

            <main id="theme-content" tabIndex={-1} className="editorial-body">
                {children}
            </main>

            <footer className="editorial-footer">
                <p>{t('shell.editorial.footer')}</p>
                <p className="editorial-footer-meta">
                    {t('shell.editorial.colophon', {
                        year: new Date().getFullYear(),
                    })}
                </p>
            </footer>

            <EditorialMenu
                open={menuOpen}
                onOpenChange={setMenuOpen}
                pathname={pathname}
                restoreFocusRef={homeRef}
            />
        </div>
    );
}
