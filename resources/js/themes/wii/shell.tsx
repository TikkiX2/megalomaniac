import { Link, usePage } from '@inertiajs/react';
import { Clock, LayoutGrid, Settings } from 'lucide-react';
import { useState } from 'react';
import AppLogoIcon from '@/components/app-logo-icon';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet';
import { UserMenuContent } from '@/components/user-menu-content';
import { useInitials } from '@/hooks/use-initials';
import {
    findActiveArea,
    findActiveItem,
    navAreas,
} from '@/lib/navigation-areas';
import { cn } from '@/lib/utils';
import type { SharedData } from '@/types';
import type { ShellProps } from '../types';
import { useClock } from '../use-clock';
import { WiiChannels } from './channels';
import type { WiiNavState } from './channels';

export default function WiiShell({ children }: ShellProps) {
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
            : (activeArea?.key ?? navAreas[0].key);
    const setPreviewKey = (key: string): void => {
        setPreview({ pathname, key });
    };

    const [sheet, setSheet] = useState<{
        pathname: string;
        open: boolean;
    }>({ pathname, open: false });
    const sheetOpen = sheet.pathname === pathname && sheet.open;
    const setSheetOpen = (open: boolean): void => {
        setSheet({ pathname, open });
    };

    const getInitials = useInitials();
    const clock = useClock();

    const previewArea =
        navAreas.find((area) => area.key === previewKey) ?? navAreas[0];
    const activeItem =
        activeArea && activeArea.key === previewArea.key
            ? findActiveItem(pathname, previewArea)
            : null;
    const navState: WiiNavState = {
        activeArea,
        previewArea,
        activeItem,
        approvalsPendingCount: page.props.approvals_pending_count ?? 0,
    };

    const settingsActive = pathname.startsWith('/settings');

    return (
        <div className="wii-shell flex min-h-dvh flex-col bg-background text-foreground md:h-dvh md:overflow-hidden">
            <a
                href="#theme-content"
                className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
            >
                Saltar al contenido
            </a>

            <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border/60 bg-background/80 px-4 py-3 backdrop-blur-xl md:static md:border-none md:bg-transparent md:px-6 md:py-4 md:backdrop-blur-none">
                <Link href="/dashboard" className="flex items-center gap-2.5">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-primary shadow-[0_10px_24px_rgba(11,132,196,0.18)] md:h-10 md:w-10">
                        <AppLogoIcon className="h-5 w-5 fill-current" />
                    </span>
                    <div className="hidden sm:block">
                        <p className="text-sm font-black tracking-tight">
                            Megalomaniac
                        </p>
                        <p className="text-[10px] font-bold tracking-[0.22em] text-muted-foreground uppercase">
                            Wii Menu
                        </p>
                    </div>
                </Link>

                <div className="flex items-center gap-2">
                    <div className="hidden items-center gap-2 rounded-full border border-border bg-white/80 px-3 py-1.5 text-xs font-bold text-foreground shadow-sm sm:flex">
                        <Clock className="h-3.5 w-3.5 text-primary" />
                        {clock}
                    </div>

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button
                                type="button"
                                aria-label={`Menú de ${auth.user.name}`}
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
                        aria-label="Ajustes de apariencia"
                        className={cn(
                            'flex h-11 w-11 items-center justify-center rounded-full border bg-white/80 shadow-sm transition-colors md:h-9 md:w-9',
                            settingsActive
                                ? 'border-primary text-primary'
                                : 'border-border text-muted-foreground hover:text-foreground',
                        )}
                    >
                        <Settings className="h-4 w-4" />
                    </Link>

                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-11 gap-1.5 border-border bg-white/80 text-foreground shadow-sm md:hidden"
                        onClick={() => setSheetOpen(true)}
                    >
                        <LayoutGrid className="h-4 w-4" />
                        Canales
                    </Button>
                </div>
            </header>

            <div className="flex flex-1 flex-col gap-3 px-3 pb-4 md:min-h-0 md:flex-row md:px-3 md:pb-3">
                <aside className="hidden w-80 shrink-0 md:flex md:flex-col md:overflow-hidden md:rounded-3xl md:border md:border-border md:bg-white/75 md:shadow-[0_18px_45px_rgba(11,132,196,0.14)]">
                    <div className="border-b border-border/70 px-4 py-3">
                        <p className="text-[10px] font-black tracking-[0.22em] text-muted-foreground uppercase">
                            Wii Menu
                        </p>
                        <h2 className="text-lg font-black tracking-tight">
                            Canales
                        </h2>
                    </div>
                    <div className="wii-scroll min-h-0 flex-1 overflow-y-auto p-3">
                        <WiiChannels
                            state={navState}
                            onPreview={setPreviewKey}
                        />
                    </div>
                </aside>

                <main
                    id="theme-content"
                    tabIndex={-1}
                    className="min-w-0 flex-1 md:min-h-0 md:overflow-y-auto"
                >
                    {children}
                </main>
            </div>

            <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
                <SheetContent
                    side="left"
                    className="flex w-[min(92vw,24rem)] flex-col p-0"
                >
                    <SheetHeader className="border-b border-border px-4 py-3">
                        <p className="text-[10px] font-black tracking-[0.22em] text-muted-foreground uppercase">
                            Wii Menu
                        </p>
                        <SheetTitle className="text-lg font-black">
                            Canales
                        </SheetTitle>
                    </SheetHeader>
                    <div className="wii-scroll min-h-0 flex-1 overflow-y-auto p-3">
                        <WiiChannels
                            state={navState}
                            onPreview={setPreviewKey}
                            onNavigate={() => setSheetOpen(false)}
                        />
                    </div>
                </SheetContent>
            </Sheet>
        </div>
    );
}
