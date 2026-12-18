import { Link, usePage } from '@inertiajs/react';
import { Settings } from 'lucide-react';
import AppLogoIcon from '@/components/app-logo-icon';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { UserMenuContent } from '@/components/user-menu-content';
import { useInitials } from '@/hooks/use-initials';
import { useTranslation } from '@/lib/i18n';
import { findActiveArea, findActiveItem } from '@/lib/navigation-areas';
import { cn } from '@/lib/utils';
import type { SharedData } from '@/types';
import type { ShellProps } from '../types';
import { useClock } from '../use-clock';
import { useConsoleMenu } from '../use-console-menu';
import { W98StartMenu } from './menu';

export default function W98Shell({ children }: ShellProps) {
    const { t } = useTranslation();
    const page = usePage<SharedData & { approvals_pending_count: number }>();
    const { auth } = page.props;
    const pathname = page.url.split('?')[0];
    const getInitials = useInitials();
    const clock = useClock();
    const { menuOpen, setMenuOpen, homeRef } = useConsoleMenu('w98');
    const settingsActive = pathname.startsWith('/settings');
    const activeArea = findActiveArea(pathname);
    const activeItem = activeArea ? findActiveItem(pathname, activeArea) : null;
    const windowTitle = activeItem
        ? t(activeItem.titleKey)
        : activeArea
          ? t(activeArea.titleKey)
          : t('shell.w98.defaultWindow');

    return (
        <div className="w98-shell min-h-dvh">
            <a
                href="#theme-content"
                className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-[#000080] focus:px-3 focus:py-2 focus:text-white"
            >
                {t('common.skipToContent')}
            </a>

            <div className="w98-window">
                <div className="w98-titlebar">
                    <span className="w98-titlebar-icon" aria-hidden="true">
                        <AppLogoIcon className="size-3.5" />
                    </span>
                    <span className="w98-titlebar-text">
                        {windowTitle} — Megalomaniac 98
                    </span>
                </div>

                <main
                    id="theme-content"
                    tabIndex={-1}
                    className="w98-window-body"
                >
                    {children}
                </main>
            </div>

            <footer className="w98-taskbar">
                <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
                    <DropdownMenuTrigger asChild>
                        <button
                            ref={homeRef}
                            type="button"
                            aria-haspopup="menu"
                            aria-expanded={menuOpen}
                            aria-label={t('shell.w98.openStart')}
                            className="w98-start"
                        >
                            <AppLogoIcon
                                className="size-4"
                                aria-hidden="true"
                            />
                            {t('shell.w98.start')}
                        </button>
                    </DropdownMenuTrigger>

                    <W98StartMenu
                        onOpenChange={setMenuOpen}
                        pathname={pathname}
                    />
                </DropdownMenu>

                <span className="w98-task" aria-current="page">
                    {windowTitle}
                </span>

                <div className="w98-taskbar-right">
                    <Link
                        href="/settings/appearance"
                        aria-label={t('shell.settingsAppearance')}
                        className={cn(
                            'w98-taskbar-button',
                            settingsActive && 'is-active',
                        )}
                    >
                        <Settings className="size-4" aria-hidden="true" />
                    </Link>

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button
                                type="button"
                                className="w98-taskbar-button"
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
                        <DropdownMenuContent align="end" className="w98-menu">
                            <UserMenuContent user={auth.user} />
                        </DropdownMenuContent>
                    </DropdownMenu>

                    <time
                        className="w98-clock"
                        aria-label={t('shell.w98.currentTime')}
                    >
                        {clock}
                    </time>
                </div>
            </footer>
        </div>
    );
}
