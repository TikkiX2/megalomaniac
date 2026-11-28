import { Link } from '@inertiajs/react';
import * as React from 'react';
import { navAreas } from '@/lib/navigation-areas';
import type { NavArea, NavAreaItem } from '@/lib/navigation-areas';
import { cn } from '@/lib/utils';
import { itemIcon } from '../item-icons';

export type WiiNavState = {
    activeArea: NavArea | null;
    previewArea: NavArea;
    activeItem: NavAreaItem | null;
    approvalsPendingCount: number;
};

type WiiChannelsProps = {
    state: WiiNavState;
    onPreview: (key: string) => void;
    onNavigate?: () => void;
};

function useGroups(area: NavArea) {
    return React.useMemo(() => {
        let index = 0;

        return {
            itemCount: area.groups.reduce(
                (total, group) => total + group.items.length,
                0,
            ),
            groups: area.groups.map((group, groupIndex) => ({
                group,
                groupIndex,
                items: group.items.map((item) => ({ item, index: index++ })),
            })),
        };
    }, [area]);
}

export function WiiChannels({
    state,
    onPreview,
    onNavigate,
}: WiiChannelsProps) {
    const areaGridRef = React.useRef<HTMLDivElement>(null);
    const pageGridRef = React.useRef<HTMLDivElement>(null);
    const { groups, itemCount } = useGroups(state.previewArea);

    const focusArea = (key: string): void => {
        const buttons = Array.from(
            areaGridRef.current?.querySelectorAll<HTMLButtonElement>(
                '[data-wii-area]',
            ) ?? [],
        );

        buttons
            .find((button) => button.dataset.wiiArea === key)
            ?.focus();
    };

    const handleAreaKeyDown = (
        event: React.KeyboardEvent<HTMLDivElement>,
    ): void => {
        const buttons = Array.from(
            event.currentTarget.querySelectorAll<HTMLButtonElement>(
                '[data-wii-area]',
            ),
        );
        const index = buttons.indexOf(
            document.activeElement as HTMLButtonElement,
        );

        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
            event.preventDefault();

            if (buttons.length === 0) {
                return;
            }

            const delta = event.key === 'ArrowRight' ? 1 : -1;
            const current = index === -1 ? 0 : index;
            buttons[(current + delta + buttons.length) % buttons.length]?.focus();

            return;
        }

        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();

            if (buttons.length === 0) {
                return;
            }

            const current = index === -1 ? 0 : index;
            const next = current + (event.key === 'ArrowDown' ? 2 : -2);

            if (next >= buttons.length) {
                pageGridRef.current
                    ?.querySelector<HTMLAnchorElement>('[data-wii-page]')
                    ?.focus();

                return;
            }

            if (next >= 0) {
                buttons[next]?.focus();
            }

            return;
        }

        if (event.key === 'Enter' || event.key === ' ') {
            const focused = document.activeElement as HTMLButtonElement;
            const key = focused?.dataset.wiiArea;

            if (!key) {
                return;
            }

            event.preventDefault();
            onPreview(key);
            window.requestAnimationFrame(() => {
                pageGridRef.current
                    ?.querySelector<HTMLAnchorElement>('[data-wii-page]')
                    ?.focus();
            });
        }
    };

    const handlePageKeyDown = (
        event: React.KeyboardEvent<HTMLDivElement>,
    ): void => {
        const links = Array.from(
            event.currentTarget.querySelectorAll<HTMLAnchorElement>(
                '[data-wii-page]',
            ),
        );
        const index = links.indexOf(document.activeElement as HTMLAnchorElement);

        if (event.key === 'Escape' && !onNavigate) {
            event.preventDefault();
            focusArea(state.previewArea.key);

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

        event.preventDefault();

        if (links.length === 0) {
            return;
        }

        const step =
            event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1;
        const current = index === -1 ? 0 : index;
        const next =
            event.key === 'ArrowDown' || event.key === 'ArrowUp'
                ? current + step * 2
                : current + step;

        links[(next + links.length) % links.length]?.focus();
    };

    return (
        <div className="space-y-4">
            <div>
                <div
                    ref={areaGridRef}
                    className="grid grid-cols-2 gap-2"
                    onKeyDown={handleAreaKeyDown}
                >
                    {navAreas.map((area) => {
                        const Icon = area.icon;
                        const isActive = state.activeArea?.key === area.key;
                        const isPreview =
                            state.previewArea.key === area.key;

                        return (
                            <button
                                key={area.key}
                                type="button"
                                data-wii-area={area.key}
                                data-active={isActive ? 'true' : undefined}
                                data-preview={isPreview ? 'true' : undefined}
                                aria-current={isActive ? 'true' : undefined}
                                onClick={() => onPreview(area.key)}
                                onFocus={() => onPreview(area.key)}
                                onMouseEnter={() => onPreview(area.key)}
                                className={cn(
                                    'wii-channel flex flex-col items-center gap-2 rounded-2xl border bg-card px-2 py-3 text-center shadow-[0_10px_24px_rgba(11,132,196,0.12)]',
                                    isActive
                                        ? 'border-primary ring-2 ring-primary/20'
                                        : isPreview
                                          ? 'border-primary/40'
                                          : 'border-border',
                                )}
                            >
                                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-secondary text-primary">
                                    <Icon className="h-5 w-5" />
                                </span>
                                <span className="text-[11px] font-bold text-card-foreground">
                                    {area.title}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </div>

            <div>
                <div className="flex items-center justify-between px-1 pb-2">
                    <p className="text-[10px] font-black tracking-[0.22em] text-muted-foreground uppercase">
                        {state.previewArea.title}
                    </p>
                    <p className="text-[10px] font-semibold text-muted-foreground/70">
                        {itemCount} accesos
                    </p>
                </div>

                <div
                    ref={pageGridRef}
                    className="grid grid-cols-2 gap-2"
                    onKeyDown={handlePageKeyDown}
                >
                    {groups.map(({ group, groupIndex, items }) => (
                        <React.Fragment key={group.label ?? groupIndex}>
                            {group.label && (
                                <p className="col-span-2 px-1 pt-1 text-[9px] font-black tracking-[0.2em] text-muted-foreground/60 uppercase">
                                    {group.label}
                                </p>
                            )}
                            {items.map(({ item, index }) => {
                                const Icon = itemIcon(item.href);
                                const isActive =
                                    state.activeItem?.href === item.href;
                                const showBadge =
                                    item.badge === 'approvals' &&
                                    state.approvalsPendingCount > 0;

                                return (
                                    <Link
                                        key={`${item.href}-${index}`}
                                        href={item.href}
                                        prefetch
                                        data-wii-page
                                        aria-current={
                                            isActive ? 'page' : undefined
                                        }
                                        onClick={() => onNavigate?.()}
                                        className={cn(
                                            'wii-page flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-2.5 py-2 text-[11px] font-semibold text-card-foreground shadow-sm',
                                            isActive &&
                                                'border-primary/60 bg-primary/10',
                                        )}
                                    >
                                        <Icon className="h-4 w-4 shrink-0 text-primary" />
                                        <span className="truncate">
                                            {item.title}
                                        </span>
                                        {showBadge && (
                                            <span className="ml-auto flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground">
                                                {state.approvalsPendingCount}
                                            </span>
                                        )}
                                    </Link>
                                );
                            })}
                        </React.Fragment>
                    ))}
                </div>
            </div>
        </div>
    );
}
