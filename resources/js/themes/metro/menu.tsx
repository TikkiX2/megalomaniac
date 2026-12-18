import { Link } from '@inertiajs/react';
import { X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { CSSProperties, RefObject } from 'react';
import { useEffect, useMemo, useRef } from 'react';
import AppLogoIcon from '@/components/app-logo-icon';
import { useIsMobile } from '@/hooks/use-mobile';
import { useTranslation } from '@/lib/i18n';
import {
    findActiveArea,
    findActiveItem,
    navAreas,
} from '@/lib/navigation-areas';
import { cn } from '@/lib/utils';
import { logout } from '@/routes';
import { ConsoleMenu } from '../console-menu';
import { itemIcon } from '../item-icons';
import { systemArea, systemItems } from '../system-items';
import { useClock } from '../use-clock';
import { tileClass, tileSize } from './tiles';
import type { MetroTileSize } from './tiles';

type StartTile = {
    title: string;
    href?: string;
    icon: LucideIcon;
    size: MetroTileSize;
    active: boolean;
    landing: boolean;
    logout?: boolean;
};

type StartGroup = {
    key: string;
    title: string;
    tiles: StartTile[];
};

export function MetroMenu({
    open,
    onOpenChange,
    pathname,
    restoreFocusRef,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    pathname: string;
    restoreFocusRef: RefObject<HTMLButtonElement | null>;
}) {
    const { t } = useTranslation();
    const clock = useClock();
    const isMobile = useIsMobile();
    const panRef = useRef<HTMLElement | null>(null);
    const initialFocusRef = useRef<HTMLElement | null>(null);
    const dragRef = useRef<{
        active: boolean;
        startX: number;
        startLeft: number;
    }>({ active: false, startX: 0, startLeft: 0 });
    const activeArea = useMemo(() => findActiveArea(pathname), [pathname]);
    const activeItem = activeArea ? findActiveItem(pathname, activeArea) : null;
    const settingsActive = pathname.startsWith('/settings');

    const groups: StartGroup[] = useMemo(() => {
        const areaGroups = navAreas.map((area) => {
            const areaHref = area.href.split('?')[0];
            const landingItems = area.groups.flatMap((group) => group.items);

            return {
                key: area.key,
                title: t(area.titleKey),
                tiles: landingItems.map((item) => ({
                    title: t(item.titleKey),
                    href: item.href,
                    icon: itemIcon(item.href),
                    size: tileSize(item.href),
                    active: activeItem?.href === item.href,
                    landing: item.href.split('?')[0] === areaHref,
                })),
            };
        });

        return [
            ...areaGroups,
            {
                key: systemArea.key,
                title: t(systemArea.titleKey),
                tiles: systemItems.map((item) => ({
                    title: t(item.titleKey),
                    href: item.href,
                    icon: item.icon,
                    size: 'sm' as MetroTileSize,
                    active: item.href
                        ? settingsActive && pathname.startsWith(item.href)
                        : false,
                    landing: false,
                    logout: item.logout,
                })),
            },
        ];
    }, [activeItem, pathname, settingsActive, t]);

    const initialTileHref =
        activeItem?.href ??
        (settingsActive ? '/settings/appearance' : null) ??
        groups[0]?.tiles[0]?.href ??
        null;

    useEffect(() => {
        if (!open || !activeArea) {
            return;
        }

        panRef.current
            ?.querySelector<HTMLElement>(
                `[data-metro-group="${activeArea.key}"]`,
            )
            ?.scrollIntoView({ block: 'nearest', inline: 'start' });
    }, [open, activeArea]);

    useEffect(() => {
        const element = panRef.current;

        if (!element || isMobile) {
            return;
        }

        const handleWheel = (event: WheelEvent): void => {
            if (event.deltaY === 0) {
                return;
            }

            const max = element.scrollWidth - element.clientWidth;
            const next = Math.max(
                0,
                Math.min(max, element.scrollLeft + event.deltaY),
            );

            if (next !== element.scrollLeft) {
                event.preventDefault();
                element.scrollLeft = next;
            }
        };

        element.addEventListener('wheel', handleWheel, { passive: false });

        return () => element.removeEventListener('wheel', handleWheel);
    }, [isMobile]);

    const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>): void => {
        if (event.key === 'Home' || event.key === 'End') {
            const tiles = Array.from(
                event.currentTarget.querySelectorAll<HTMLElement>(
                    '[data-metro-tile]',
                ),
            );
            const tile =
                event.key === 'Home' ? tiles[0] : tiles[tiles.length - 1];

            event.preventDefault();
            tile?.focus();

            return;
        }

        if (
            event.key !== 'ArrowRight' &&
            event.key !== 'ArrowLeft' &&
            event.key !== 'ArrowDown' &&
            event.key !== 'ArrowUp'
        ) {
            return;
        }

        const tiles = Array.from(
            event.currentTarget.querySelectorAll<HTMLElement>(
                '[data-metro-tile]',
            ),
        );

        if (tiles.length === 0) {
            return;
        }

        event.preventDefault();

        const index = tiles.indexOf(document.activeElement as HTMLElement);
        const step =
            event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1;
        const current = index === -1 ? 0 : index;

        tiles[(current + step + tiles.length) % tiles.length]?.focus();
    };

    const handlePointerDown = (
        event: React.PointerEvent<HTMLElement>,
    ): void => {
        if (event.pointerType !== 'mouse' || isMobile) {
            return;
        }

        if ((event.target as HTMLElement).closest('a, button')) {
            return;
        }

        const element = panRef.current;

        if (!element) {
            return;
        }

        dragRef.current = {
            active: true,
            startX: event.clientX,
            startLeft: element.scrollLeft,
        };
        event.currentTarget.setPointerCapture?.(event.pointerId);
    };

    const handlePointerMove = (
        event: React.PointerEvent<HTMLElement>,
    ): void => {
        const element = panRef.current;

        if (!dragRef.current.active || !element) {
            return;
        }

        element.scrollLeft =
            dragRef.current.startLeft -
            (event.clientX - dragRef.current.startX);
    };

    const stopDrag = (): void => {
        dragRef.current.active = false;
    };

    return (
        <ConsoleMenu
            open={open}
            onOpenChange={onOpenChange}
            theme="metro"
            label={t('shell.metro.label')}
            description={t('shell.metro.description')}
            className="metro-start"
            restoreFocusRef={restoreFocusRef}
            initialFocusRef={initialFocusRef}
        >
            <div className="flex h-full flex-col">
                <header className="flex items-center justify-between gap-4 px-5 pt-5 md:px-10">
                    <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 items-center justify-center border border-primary/60 bg-primary/15 text-primary">
                            <AppLogoIcon className="h-4 w-4 fill-current" />
                        </span>
                        <div>
                            <p className="text-sm font-light tracking-wide">
                                Megalomaniac
                            </p>
                            <p className="text-[9px] font-semibold tracking-[0.28em] text-muted-foreground uppercase">
                                Start
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <time className="text-xs font-medium text-muted-foreground tabular-nums">
                            {clock}
                        </time>
                        <button
                            type="button"
                            onClick={() => onOpenChange(false)}
                            aria-label={t('shell.metro.close')}
                            className="flex h-9 w-9 items-center justify-center border border-border bg-card text-muted-foreground transition-colors hover:text-foreground"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                </header>

                <div className="px-5 pt-5 md:px-10">
                    <h1 className="text-3xl font-light tracking-tight md:text-4xl">
                        {t('shell.metro.title')}
                    </h1>
                </div>

                <nav
                    ref={panRef}
                    aria-label={t('shell.metro.navLabel')}
                    onKeyDown={handleKeyDown}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={stopDrag}
                    onPointerCancel={stopDrag}
                    onPointerLeave={stopDrag}
                    className={cn(
                        'metro-start__pan min-h-0 flex-1',
                        isMobile
                            ? 'overflow-x-hidden overflow-y-auto px-4 py-4'
                            : 'metro-pan cursor-grab overflow-x-auto overflow-y-hidden px-4 py-4 active:cursor-grabbing md:px-6',
                    )}
                >
                    <div
                        className={cn(
                            isMobile
                                ? 'flex flex-col gap-6'
                                : 'flex items-start gap-4',
                        )}
                    >
                        {groups.map((group, groupIndex) => (
                            <section
                                key={group.key}
                                data-metro-group={group.key}
                                className={cn(
                                    'metro-start__group',
                                    isMobile ? 'w-full' : 'w-[26rem] shrink-0',
                                )}
                            >
                                <div className="mb-2">
                                    <h2
                                        className={cn(
                                            'text-xl font-light tracking-tight',
                                            activeArea?.key === group.key ||
                                                (group.key === systemArea.key &&
                                                    settingsActive)
                                                ? 'text-foreground'
                                                : 'text-muted-foreground',
                                        )}
                                    >
                                        {group.title}
                                    </h2>
                                </div>

                                <div
                                    className={cn(
                                        'grid grid-flow-row-dense auto-rows-[76px] gap-1.5',
                                        isMobile
                                            ? 'grid-cols-2'
                                            : 'grid-cols-4',
                                    )}
                                >
                                    {group.tiles.map((tile, tileIndex) => {
                                        const Icon = tile.icon;
                                        const delay = `${Math.min((groupIndex * 4 + tileIndex) * 18, 260)}ms`;
                                        const style = {
                                            animationDelay: delay,
                                        } as CSSProperties;
                                        const className = cn(
                                            'metro-tile metro-start__tile relative flex flex-col justify-between overflow-hidden border p-2',
                                            tileClass[tile.size],
                                            tile.active
                                                ? 'border-primary bg-primary text-primary-foreground'
                                                : tile.landing
                                                  ? 'border-primary/40 bg-primary/15 text-foreground hover:bg-primary/25'
                                                  : 'border-border bg-card text-card-foreground hover:bg-secondary',
                                        );

                                        if (tile.logout) {
                                            return (
                                                <Link
                                                    key={tile.title}
                                                    href={logout()}
                                                    as="button"
                                                    data-metro-tile
                                                    style={style}
                                                    onClick={() =>
                                                        onOpenChange(false)
                                                    }
                                                    className={className}
                                                >
                                                    <Icon className="h-4 w-4 shrink-0" />
                                                    <span className="line-clamp-2 text-[10px] leading-tight font-semibold break-words">
                                                        {tile.title}
                                                    </span>
                                                </Link>
                                            );
                                        }

                                        return (
                                            <Link
                                                key={`${tile.href}-${tile.title}`}
                                                href={tile.href ?? '#'}
                                                prefetch
                                                data-metro-tile
                                                aria-current={
                                                    tile.active
                                                        ? 'page'
                                                        : undefined
                                                }
                                                style={style}
                                                ref={(node) => {
                                                    if (
                                                        tile.href ===
                                                        initialTileHref
                                                    ) {
                                                        initialFocusRef.current =
                                                            node as HTMLElement | null;
                                                    }
                                                }}
                                                onClick={() =>
                                                    onOpenChange(false)
                                                }
                                                title={tile.title}
                                                className={className}
                                            >
                                                <Icon className="h-4 w-4 shrink-0" />
                                                <span className="line-clamp-2 text-[10px] leading-tight font-semibold break-words">
                                                    {tile.title}
                                                </span>
                                            </Link>
                                        );
                                    })}
                                </div>
                            </section>
                        ))}
                    </div>
                </nav>

                <footer className="hidden items-center gap-5 border-t border-border/60 px-10 py-3 text-[10px] font-semibold tracking-[0.16em] text-muted-foreground uppercase md:flex">
                    <span>{t('shell.metro.hintPan')}</span>
                    <span>{t('shell.metro.hintNavigate')}</span>
                    <span>{t('shell.metro.hintExit')}</span>
                </footer>
            </div>
        </ConsoleMenu>
    );
}
