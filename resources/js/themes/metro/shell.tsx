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
import { findActiveArea, findActiveItem } from '@/lib/navigation-areas';
import { cn } from '@/lib/utils';
import type { SharedData } from '@/types';
import type { ShellProps } from '../types';
import { useClock } from '../use-clock';
import { MetroPanorama } from './panorama';
import type { MetroNavState } from './panorama';

export default function MetroShell({ children }: ShellProps) {
    const page = usePage<
        SharedData & { approvals_pending_count: number }
    >();
    const { auth } = page.props;
    const pathname = page.url.split('?')[0];
    const activeArea = findActiveArea(pathname);
    const activeItem = activeArea
        ? findActiveItem(pathname, activeArea)
        : null;
    const getInitials = useInitials();
    const clock = useClock();
    const settingsActive = pathname.startsWith('/settings');

    const navState: MetroNavState = {
        activeArea,
        activeItem,
        approvalsPendingCount: page.props.approvals_pending_count ?? 0,
    };

    return (
        <div className="metro-shell min-h-dvh bg-background text-foreground">
            <a
                href="#theme-content"
                className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
            >
                Saltar al contenido
            </a>

            <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-xl">
                <div className="flex items-center justify-between gap-3 px-4 py-3 md:px-6">
                    <Link
                        href="/dashboard"
                        className="flex items-center gap-2.5"
                    >
                        <span className="flex h-11 w-11 items-center justify-center border border-primary/50 bg-primary/15 text-primary md:h-9 md:w-9">
                            <AppLogoIcon className="h-5 w-5 fill-current" />
                        </span>
                        <div className="hidden sm:block">
                            <p className="text-sm font-light tracking-wide">
                                Megalomaniac
                            </p>
                            <p className="text-[9px] font-semibold tracking-[0.28em] text-muted-foreground uppercase">
                                Metro
                            </p>
                        </div>
                    </Link>

                    <div className="flex items-center gap-2">
                        <time className="hidden text-[11px] font-medium tabular-nums text-muted-foreground sm:block">
                            {clock}
                        </time>

                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <button
                                    type="button"
                                    aria-label={`Menú de ${auth.user.name}`}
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
                            aria-label="Ajustes de apariencia"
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

            <div className="border-b border-border/70">
                <MetroPanorama state={navState} />
            </div>

            <main
                id="theme-content"
                tabIndex={-1}
                className="min-w-0"
            >
                {children}
            </main>
        </div>
    );
}
