import { Link } from '@inertiajs/react';
import type { RefObject } from 'react';
import { useEffect, useMemo, useRef } from 'react';
import {
    findActiveArea,
    findActiveItem,
    navAreas,
} from '@/lib/navigation-areas';
import { cn } from '@/lib/utils';
import { logout } from '@/routes';
import { ConsoleMenu } from '../console-menu';
import { systemItems } from '../system-items';
import { useClock } from '../use-clock';

/**
 * Sumario: índice tipográfico del número, en columnas de revista.
 */
export function EditorialMenu({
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
    const clock = useClock();
    const listRef = useRef<HTMLDivElement | null>(null);
    const initialFocusRef = useRef<HTMLElement | null>(null);
    const activeArea = useMemo(() => findActiveArea(pathname), [pathname]);
    const activeItem = activeArea ? findActiveItem(pathname, activeArea) : null;

    useEffect(() => {
        if (!open) {
            return;
        }

        const target =
            (activeItem
                ? listRef.current?.querySelector<HTMLElement>(
                      `[data-editorial-href="${activeItem.href}"]`,
                  )
                : null) ?? null;

        (target ?? initialFocusRef.current)?.scrollIntoView({
            block: 'nearest',
        });
    }, [activeItem, open]);

    return (
        <ConsoleMenu
            open={open}
            onOpenChange={onOpenChange}
            theme="editorial"
            label="Sumario de la revista"
            description="Índice de secciones y páginas de Megalomaniac"
            className="editorial-menu"
            restoreFocusRef={restoreFocusRef}
            initialFocusRef={initialFocusRef}
        >
            <div className="editorial-menu-frame">
                <header className="editorial-menu-head">
                    <p className="editorial-menu-kicker">
                        Megalomaniac <span aria-hidden="true">·</span> Sumario
                    </p>
                    <time className="editorial-menu-clock">{clock}</time>
                    <button
                        ref={
                            initialFocusRef as React.RefObject<HTMLButtonElement>
                        }
                        type="button"
                        onClick={() => onOpenChange(false)}
                        aria-label="Cerrar sumario"
                        className="editorial-menu-close"
                    >
                        <span aria-hidden="true">×</span>
                    </button>
                </header>

                <div ref={listRef} className="editorial-menu-columns">
                    {navAreas.map((area, areaIndex) => (
                        <section
                            key={area.key}
                            className="editorial-menu-section"
                            aria-labelledby={`editorial-section-${area.key}`}
                        >
                            <h2
                                id={`editorial-section-${area.key}`}
                                className="editorial-menu-section-title"
                            >
                                <span
                                    className="editorial-menu-section-number"
                                    aria-hidden="true"
                                >
                                    {String(areaIndex + 1).padStart(2, '0')}
                                </span>
                                {area.title}
                            </h2>
                            <ul className="editorial-menu-list">
                                {area.groups
                                    .flatMap((group) => group.items)
                                    .map((item) => (
                                        <li key={item.href}>
                                            <Link
                                                href={item.href}
                                                data-editorial-href={item.href}
                                                onClick={() =>
                                                    onOpenChange(false)
                                                }
                                                className={cn(
                                                    'editorial-menu-link',
                                                    activeItem?.href ===
                                                        item.href &&
                                                        'is-active',
                                                )}
                                            >
                                                {item.title}
                                            </Link>
                                        </li>
                                    ))}
                            </ul>
                        </section>
                    ))}

                    <section
                        className="editorial-menu-section"
                        aria-labelledby="editorial-section-sistema"
                    >
                        <h2
                            id="editorial-section-sistema"
                            className="editorial-menu-section-title"
                        >
                            <span
                                className="editorial-menu-section-number"
                                aria-hidden="true"
                            >
                                {String(navAreas.length + 1).padStart(2, '0')}
                            </span>
                            Sistema
                        </h2>
                        <ul className="editorial-menu-list">
                            {systemItems.map((item) => (
                                <li key={item.title}>
                                    <Link
                                        href={
                                            item.logout
                                                ? logout()
                                                : (item.href ?? '#')
                                        }
                                        onClick={() => onOpenChange(false)}
                                        className="editorial-menu-link"
                                    >
                                        {item.title}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </section>
                </div>

                <footer className="editorial-menu-footer">
                    <span>Esc cerrar</span>
                    <span aria-hidden="true">·</span>
                    <span>Números de sección al margen</span>
                </footer>
            </div>
        </ConsoleMenu>
    );
}
