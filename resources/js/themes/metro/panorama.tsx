import { Link } from '@inertiajs/react';
import * as React from 'react';
import { navAreas } from '@/lib/navigation-areas';
import type { NavArea, NavAreaItem } from '@/lib/navigation-areas';
import { cn } from '@/lib/utils';
import { itemIcon } from '../item-icons';
import { tileClass, tileSize } from './tiles';

export type MetroNavState = {
    activeArea: NavArea | null;
    activeItem: NavAreaItem | null;
    approvalsPendingCount: number;
};

export function MetroPanorama({ state }: { state: MetroNavState }) {
    const panRef = React.useRef<HTMLElement>(null);
    const dragRef = React.useRef<{
        active: boolean;
        startX: number;
        startLeft: number;
    }>({ active: false, startX: 0, startLeft: 0 });
    const activeKey = state.activeArea?.key ?? null;

    React.useEffect(() => {
        if (!activeKey) {
            return;
        }

        panRef.current
            ?.querySelector<HTMLElement>(
                `[data-metro-column="${activeKey}"]`,
            )
            ?.scrollIntoView({ block: 'nearest', inline: 'start' });
    }, [activeKey]);

    React.useEffect(() => {
        const element = panRef.current;

        if (!element) {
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
    }, []);

    const handleKeyDown = (
        event: React.KeyboardEvent<HTMLElement>,
    ): void => {
        if (event.key === 'Escape') {
            event.preventDefault();
            panRef.current?.scrollTo({ left: 0, behavior: 'auto' });
            panRef.current
                ?.querySelector<HTMLAnchorElement>('[data-metro-tile]')
                ?.focus();

            return;
        }

        if (event.key === 'Home' || event.key === 'End') {
            const columns = Array.from(
                event.currentTarget.querySelectorAll<HTMLElement>(
                    '[data-metro-column]',
                ),
            );
            const column =
                event.key === 'Home'
                    ? columns[0]
                    : columns[columns.length - 1];

            event.preventDefault();
            column
                ?.querySelector<HTMLAnchorElement>('[data-metro-tile]')
                ?.focus();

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
            event.currentTarget.querySelectorAll<HTMLAnchorElement>(
                '[data-metro-tile]',
            ),
        );

        if (tiles.length === 0) {
            return;
        }

        event.preventDefault();

        const index = tiles.indexOf(document.activeElement as HTMLAnchorElement);
        const step =
            event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1;
        const current = index === -1 ? 0 : index;

        tiles[(current + step + tiles.length) % tiles.length]?.focus();
    };

    const handlePointerDown = (
        event: React.PointerEvent<HTMLElement>,
    ): void => {
        if (event.pointerType !== 'mouse') {
            return;
        }

        if ((event.target as HTMLElement).closest('a')) {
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
        <nav
            ref={panRef}
            aria-label="Áreas y páginas"
            className="metro-pan cursor-grab overflow-x-auto active:cursor-grabbing"
            onKeyDown={handleKeyDown}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={stopDrag}
            onPointerCancel={stopDrag}
            onPointerLeave={stopDrag}
        >
            <div className="flex items-start gap-3 px-4 py-3 md:px-6">
                {navAreas.map((area) => {
                    const items = area.groups.flatMap(
                        (group) => group.items,
                    );
                    const isActive = state.activeArea?.key === area.key;
                    const areaHref = area.href.split('?')[0];

                    return (
                        <section
                            key={area.key}
                            data-metro-column={area.key}
                            data-active={isActive ? 'true' : undefined}
                            className="metro-column w-72 shrink-0 snap-start"
                        >
                            <div className="mb-2">
                                <h2
                                    className={cn(
                                        'text-xl font-light tracking-tight',
                                        isActive
                                            ? 'text-foreground'
                                            : 'text-muted-foreground',
                                    )}
                                >
                                    {area.title}
                                </h2>
                                <span
                                    className={cn(
                                        'mt-1 block h-0.5 w-10',
                                        isActive ? 'bg-primary' : 'bg-border',
                                    )}
                                />
                            </div>

                            <div className="grid auto-rows-[56px] grid-flow-row-dense grid-cols-4 gap-1.5">
                                {items.map((item) => {
                                    const size = tileSize(item.href);
                                    const Icon = itemIcon(item.href);
                                    const isItemActive =
                                        state.activeItem?.href === item.href;
                                    const isLanding =
                                        item.href.split('?')[0] === areaHref;
                                    const showBadge =
                                        item.badge === 'approvals' &&
                                        state.approvalsPendingCount > 0;

                                    return (
                                        <Link
                                            key={`${item.href}-${area.key}`}
                                            href={item.href}
                                            prefetch
                                            data-metro-tile
                                            aria-current={
                                                isItemActive
                                                    ? 'page'
                                                    : undefined
                                            }
                                            title={item.title}
                                            className={cn(
                                                'metro-tile relative flex flex-col justify-between overflow-hidden border p-2',
                                                tileClass[size],
                                                isItemActive
                                                    ? 'border-primary bg-primary text-primary-foreground'
                                                    : isLanding
                                                      ? 'border-primary/40 bg-primary/15 text-foreground hover:bg-primary/25'
                                                      : 'border-border bg-card text-card-foreground hover:bg-secondary',
                                            )}
                                        >
                                            <Icon className="h-4 w-4 shrink-0" />
                                            <span className="line-clamp-2 text-[10px] leading-tight font-semibold">
                                                {item.title}
                                            </span>
                                            {showBadge && (
                                                <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center bg-primary px-1 text-[9px] font-bold text-primary-foreground">
                                                    {state.approvalsPendingCount}
                                                </span>
                                            )}
                                        </Link>
                                    );
                                })}
                            </div>
                        </section>
                    );
                })}
            </div>
        </nav>
    );
}
