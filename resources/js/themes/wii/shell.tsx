import { Link, usePage } from '@inertiajs/react';
import { Clock, Settings } from 'lucide-react';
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
import { WiiMenu } from './menu';

export default function WiiShell({ children }: ShellProps) {
    const { t } = useTranslation();
    const page = usePage<SharedData & { approvals_pending_count: number }>();
    const { auth } = page.props;
    const pathname = page.url.split('?')[0];
    const getInitials = useInitials();
    const clock = useClock();
    const { menuOpen, setMenuOpen, homeRef } = useConsoleMenu('wii');
    const settingsActive = pathname.startsWith('/settings');

    return (
        <div className="wii-shell flex min-h-dvh flex-col bg-background text-foreground">
            <a
                href="#theme-content"
                className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
            >
                {t('common.skipToContent')}
            </a>

            <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border/60 bg-background/85 px-4 py-2.5 backdrop-blur-xl md:px-6">
                <button
                    ref={homeRef}
                    type="button"
                    onClick={() => setMenuOpen(true)}
                    aria-label={t('shell.wii.openMenu')}
                    aria-haspopup="dialog"
                    className="flex min-h-11 items-center gap-2.5 text-left"
                >
                    <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-white text-primary shadow-[0_10px_24px_rgba(11,132,196,0.18)]">
                        <AppLogoIcon className="h-4 w-4 fill-current" />
                    </span>
                    <div className="hidden sm:block">
                        <p className="text-sm font-black tracking-tight">
                            Megalomaniac
                        </p>
                        <p className="text-[9px] font-bold tracking-[0.22em] text-muted-foreground uppercase">
                            Wii Menu
                        </p>
                    </div>
                </button>

                <div className="flex items-center gap-2">
                    <div className="hidden items-center gap-2 rounded-full border border-border bg-white/80 px-3 py-1.5 text-xs font-bold text-foreground shadow-sm sm:flex">
                        <Clock className="h-3.5 w-3.5 text-primary" />
                        {clock}
                    </div>

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button
                                type="button"
                                aria-label={t('shell.user.menuOf', {
                                    name: auth.user.name,
                                })}
                                className="flex min-h-11 items-center gap-2 rounded-full border border-border bg-white/80 py-2 pr-1 pl-1 text-xs font-semibold text-foreground shadow-sm sm:py-1 sm:pr-3"
                            >
                                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-secondary text-[10px] font-black text-primary">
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
                            'flex h-11 w-11 items-center justify-center rounded-full border bg-white/80 shadow-sm transition-colors md:h-9 md:w-9',
                            settingsActive
                                ? 'border-primary text-primary'
                                : 'border-border text-muted-foreground hover:text-foreground',
                        )}
                    >
                        <Settings className="h-4 w-4" />
                    </Link>
                </div>
            </header>

            <main id="theme-content" tabIndex={-1} className="min-w-0 flex-1">
                {children}
            </main>

            <WiiMenu
                open={menuOpen}
                onOpenChange={setMenuOpen}
                pathname={pathname}
                restoreFocusRef={homeRef}
            />
        </div>
    );
}
