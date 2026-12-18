import { Link } from '@inertiajs/react';
import type { RefObject } from 'react';
import { useRef } from 'react';
import { useTranslation } from '@/lib/i18n';
import {
    findActiveArea,
    findActiveItem,
    navAreas,
} from '@/lib/navigation-areas';
import { cn } from '@/lib/utils';
import { logout } from '@/routes';
import { ConsoleMenu } from '../console-menu';
import { systemArea, systemItems } from '../system-items';
import { useClock } from '../use-clock';

/**
 * Patchbay: un canal por área con LED, más el master de sistema a la derecha.
 */
export function RackPatchbay({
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
    const initialFocusRef = useRef<HTMLElement | null>(null);
    const activeArea = findActiveArea(pathname);
    const activeItem = activeArea ? findActiveItem(pathname, activeArea) : null;
    const firstHref = navAreas[0]?.groups[0]?.items[0]?.href ?? null;

    return (
        <ConsoleMenu
            open={open}
            onOpenChange={onOpenChange}
            theme="rack"
            label={t('shell.rack.label')}
            description={t('shell.rack.description')}
            className="rack-patchbay"
            restoreFocusRef={restoreFocusRef}
            initialFocusRef={initialFocusRef}
        >
            <div className="rack-patchbay-frame">
                <header className="rack-patchbay-head">
                    <span className="rack-led is-on" aria-hidden="true" />
                    <span className="rack-patchbay-title">
                        {t('shell.rack.patchbay')}
                    </span>
                    <time className="rack-patchbay-clock">{clock}</time>
                    <button
                        type="button"
                        onClick={() => onOpenChange(false)}
                        aria-label={t('shell.rack.close')}
                        className="rack-patchbay-close"
                    >
                        <span aria-hidden="true">×</span>
                    </button>
                </header>

                <div className="rack-patchbay-channels">
                    {navAreas.map((area, areaIndex) => (
                        <section
                            key={area.key}
                            className="rack-channel"
                            aria-labelledby={`rack-channel-${area.key}`}
                        >
                            <h2
                                id={`rack-channel-${area.key}`}
                                className="rack-channel-head"
                            >
                                <span
                                    className={cn(
                                        'rack-led',
                                        activeArea?.key === area.key && 'is-on',
                                    )}
                                    aria-hidden="true"
                                />
                                <span className="rack-channel-number">
                                    CH {String(areaIndex + 1).padStart(2, '0')}
                                </span>
                                {t(area.titleKey)}
                            </h2>
                            <ul className="rack-jack-list">
                                {area.groups
                                    .flatMap((group) => group.items)
                                    .map((item) => {
                                        const active =
                                            activeItem?.href === item.href;
                                        const isFirst =
                                            item.href === firstHref &&
                                            areaIndex === 0;

                                        return (
                                            <li key={item.href}>
                                                <Link
                                                    href={item.href}
                                                    ref={
                                                        isFirst
                                                            ? (
                                                                  node: HTMLAnchorElement | null,
                                                              ) => {
                                                                  initialFocusRef.current =
                                                                      node;
                                                              }
                                                            : undefined
                                                    }
                                                    onClick={() =>
                                                        onOpenChange(false)
                                                    }
                                                    aria-current={
                                                        active
                                                            ? 'page'
                                                            : undefined
                                                    }
                                                    className={cn(
                                                        'rack-jack',
                                                        active && 'is-active',
                                                    )}
                                                >
                                                    <span
                                                        className="rack-jack-port"
                                                        aria-hidden="true"
                                                    />
                                                    {t(item.titleKey)}
                                                </Link>
                                            </li>
                                        );
                                    })}
                            </ul>
                        </section>
                    ))}

                    <section
                        className="rack-channel rack-channel-master"
                        aria-labelledby="rack-channel-master"
                    >
                        <h2
                            id="rack-channel-master"
                            className="rack-channel-head"
                        >
                            <span
                                className="rack-led is-on"
                                aria-hidden="true"
                            />
                            <span className="rack-channel-number">MASTER</span>
                            {t(systemArea.titleKey)}
                        </h2>
                        <ul className="rack-jack-list">
                            {systemItems.map((item) => (
                                <li key={item.titleKey}>
                                    <Link
                                        href={
                                            item.logout
                                                ? logout()
                                                : (item.href ?? '#')
                                        }
                                        onClick={() => onOpenChange(false)}
                                        className="rack-jack"
                                    >
                                        <span
                                            className="rack-jack-port"
                                            aria-hidden="true"
                                        />
                                        {t(item.titleKey)}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </section>
                </div>

                <footer className="rack-patchbay-foot">
                    <span>{t('shell.rack.hintClose')}</span>
                    <span aria-hidden="true">·</span>
                    <span>{t('shell.rack.hintChannels')}</span>
                </footer>
            </div>
        </ConsoleMenu>
    );
}
