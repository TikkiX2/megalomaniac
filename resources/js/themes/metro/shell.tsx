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
import { cn } from '@/lib/utils';
import type { SharedData } from '@/types';
import type { ShellProps } from '../types';
import { useClock } from '../use-clock';
import { useConsoleMenu } from '../use-console-menu';
import { MetroMenu } from './menu';

export default function MetroShell({ children }: ShellProps) {
    const { t } = useTranslation();
    const page = usePage<SharedData & { approvals_pending_count: number }>();
    const { auth } = page.props;
    const pathname = page.url.split('?')[0];
    const getInitials = useInitials();
    const clock = useClock();
    const { menuOpen, setMenuOpen, homeRef } = useConsoleMenu('metro');
    const settingsActive = pathname.startsWith('/settings');

    return (
        <div className="metro-shell min-h-dvh bg-background text-foreground">
            <a
                href="#theme-content"
                className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
            >
                {t('common.skipToContent')}
            </a>

            <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur-xl">
                <div className="flex items-center justify-between gap-3 px-4 py-2.5 md:px-6">
                    <button
                        ref={homeRef}
                        type="button"
                        onClick={() => setMenuOpen(true)}
                        aria-label={t('shell.metro.openMenu')}
                        aria-haspopup="dialog"
                        className="flex min-h-11 items-center gap-2.5 text-left"
                    >
                        <span className="flex h-9 w-9 items-center justify-center border border-primary/50 bg-primary/15 text-primary">
                            <AppLogoIcon className="h-4 w-4 fill-current" />
                        </span>
                        <div className="hidden sm:block">
                            <p className="text-sm font-light tracking-wide">
                                Megalomaniac
                            </p>
                            <p className="text-[9px] font-semibold tracking-[0.28em] text-muted-foreground uppercase">
                                Start
                            </p>
                        </div>
                    </button>

                    <div className="flex items-center gap-2">
                        <time className="hidden text-[11px] font-medium text-muted-foreground tabular-nums sm:block">
                            {clock}
                        </time>

                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <button
                                    type="button"
                                    aria-label={t('shell.user.menuOf', {
                                        name: auth.user.name,
                                    })}
                                    className="flex min-h-11 items-center gap-2 border border-border bg-card py-2 pr-1 pl-1 text-xs font-semibold text-foreground sm:py-1 sm:pr-3"
                                >
                                    <span className="flex h-7 w-7 items-center justify-center bg-secondary text-[10px] font-black text-primary">
                                        {getInitials(auth.user.name)}
                                    </span>
                                    <span className="hidden max-w-28 truncate sm:inline">
                                        {auth.user.name}
                                    </span>
                                </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-56">
                                <UserMenuContent user={auth.user} />
                            </DropdownMenuContent>
                        </DropdownMenu>

                        <Link
                            href="/settings/appearance"
                            aria-label={t('shell.settingsAppearance')}
                            className={cn(
                                'flex h-11 w-11 items-center justify-center border transition-colors md:h-9 md:w-9',
                                settingsActive
                                    ? 'border-primary bg-primary/10 text-primary'
                                    : 'border-border bg-card text-muted-foreground hover:text-foreground',
                            )}
                        >
                            <Settings className="h-4 w-4" />
                        </Link>
                    </div>
                </div>
            </header>

            <main id="theme-content" tabIndex={-1} className="min-w-0">
                {children}
            </main>

            <MetroMenu
                open={menuOpen}
                onOpenChange={setMenuOpen}
                pathname={pathname}
                restoreFocusRef={homeRef}
            />
        </div>
    );
}
