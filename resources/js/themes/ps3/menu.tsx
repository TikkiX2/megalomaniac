import { Link } from '@inertiajs/react';
import { X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, RefObject } from 'react';
import { useTranslation } from '@/lib/i18n';
import {
    findActiveArea,
    findActiveItem,
    navAreas,
} from '@/lib/navigation-areas';
import type { NavArea, NavAreaItem } from '@/lib/navigation-areas';
import { cn } from '@/lib/utils';
import { logout } from '@/routes';
import { ConsoleMenu } from '../console-menu';
import { itemIcon } from '../item-icons';
import { systemArea, systemItems } from '../system-items';
import { useClock } from '../use-clock';
import Ps3Wave from './wave';

type Ps3Category = {
    key: string;
    titleKey: NavArea['titleKey'];
    icon: NavArea['icon'];
};

const categories: Ps3Category[] = [
    ...navAreas.map((area) => ({
        key: area.key,
        titleKey: area.titleKey,
        icon: area.icon,
    })),
    {
        key: systemArea.key,
        titleKey: systemArea.titleKey,
        icon: systemArea.icon,
    },
];

function Ps3MenuItem({
    title,
    href,
    active,
    onNavigate,
    logoutItem,
}: {
    title: string;
    href?: string;
    active: boolean;
    onNavigate: () => void;
    logoutItem?: boolean;
}) {
    const Icon = href ? itemIcon(href) : systemArea.icon;
    const className = cn(
        'ps3-menu__item flex min-h-12 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm',
        active ? 'text-foreground' : 'text-muted-foreground',
    );

    if (logoutItem) {
        return (
            <Link
                href={logout()}
                as="button"
                data-ps3-item
                aria-current={active ? 'page' : undefined}
                onClick={onNavigate}
                className={className}
            >
                {/* eslint-disable-next-line react-hooks/static-components -- itemIcon is a pure href lookup. */}
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{title}</span>
            </Link>
        );
    }

    return (
        <Link
            href={href ?? '#'}
            prefetch
            data-ps3-item
            aria-current={active ? 'page' : undefined}
            onClick={onNavigate}
            className={className}
        >
            {/* eslint-disable-next-line react-hooks/static-components -- itemIcon is a pure href lookup. */}
            <Icon className="h-4 w-4 shrink-0" />
            <span className="truncate">{title}</span>
        </Link>
    );
}

