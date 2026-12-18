import { Link } from '@inertiajs/react';
import { ArrowLeft, Settings, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import AppLogoIcon from '@/components/app-logo-icon';
import { useIsMobile } from '@/hooks/use-mobile';
import { useTranslation } from '@/lib/i18n';
import {
    findActiveArea,
    findActiveItem,
    navAreas,
} from '@/lib/navigation-areas';
import type { NavAreaItem } from '@/lib/navigation-areas';
import { cn } from '@/lib/utils';
import { logout } from '@/routes';
import { ConsoleMenu } from '../console-menu';
import { itemIcon } from '../item-icons';
import { systemArea, systemItems } from '../system-items';
import { useClock } from '../use-clock';

function moveFocus(
    container: HTMLElement | null,
    selector: string,
    columns: number,
    event: React.KeyboardEvent<HTMLElement>,
): void {
    const items = Array.from(
        container?.querySelectorAll<HTMLElement>(selector) ?? [],
    );
    const index = items.indexOf(document.activeElement as HTMLElement);

    if (index === -1) {
        return;
    }

    let next = index;

    if (event.key === 'ArrowRight') {
        next = index + 1;
    } else if (event.key === 'ArrowLeft') {
        next = index - 1;
    } else if (event.key === 'ArrowDown') {
        next = index + columns;
    } else if (event.key === 'ArrowUp') {
        next = index - columns;
    } else {
        return;
    }

    event.preventDefault();
    items[Math.max(0, Math.min(next, items.length - 1))]?.focus();
}

export function WiiMenu({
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
    const activeArea = useMemo(() => findActiveArea(pathname), [pathname]);
    const settingsActive = pathname.startsWith('/settings');
    const [view, setView] = useState<string | null>(null);
    const homeGridRef = useRef<HTMLDivElement | null>(null);
    const areaGridRef = useRef<HTMLDivElement | null>(null);
    const backRef = useRef<HTMLButtonElement | null>(null);
    const initialFocusRef = useRef<HTMLElement | null>(null);
    const previousView = useRef<string | null>(null);

    const focusChannel = (key: string): void => {
        homeGridRef.current
            ?.querySelector<HTMLElement>(`[data-wii-channel="${key}"]`)
            ?.focus();
    };

    useEffect(() => {
        if (previousView.current !== null && view === null) {
            focusChannel(previousView.current);
        }

        previousView.current = view;
    }, [view]);

    useEffect(() => {
        if (view !== null) {
            backRef.current?.focus();
        }
    }, [view]);

    const closeMenu = (): void => {
        onOpenChange(false);
    };

    const backHome = (): void => {
        setView(null);
    };

    const handleEscape = (event: KeyboardEvent): void => {
        if (view !== null) {
            event.preventDefault();
            backHome();
        }
    };

    const isSystemView = view === 'system';
    const area =
        view && !isSystemView
            ? (navAreas.find((entry) => entry.key === view) ?? null)
            : null;
    const activeItem = area ? findActiveItem(pathname, area) : null;
    const pageCount = isSystemView
        ? systemItems.length
        : area
          ? area.groups.reduce((total, group) => total + group.items.length, 0)
          : 0;
    const initialChannelKey = settingsActive
        ? 'settings'
        : (activeArea?.key ?? navAreas[0].key);

    const renderHome = (): ReactNode => (
        <div
            key="home"
            className="wii-menu__view wii-scroll flex min-h-0 flex-1 flex-col justify-center overflow-y-auto px-4 pb-6 md:px-8"
        >
            <div className="mb-4 flex items-end justify-between px-1">
                <h1 className="text-xl font-black tracking-tight text-foreground md:text-2xl">
                    {t('shell.wii.channels')}
                </h1>
                <span className="text-[10px] font-bold tracking-[0.22em] text-muted-foreground uppercase">
                    {isMobile ? '2 × 6' : '4 × 3'}
                </span>
            </div>

            <div
                ref={homeGridRef}
                onKeyDown={(event) =>
                    moveFocus(
                        homeGridRef.current,
                        '[data-wii-channel]',
                        isMobile ? 2 : 4,
                        event,
                    )
                }
                className="grid grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-4"
            >
                {navAreas.map((entry) => {
                    const Icon = entry.icon;
                    const isActive = activeArea?.key === entry.key;

                    return (
                        <button
                            key={entry.key}
                            type="button"
                            data-wii-channel={entry.key}
                            aria-current={isActive ? 'true' : undefined}
                            ref={(node) => {
                                if (entry.key === initialChannelKey) {
                                    initialFocusRef.current = node;
                                }
                            }}
                            onClick={() => setView(entry.key)}
                            className={cn(
                                'wii-channel flex min-h-24 flex-col items-center justify-center gap-2 rounded-3xl border bg-card px-2 py-4 text-center shadow-[0_10px_24px_rgba(11,132,196,0.12)] md:min-h-32',
                                isActive
                                    ? 'border-primary ring-2 ring-primary/25'
                                    : 'border-border',
                            )}
                        >
                            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-secondary text-primary md:h-14 md:w-14">
                                <Icon className="h-5 w-5 md:h-6 md:w-6" />
                            </span>
                            <span className="text-[11px] font-bold text-card-foreground md:text-xs">
                                {t(entry.titleKey)}
                            </span>
                        </button>
                    );
                })}

                <button
                    type="button"
                    data-wii-channel="settings"
                    aria-current={settingsActive ? 'true' : undefined}
                    ref={(node) => {
                        if (initialChannelKey === 'settings') {
                            initialFocusRef.current = node;
                        }
                    }}
                    onClick={() => setView('system')}
                    className={cn(
                        'wii-channel flex min-h-24 flex-col items-center justify-center gap-2 rounded-3xl border bg-card px-2 py-4 text-center shadow-[0_10px_24px_rgba(11,132,196,0.12)] md:min-h-32',
                        settingsActive
                            ? 'border-primary ring-2 ring-primary/25'
                            : 'border-border',
                    )}
                >
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-secondary text-primary md:h-14 md:w-14">
                        <Settings className="h-5 w-5 md:h-6 md:w-6" />
                    </span>
                    <span className="text-[11px] font-bold text-card-foreground md:text-xs">
                        {t('common.settings')}
                    </span>
                </button>
            </div>
        </div>
    );

    const renderArea = (): ReactNode => {
        if (!area && !isSystemView) {
            return null;
        }

        const title = isSystemView
            ? t(systemArea.titleKey)
            : area
              ? t(area.titleKey)
              : '';

        return (
            <div
                key={`area-${view}`}
                className="wii-menu__view flex min-h-0 flex-1 flex-col px-4 pb-6 md:px-8"
            >
                <div className="mb-4 flex items-center gap-3">
                    <button
                        ref={backRef}
                        type="button"
                        onClick={backHome}
                        onKeyDown={(event) => {
                            if (
                                event.key === 'ArrowDown' ||
                                event.key === 'ArrowRight'
                            ) {
                                event.preventDefault();
                                areaGridRef.current
                                    ?.querySelector<HTMLElement>(
                                        '[data-wii-page]',
                                    )
                                    ?.focus();
                            }
                        }}
                        className="flex min-h-11 items-center gap-2 rounded-full border border-border bg-white/85 px-4 text-xs font-bold text-foreground shadow-sm"
                    >
                        <ArrowLeft className="h-4 w-4" />
                        {t('shell.wii.back')}
                    </button>
                    <div className="min-w-0">
                        <h1 className="truncate text-xl font-black tracking-tight md:text-2xl">
                            {title}
                        </h1>
                        <p className="text-[10px] font-bold tracking-[0.2em] text-muted-foreground uppercase">
                            {t('shell.menu.accessCount', {
                                count: pageCount,
                            })}
                        </p>
                    </div>
                </div>

                <div
                    ref={areaGridRef}
                    onKeyDown={(event) =>
                        moveFocus(
                            areaGridRef.current,
                            '[data-wii-page]',
                            isMobile ? 2 : 3,
                            event,
                        )
                    }
                    className="wii-scroll min-h-0 flex-1 content-start overflow-y-auto pr-1"
                >
                    <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-3">
                        {isSystemView
                            ? systemItems.map((item) => {
                                  const Icon = item.icon;
                                  const className =
                                      'wii-page flex min-h-16 items-center gap-2.5 rounded-2xl border border-border bg-card px-3 py-3 text-xs font-semibold text-card-foreground shadow-sm';

                                  if (item.logout) {
                                      return (
                                          <Link
                                              key={item.titleKey}
                                              href={logout()}
                                              as="button"
                                              data-wii-page
                                              onClick={closeMenu}
                                              className={className}
                                          >
                                              <Icon className="h-4 w-4 shrink-0 text-primary" />
                                              <span className="line-clamp-2">
                                                  {t(item.titleKey)}
                                              </span>
                                          </Link>
                                      );
                                  }

                                  return (
                                      <Link
                                          key={item.href}
                                          href={item.href ?? '#'}
                                          prefetch
                                          data-wii-page
                                          aria-current={
                                              item.href &&
                                              pathname.startsWith(item.href)
                                                  ? 'page'
                                                  : undefined
                                          }
                                          onClick={closeMenu}
                                          className={className}
                                      >
                                          <Icon className="h-4 w-4 shrink-0 text-primary" />
                                          <span className="line-clamp-2">
                                              {t(item.titleKey)}
                                          </span>
                                      </Link>
                                  );
                              })
                            : area?.groups.map((group, groupIndex) => (
                                  <div
                                      key={group.labelKey ?? groupIndex}
                                      className="contents"
                                  >
                                      {group.labelKey && (
                                          <p className="col-span-full px-1 pt-2 text-[9px] font-black tracking-[0.22em] text-muted-foreground/70 uppercase">
                                              {t(group.labelKey)}
                                          </p>
                                      )}
                                      {group.items.map((item: NavAreaItem) => {
                                          const Icon = itemIcon(item.href);

                                          return (
                                              <Link
                                                  key={`${item.href}-${groupIndex}`}
                                                  href={item.href}
                                                  prefetch
                                                  data-wii-page
                                                  aria-current={
                                                      activeItem?.href ===
                                                      item.href
                                                          ? 'page'
                                                          : undefined
                                                  }
                                                  onClick={closeMenu}
                                                  className="wii-page flex min-h-16 items-center gap-2.5 rounded-2xl border border-border bg-card px-3 py-3 text-xs font-semibold text-card-foreground shadow-sm"
                                              >
                                                  <Icon className="h-4 w-4 shrink-0 text-primary" />
                                                  <span className="line-clamp-2">
                                                      {t(item.titleKey)}
                                                  </span>
                                              </Link>
                                          );
                                      })}
                                  </div>
                              ))}
                    </div>
                </div>
            </div>
        );
    };

    return (
        <ConsoleMenu
            open={open}
            onOpenChange={onOpenChange}
            theme="wii"
            label={t('shell.wii.label')}
            description={t('shell.wii.description')}
            className="wii-menu"
            restoreFocusRef={restoreFocusRef}
            initialFocusRef={initialFocusRef}
            onEscapeKeyDown={handleEscape}
            onClosed={() => setView(null)}
        >
            <div className="flex h-full flex-col">
                <header className="flex items-center justify-between gap-3 px-5 pt-5 md:px-8 md:pt-6">
                    <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-primary shadow-[0_10px_24px_rgba(11,132,196,0.18)]">
                            <AppLogoIcon className="h-5 w-5 fill-current" />
                        </span>
                        <div>
                            <p className="text-sm font-black tracking-tight">
                                Megalomaniac
                            </p>
                            <p className="text-[9px] font-bold tracking-[0.24em] text-muted-foreground uppercase">
                                {t('shell.wii.label')}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                        <time className="text-xs font-bold text-muted-foreground tabular-nums">
                            {clock}
                        </time>
                        <button
                            type="button"
                            onClick={closeMenu}
                            aria-label={t('shell.wii.close')}
                            className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-white/85 text-muted-foreground shadow-sm transition-colors hover:text-foreground"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                </header>

                {view ? renderArea() : renderHome()}

                <footer className="hidden items-center gap-5 border-t border-border/60 px-8 py-3 text-[10px] font-bold tracking-[0.16em] text-muted-foreground uppercase md:flex">
                    <span>{t('shell.wii.hintNavigate')}</span>
                    <span>{t('shell.wii.hintOpen')}</span>
                    <span>{t('shell.wii.hintBack')}</span>
                </footer>
            </div>
        </ConsoleMenu>
    );
}
