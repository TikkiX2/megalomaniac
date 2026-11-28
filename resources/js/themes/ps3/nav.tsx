import { Link } from '@inertiajs/react';
import * as React from 'react';
import { navAreas } from '@/lib/navigation-areas';
import type { NavArea, NavAreaItem } from '@/lib/navigation-areas';
import { cn } from '@/lib/utils';
import { itemIcon } from '../item-icons';

export type Ps3NavState = {
    activeArea: NavArea | null;
    previewArea: NavArea;
    previewKey: string | null;
    activeItem: NavAreaItem | null;
    approvalsPendingCount: number;
};

type AreaRefs = React.MutableRefObject<Array<HTMLButtonElement | null>>;
type ItemRefs = React.MutableRefObject<Array<HTMLAnchorElement | null>>;

function focusableRefs<T extends HTMLElement>(
    refs: React.MutableRefObject<Array<T | null>>,
): T[] {
    return refs.current.filter((ref): ref is T => ref !== null);
}

function handleItemKeyDown(
    event: React.KeyboardEvent<HTMLElement>,
    itemRefs: ItemRefs,
    onBackToAreas: () => void,
): void {
    if (document.querySelector('[role="dialog"], [role="alertdialog"]')) {
        return;
    }

    const links = focusableRefs(itemRefs);
    const index = links.indexOf(document.activeElement as HTMLAnchorElement);

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();

        if (links.length === 0) {
            return;
        }

        const delta = event.key === 'ArrowDown' ? 1 : -1;
        const current =
            index === -1 ? (event.key === 'ArrowDown' ? -1 : 0) : index;
        links[(current + delta + links.length) % links.length]?.focus();

        return;
    }

    if (event.key === 'ArrowLeft' || event.key === 'Escape') {
        event.preventDefault();
        onBackToAreas();
    }
}

export function Ps3Rail({
    state,
    areaRefs,
    onPreview,
    onFocusFirstItem,
}: {
    state: Ps3NavState;
    areaRefs: AreaRefs;
    onPreview: (key: string) => void;
    onFocusFirstItem: () => void;
}) {
    const focusKey = state.previewKey ?? state.activeArea?.key ?? null;

    React.useEffect(() => {
        if (!focusKey) {
            return;
        }

        const index = navAreas.findIndex((area) => area.key === focusKey);
        areaRefs.current[index]?.scrollIntoView({
            block: 'nearest',
            inline: 'center',
        });
    }, [focusKey, areaRefs]);

    const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>): void => {
        const buttons = focusableRefs(areaRefs);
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

        if (event.key === 'ArrowDown') {
            event.preventDefault();
            onFocusFirstItem();
        }
    };

    return (
        <nav
            aria-label="Áreas"
            className="ps3-rail flex items-end gap-2 overflow-x-auto px-3 pb-2 md:gap-4 md:px-5 md:pb-3"
            onKeyDown={handleKeyDown}
        >
            {navAreas.map((area, index) => {
                const isActive = state.activeArea?.key === area.key;
                const isPreview = state.previewKey === area.key;
                const Icon = area.icon;

                return (
                    <button
                        key={area.key}
                        ref={(node) => {
                            areaRefs.current[index] = node;
                        }}
                        type="button"
                        data-ps3-area={area.key}
                        data-active={isActive ? 'true' : undefined}
                        data-preview={isPreview ? 'true' : undefined}
                        aria-current={isActive ? 'true' : undefined}
                        aria-label={area.title}
                        className="ps3-area flex min-w-16 shrink-0 flex-col items-center gap-1.5 rounded-xl px-1.5 py-1 outline-none md:min-w-20"
                        onClick={() => onPreview(area.key)}
                        onFocus={() => onPreview(area.key)}
                        onMouseEnter={() => onPreview(area.key)}
                    >
                        <span className="ps3-area__icon flex h-11 w-11 items-center justify-center rounded-full border border-transparent bg-white/[0.03] md:h-12 md:w-12">
                            <Icon className="h-5 w-5" />
                        </span>
                        <span className="max-w-20 truncate text-[10px] font-medium tracking-wide md:text-[11px]">
                            {area.title}
                        </span>
                    </button>
                );
            })}
        </nav>
    );
}

