import { Link, usePage } from '@inertiajs/react';
import { Settings } from 'lucide-react';
import { useRef, useState } from 'react';
import AppLogoIcon from '@/components/app-logo-icon';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { UserMenuContent } from '@/components/user-menu-content';
import { useInitials } from '@/hooks/use-initials';
import { useIsMobile } from '@/hooks/use-mobile';
import {
    findActiveArea,
    findActiveItem,
    navAreas,
} from '@/lib/navigation-areas';
import { cn } from '@/lib/utils';
import type { SharedData } from '@/types';
import type { ShellProps } from '../types';
import { useClock } from '../use-clock';
import { Ps3ItemColumn, Ps3MobileItems, Ps3Rail } from './nav';
import type { Ps3NavState } from './nav';
import Ps3Wave from './wave';

export default function Ps3Shell({ children }: ShellProps) {
    const page = usePage<
        SharedData & { approvals_pending_count: number }
    >();
    const { auth } = page.props;
    const pathname = page.url.split('?')[0];
    const activeArea = findActiveArea(pathname);
    const [preview, setPreview] = useState<{
        pathname: string;
        key: string;
    } | null>(null);
    const previewKey =
        preview?.pathname === pathname
            ? preview.key
            : (activeArea?.key ?? null);
    const setPreviewKey = (key: string): void => {
        setPreview({ pathname, key });
    };
    const isMobile = useIsMobile();
    const getInitials = useInitials();
    const clock = useClock();

    const previewArea =
        (previewKey
            ? navAreas.find((area) => area.key === previewKey)
            : null) ?? navAreas[0];
    const activeItem =
        activeArea && activeArea.key === previewArea.key
            ? findActiveItem(pathname, previewArea)
            : null;
    const navState: Ps3NavState = {
        activeArea,
        previewArea,
        previewKey,
        activeItem,
        approvalsPendingCount: page.props.approvals_pending_count ?? 0,
    };

    const areaRefs = useRef<Array<HTMLButtonElement | null>>([]);
    const desktopItemRefs = useRef<Array<HTMLAnchorElement | null>>([]);
    const mobileItemRefs = useRef<Array<HTMLAnchorElement | null>>([]);

    const focusFirstItem = (): void => {
        const refs = isMobile
            ? mobileItemRefs.current
            : desktopItemRefs.current;
        refs.find((ref): ref is HTMLAnchorElement => ref !== null)?.focus();
    };

    const focusArea = (key: string): void => {
        const index = navAreas.findIndex((area) => area.key === key);
        areaRefs.current[index]?.focus();
    };

    const settingsActive = pathname.startsWith('/settings');

    return (
        <div className="ps3-shell relative min-h-dvh bg-background text-foreground md:h-dvh md:overflow-hidden">
            <Ps3Wave />

            <div className="relative z-10 flex min-h-dvh flex-col md:h-full md:min-h-0">
                <a
                    href="#theme-content"
                    className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
                >
                    Saltar al contenido
                </a>

                <div className="sticky top-0 z-30 border-b border-white/5 bg-background/75 backdrop-blur-xl md:static md:border-none md:bg-transparent md:backdrop-blur-none">
                    <header className="flex items-center justify-between gap-3 px-4 py-3 md:px-6">
                        <Link
                            href="/dashboard"
                            className="flex items-center gap-2.5"
                        >
                            <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-white/5 text-primary md:h-9 md:w-9">
                                <AppLogoIcon className="h-5 w-5 fill-current" />
                            </span>
                            <span className="hidden text-[10px] font-semibold tracking-[0.28em] text-muted-foreground uppercase sm:block">
                                Megalomaniac
                            </span>
                        </Link>

                        <div className="flex items-center gap-2.5">
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <button
                                        type="button"
                                        aria-label={`Menú de ${auth.user.name}`}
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

                            <time className="hidden text-[11px] font-medium tabular-nums text-muted-foreground sm:block">
                                {clock}
                            </time>

                            <Link
                                href="/settings/appearance"
                                aria-label="Ajustes de apariencia"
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

                    <Ps3Rail
                        state={navState}
                        areaRefs={areaRefs}
                        onPreview={setPreviewKey}
                        onFocusFirstItem={focusFirstItem}
                    />

                    <Ps3MobileItems
                        state={navState}
                        itemRefs={mobileItemRefs}
                        onBackToAreas={() => focusArea(previewArea.key)}
                    />
                </div>

                <div className="flex flex-1 flex-col gap-3 pb-4 md:min-h-0 md:flex-row md:px-3 md:pb-3">
                    <Ps3ItemColumn
                        state={navState}
                        itemRefs={desktopItemRefs}
                        onBackToAreas={() => focusArea(previewArea.key)}
                    />

                    <main
                        id="theme-content"
                        tabIndex={-1}
                        className="ps3-scroll relative min-w-0 flex-1 md:min-h-0 md:overflow-y-auto md:rounded-2xl md:border md:border-white/10 md:bg-black/25"
                    >
                        {children}
                    </main>
                </div>
            </div>
        </div>
    );
}
