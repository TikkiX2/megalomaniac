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
import { Ps3Menu } from './menu';
import Ps3Wave from './wave';

export default function Ps3Shell({ children }: ShellProps) {
    const { t } = useTranslation();
    const page = usePage<SharedData & { approvals_pending_count: number }>();
    const { auth } = page.props;
    const pathname = page.url.split('?')[0];
    const getInitials = useInitials();
    const clock = useClock();
    const { menuOpen, setMenuOpen, homeRef } = useConsoleMenu('ps3');
    const settingsActive = pathname.startsWith('/settings');

    return (
        <div className="ps3-shell relative min-h-dvh bg-background text-foreground md:h-dvh md:overflow-hidden">
            {!menuOpen && <Ps3Wave />}

            <div className="relative z-10 flex min-h-dvh flex-col md:h-full md:min-h-0">
                <a
                    href="#theme-content"
                    className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
                >
                    {t('common.skipToContent')}
                </a>

                <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-white/5 bg-background/75 px-4 py-2 backdrop-blur-xl md:static md:px-6">
                    <button
                        ref={homeRef}
                        type="button"
                        onClick={() => setMenuOpen(true)}
                        aria-label={t('shell.ps3.openMenu')}
                        aria-haspopup="dialog"
                        className="flex min-h-11 items-center gap-2.5 rounded-full text-left"
                    >
                        <span className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-primary">
                            <AppLogoIcon className="h-5 w-5 fill-current" />
                        </span>
                        <span className="hidden text-[10px] font-semibold tracking-[0.3em] text-muted-foreground uppercase sm:block">
                            XMB
                        </span>
                    </button>

                    <div className="flex items-center gap-2.5">
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <button
                                    type="button"
                                    aria-label={t('shell.user.menuOf', {
                                        name: auth.user.name,
                                    })}
                                    className="flex min-h-11 items-center gap-2 rounded-full border border-white/10 bg-white/5 py-2 pr-1 pl-1 text-xs text-muted-foreground transition-colors hover:text-foreground sm:py-1 sm:pr-3"
                                >
                                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-[10px] font-bold text-foreground">
                                        {getInitials(auth.user.name)}
                                    </span>
                                    <span className="hidden max-w-32 truncate sm:inline">
                                        {auth.user.name}
                                    </span>
                                </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-56">
                                <UserMenuContent user={auth.user} />
                            </DropdownMenuContent>
                        </DropdownMenu>

                        <time className="hidden text-[11px] font-medium text-muted-foreground tabular-nums sm:block">
                            {clock}
                        </time>

                        <Link
                            href="/settings/appearance"
                            aria-label={t('shell.settingsAppearance')}
                            className={cn(
                                'flex h-11 w-11 items-center justify-center rounded-full border transition-colors md:h-9 md:w-9',
                                settingsActive
                                    ? 'border-primary/50 bg-primary/10 text-primary'
                                    : 'border-white/10 bg-white/5 text-muted-foreground hover:text-foreground',
                            )}
                        >
                            <Settings className="h-4 w-4" />
                        </Link>
                    </div>
                </header>

                <main
                    id="theme-content"
                    tabIndex={-1}
                    className="ps3-scroll flex min-h-0 flex-1 flex-col md:overflow-y-auto"
                >
                    {children}
                </main>
            </div>

            <Ps3Menu
                open={menuOpen}
                onOpenChange={setMenuOpen}
                pathname={pathname}
                restoreFocusRef={homeRef}
            />
        </div>
    );
}