function Ps3ItemLink({
    item,
    active,
    approvalsPendingCount,
    refCallback,
}: {
    item: NavAreaItem;
    active: boolean;
    approvalsPendingCount: number;
    refCallback: (node: HTMLAnchorElement | null) => void;
}) {
    const Icon = itemIcon(item.href);
    const showBadge =
        item.badge === 'approvals' && approvalsPendingCount > 0;

    return (
        <Link
            href={item.href}
            prefetch
            ref={(node) => refCallback(node as HTMLAnchorElement | null)}
            data-ps3-item
            aria-current={active ? 'page' : undefined}
            className="ps3-item flex min-h-11 items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-white/5 hover:text-foreground"
        >
            {/* eslint-disable-next-line react-hooks/static-components -- itemIcon is a pure href lookup. */}
            <Icon className="h-4 w-4 shrink-0" />
            <span className="truncate">{item.title}</span>
            {showBadge && (
                <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                    {approvalsPendingCount}
                </span>
            )}
        </Link>
    );
}

export function Ps3ItemColumn({
    state,
    itemRefs,
    onBackToAreas,
}: {
    state: Ps3NavState;
    itemRefs: ItemRefs;
    onBackToAreas: () => void;
}) {
    const groups = React.useMemo(() => {
        let index = 0;

        return state.previewArea.groups.map((group, groupIndex) => ({
            group,
            groupIndex,
            items: group.items.map((item) => ({ item, index: index++ })),
        }));
    }, [state.previewArea]);

    const itemCount = groups.reduce(
        (total, group) => total + group.items.length,
        0,
    );

    return (
        <aside className="hidden w-60 shrink-0 md:flex md:flex-col md:overflow-hidden md:rounded-2xl md:border md:border-white/10 md:bg-black/20">
            <div className="border-b border-white/5 px-4 py-3">
                <p className="text-[9px] font-semibold tracking-[0.22em] text-muted-foreground/60 uppercase">
                    Área
                </p>
                <h2 className="mt-0.5 text-lg font-semibold tracking-tight">
                    {state.previewArea.title}
                </h2>
            </div>

            <div
                className="ps3-scroll min-h-0 flex-1 overflow-y-auto px-2 py-2"
                onKeyDown={(event) =>
                    handleItemKeyDown(event, itemRefs, onBackToAreas)
                }
            >
                {groups.map(({ group, groupIndex, items }) => (
                    <React.Fragment key={group.label ?? groupIndex}>
                        {group.label && (
                            <p className="px-3 pt-3 pb-1 text-[9px] font-semibold tracking-[0.22em] text-muted-foreground/55 uppercase">
                                {group.label}
                            </p>
                        )}
                        {items.map(({ item, index }) => (
                            <Ps3ItemLink
                                key={`${item.href}-${index}`}
                                item={item}
                                active={state.activeItem?.href === item.href}
                                approvalsPendingCount={
                                    state.approvalsPendingCount
                                }
                                refCallback={(node) => {
                                    itemRefs.current[index] = node;
                                }}
                            />
                        ))}
                    </React.Fragment>
                ))}
            </div>

            <div className="border-t border-white/5 px-4 py-3 text-[10px] text-muted-foreground/60">
                {state.previewArea.title} · {itemCount} accesos
            </div>
        </aside>
    );
}

export function Ps3MobileItems({
    state,
    itemRefs,
    onBackToAreas,
}: {
    state: Ps3NavState;
    itemRefs: ItemRefs;
    onBackToAreas: () => void;
}) {
    const items = state.previewArea.groups.flatMap((group) => group.items);

    return (
        <div className="md:hidden">
            <div className="px-4 pb-1">
                <span className="text-[9px] font-semibold tracking-[0.22em] text-muted-foreground/60 uppercase">
                    {state.previewArea.title}
                </span>
            </div>
            <div
                className="ps3-rail flex gap-2 overflow-x-auto px-4 pb-3"
                onKeyDown={(event) =>
                    handleItemKeyDown(event, itemRefs, onBackToAreas)
                }
            >
                {items.map((item, index) => {
                    const Icon = itemIcon(item.href);
                    const active = state.activeItem?.href === item.href;
                    const showBadge =
                        item.badge === 'approvals' &&
                        state.approvalsPendingCount > 0;

                    return (
                        <Link
                            key={`${item.href}-${index}`}
                            href={item.href}
                            prefetch
                            ref={(node) => {
                                itemRefs.current[index] =
                                    node as HTMLAnchorElement | null;
                            }}
                            data-ps3-item
                            aria-current={active ? 'page' : undefined}
                            className={cn(
                                'ps3-item inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3 py-2 text-xs',
                                active
                                    ? 'border-primary/40 bg-primary/10 text-primary'
                                    : 'border-white/10 bg-white/[0.03] text-muted-foreground',
                            )}
                        >
                            <Icon className="h-3.5 w-3.5" />
                            <span>{item.title}</span>
                            {showBadge && (
                                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground">
                                    {state.approvalsPendingCount}
                                </span>
                            )}
                        </Link>
                    );
                })}
            </div>
        </div>
    );
}