function Ps3MenuBody({
    pathname,
    activeArea,
    initialFocusRef,
    onNavigate,
}: {
    pathname: string;
    activeArea: NavArea | null;
    initialFocusRef: RefObject<HTMLElement | null>;
    onNavigate: () => void;
}) {
    const { t } = useTranslation();
    const clock = useClock();
    const navRef = useRef<HTMLElement | null>(null);
    const itemsRef = useRef<HTMLDivElement | null>(null);
    const didInitialScroll = useRef(false);
    const categoryRefs = useRef<Array<HTMLButtonElement | null>>([]);
    const [previewKey, setPreviewKey] = useState<string>(
        () =>
            activeArea?.key ??
            (pathname.startsWith('/settings')
                ? systemArea.key
                : navAreas[0].key),
    );
    const [itemOffset, setItemOffset] = useState(0);

    const previewArea =
        navAreas.find((area) => area.key === previewKey) ?? null;
    const previewSystem = previewKey === systemArea.key;
    const activeItem = previewArea
        ? findActiveItem(pathname, previewArea)
        : null;
    const previewIndex = categories.findIndex(
        (category) => category.key === previewKey,
    );

    const syncOffset = useCallback((): void => {
        const nav = navRef.current;
        const node = categoryRefs.current[previewIndex];

        if (!nav || !node) {
            return;
        }

        const visual = node.offsetLeft - nav.scrollLeft;
        setItemOffset(Math.max(0, Math.min(visual, nav.clientWidth - 320)));
    }, [previewIndex]);

    useEffect(() => {
        syncOffset();
    }, [previewIndex, syncOffset]);

    useEffect(() => {
        if (didInitialScroll.current) {
            return;
        }

        const nav = navRef.current;
        const node = categoryRefs.current[previewIndex];

        if (!nav || !node) {
            return;
        }

        didInitialScroll.current = true;

        const left = node.offsetLeft;
        const right = left + node.offsetWidth;
        const visible =
            left >= nav.scrollLeft && right <= nav.scrollLeft + nav.clientWidth;

        if (!visible) {
            nav.scrollLeft = Math.max(
                0,
                left - nav.clientWidth / 2 + node.clientWidth / 2,
            );
            syncOffset();
        }
    }, [previewIndex, syncOffset]);

    const focusCategory = (delta: number): void => {
        const buttons = categoryRefs.current.filter(
            (node): node is HTMLButtonElement => node !== null,
        );
        const index = buttons.indexOf(
            document.activeElement as HTMLButtonElement,
        );

        if (buttons.length === 0) {
            return;
        }

        const current = index === -1 ? 0 : index;
        buttons[(current + delta + buttons.length) % buttons.length]?.focus();
    };

    const handleCategoryKeyDown = (
        event: React.KeyboardEvent<HTMLElement>,
    ): void => {
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
            event.preventDefault();
            focusCategory(event.key === 'ArrowRight' ? 1 : -1);

            return;
        }

        if (event.key === 'ArrowDown') {
            event.preventDefault();
            itemsRef.current
                ?.querySelector<HTMLElement>('[data-ps3-item]')
                ?.focus();
        }
    };

    const itemList: NavAreaItem[] =
        previewArea?.groups.flatMap((group) => group.items) ?? [];

    const handleItemKeyDown = (
        event: React.KeyboardEvent<HTMLElement>,
    ): void => {
        const links = Array.from(
            itemsRef.current?.querySelectorAll<HTMLElement>(
                '[data-ps3-item]',
            ) ?? [],
        );
        const index = links.indexOf(document.activeElement as HTMLElement);

        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();

            if (links.length === 0) {
                return;
            }

            const delta = event.key === 'ArrowDown' ? 1 : -1;
            const current = index === -1 ? 0 : index;
            links[(current + delta + links.length) % links.length]?.focus();

            return;
        }

        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            focusCategory(event.key === 'ArrowRight' ? 1 : -1);
        }
    };

    return (
        <>
            <Ps3Wave />

            <div className="relative z-10 flex h-full flex-col">
                <header className="flex items-center justify-between gap-4 px-5 pt-5 md:px-10 md:pt-7">
                    <div>
                        <p className="text-[9px] font-semibold tracking-[0.4em] text-muted-foreground/70 uppercase">
                            Megalomaniac
                        </p>
                        <p className="text-xs font-semibold tracking-[0.34em] text-foreground uppercase">
                            XMB
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <time className="text-xs font-medium text-muted-foreground tabular-nums">
                            {clock}
                        </time>
                        <button
                            type="button"
                            onClick={onNavigate}
                            aria-label={t('shell.ps3.close')}
                            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-muted-foreground transition-colors hover:text-foreground"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                </header>

                <div className="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] gap-7 pt-6 pb-8 md:gap-9 md:pt-[16vh] md:pb-12">
                    <nav
                        ref={navRef}
                        aria-label={t('shell.ps3.categories')}
                        onKeyDown={handleCategoryKeyDown}
                        onScroll={syncOffset}
                        className="ps3-menu__categories flex items-end gap-2 overflow-x-auto px-5 py-4 md:gap-5 md:px-10"
                    >
                        {categories.map((category, index) => {
                            const Icon = category.icon;
                            const isActive = activeArea?.key === category.key;
                            const isPreview = previewKey === category.key;

                            return (
                                <button
                                    key={category.key}
                                    type="button"
                                    ref={(node) => {
                                        categoryRefs.current[index] = node;

                                        if (index === previewIndex) {
                                            initialFocusRef.current = node;
                                        }
                                    }}
                                    data-preview={
                                        isPreview ? 'true' : undefined
                                    }
                                    data-active={isActive ? 'true' : undefined}
                                    aria-current={isActive ? 'true' : undefined}
                                    aria-label={t(category.titleKey)}
                                    onClick={() => setPreviewKey(category.key)}
                                    onFocus={() => setPreviewKey(category.key)}
                                    onMouseEnter={() =>
                                        setPreviewKey(category.key)
                                    }
                                    className="ps3-menu__category flex min-w-20 shrink-0 flex-col items-center gap-2 bg-transparent md:min-w-24"
                                >
                                    <span className="ps3-menu__icon flex h-14 w-14 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-muted-foreground md:h-16 md:w-16">
                                        <Icon className="h-6 w-6" />
                                    </span>
                                    <span className="max-w-24 truncate text-[10px] font-medium tracking-wide md:text-[11px]">
                                        {t(category.titleKey)}
                                    </span>
                                </button>
                            );
                        })}
                    </nav>

                    <section
                        key={previewKey}
                        aria-label={
                            previewSystem
                                ? t(systemArea.titleKey)
                                : previewArea
                                  ? t(previewArea.titleKey)
                                  : t('shell.ps3.pagesFallback')
                        }
                        style={
                            {
                                '--ps3-item-offset': `${itemOffset}px`,
                            } as CSSProperties
                        }
                        className="ps3-menu__items min-h-0 px-5 md:px-10"
                    >
                        <div className="flex h-full max-w-md flex-col">
                            <div className="mb-2 flex items-baseline justify-between gap-4">
                                <h2 className="text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
                                    {previewSystem
                                        ? t(systemArea.titleKey)
                                        : previewArea
                                          ? t(previewArea.titleKey)
                                          : ''}
                                </h2>
                                <span className="text-[10px] font-medium tracking-[0.22em] text-muted-foreground/60 uppercase">
                                    {t('shell.menu.accessCount', {
                                        count: previewSystem
                                            ? systemItems.length
                                            : itemList.length,
                                    })}
                                </span>
                            </div>

                            <div
                                ref={itemsRef}
                                onKeyDown={handleItemKeyDown}
                                className="ps3-scroll min-h-0 flex-1 space-y-0.5 overflow-y-auto pr-2"
                            >
                                {previewSystem
                                    ? systemItems.map((item) => (
                                          <Ps3MenuItem
                                              key={item.titleKey}
                                              title={t(item.titleKey)}
                                              href={item.href}
                                              active={
                                                  item.href
                                                      ? pathname.startsWith(
                                                            item.href,
                                                        )
                                                      : false
                                              }
                                              onNavigate={onNavigate}
                                              logoutItem={item.logout}
                                          />
                                      ))
                                    : previewArea?.groups.map(
                                          (group, groupIndex) => (
                                              <div
                                                  key={
                                                      group.labelKey ??
                                                      groupIndex
                                                  }
                                              >
                                                  {group.labelKey && (
                                                      <p className="px-3 pt-3 pb-1 text-[9px] font-semibold tracking-[0.24em] text-muted-foreground/55 uppercase">
                                                          {t(group.labelKey)}
                                                      </p>
                                                  )}
                                                  {group.items.map((item) => (
                                                      <Ps3MenuItem
                                                          key={`${item.href}-${item.titleKey}`}
                                                          title={t(
                                                              item.titleKey,
                                                          )}
                                                          href={item.href}
                                                          active={
                                                              activeItem?.href ===
                                                              item.href
                                                          }
                                                          onNavigate={
                                                              onNavigate
                                                          }
                                                      />
                                                  ))}
                                              </div>
                                          ),
                                      )}
                            </div>
                        </div>
                    </section>
                </div>

                <footer className="hidden items-center gap-5 border-t border-white/5 px-10 py-4 text-[10px] font-medium tracking-[0.16em] text-muted-foreground/55 uppercase md:flex">
                    <span>{t('shell.ps3.hintCategories')}</span>
                    <span>{t('shell.ps3.hintPages')}</span>
                    <span>{t('shell.ps3.hintOpen')}</span>
                    <span>{t('shell.ps3.hintExit')}</span>
                </footer>
            </div>
        </>
    );
}

export function Ps3Menu({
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
    const initialFocusRef = useRef<HTMLElement | null>(null);
    const activeArea = findActiveArea(pathname);

    return (
        <ConsoleMenu
            open={open}
            onOpenChange={onOpenChange}
            theme="ps3"
            label={t('shell.ps3.label')}
            description={t('shell.ps3.description')}
            className="ps3-menu"
            restoreFocusRef={restoreFocusRef}
            initialFocusRef={initialFocusRef}
        >
            <Ps3MenuBody
                pathname={pathname}
                activeArea={activeArea}
                initialFocusRef={initialFocusRef}
                onNavigate={() => onOpenChange(false)}
            />
        </ConsoleMenu>
    );
}
