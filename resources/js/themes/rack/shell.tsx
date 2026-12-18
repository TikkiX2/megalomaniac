import { Link, usePage } from '@inertiajs/react';
import { Settings } from 'lucide-react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { UserMenuContent } from '@/components/user-menu-content';
import { useInitials } from '@/hooks/use-initials';
import { useTranslation } from '@/lib/i18n';
import { findActiveArea, navAreas } from '@/lib/navigation-areas';
import { cn } from '@/lib/utils';
import type { SharedData } from '@/types';
import type { ShellProps } from '../types';
import { useClock } from '../use-clock';
import { useConsoleMenu } from '../use-console-menu';
import { RackPatchbay } from './menu';

function Screws() {
    return (
        <span className="rack-screws" aria-hidden="true">
            <span className="rack-screw" />
            <span className="rack-screw" />
            <span className="rack-screw" />
        </span>
    );
}

export default function RackShell({ children }: ShellProps) {
    const { t } = useTranslation();
    const page = usePage<SharedData & { approvals_pending_count: number }>();
    const { auth } = page.props;
    const pathname = page.url.split('?')[0];
    const getInitials = useInitials();
    const clock = useClock();
    const { menuOpen, setMenuOpen, homeRef } = useConsoleMenu('rack');
    const settingsActive = pathname.startsWith('/settings');
    const activeArea = findActiveArea(pathname);
    const channel = activeArea
        ? String(
              navAreas.findIndex((area) => area.key === activeArea.key) + 1,
          ).padStart(2, '0')
        : '00';

    return (
        <div className="rack-shell min-h-dvh">
            <a
                href="#theme-content"
                className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
            >
                {t('common.skipToContent')}
            </a>

            <div className="rack-frame">
                <aside className="rack-rail" aria-hidden="true">
                    <Screws />
                </aside>

                <div className="rack-unit">
                    <header className="rack-master">
                        <div className="rack-brand">
                            <span
                                className="rack-led is-on"
                                aria-hidden="true"
                            />
                            <span className="rack-brand-name">
                                Megalomaniac
                            </span>
                            <span
                                className="rack-brand-model"
                                aria-hidden="true"
                            >
                                PRO · RACK UNIT
                            </span>
                        </div>

                        <div className="rack-display" aria-hidden="true">
                            <span className="rack-display-clock">
                                {clock || '--:--'}
                            </span>
                            <span className="rack-vu">
                                <span className="rack-vu-needle" />
                            </span>
                        </div>

                        <div className="rack-master-actions">
                            <button
                                ref={homeRef}
                                type="button"
                                onClick={() => setMenuOpen(true)}
                                aria-haspopup="dialog"
                                aria-expanded={menuOpen}
                                className="rack-patch-button"
                            >
                                <span
                                    className={cn(
                                        'rack-led',
                                        menuOpen && 'is-on',
                                    )}
                                    aria-hidden="true"
                                />
                                {t('shell.rack.patchbay')}
                            </button>

                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <button
                                        type="button"
                                        className="rack-knob-button"
                                        aria-label={
                                            auth.user
                                                ? t('shell.user.menuOf', {
                                                      name: auth.user.name,
                                                  })
                                                : t('shell.user.menu')
                                        }
                                    >
                                        <span aria-hidden="true">
                                            {auth.user
                                                ? getInitials(auth.user.name)
                                                : '—'}
                                        </span>
                                    </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent
                                    align="end"
                                    className="rack-menu"
                                >
                                    <UserMenuContent user={auth.user} />
                                </DropdownMenuContent>
                            </DropdownMenu>

                            <Link
                                href="/settings/appearance"
                                aria-label={t('shell.settingsAppearance')}
                                className={cn(
                                    'rack-knob-button',
                                    settingsActive && 'is-on',
                                )}
                            >
                                <Settings
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            </Link>
                        </div>
                    </header>

                    <nav
                        aria-label={t('shell.rack.modules')}
                        className="rack-modules"
                    >
                        {navAreas.map((area, index) => (
                            <Link
                                key={area.key}
                                href={area.href}
                                className={cn(
                                    'rack-module',
                                    activeArea?.key === area.key && 'is-active',
                                )}
                            >
                                <span
                                    className="rack-module-led"
                                    aria-hidden="true"
                                />
                                <span
                                    className="rack-module-channel"
                                    aria-hidden="true"
                                >
                                    {String(index + 1).padStart(2, '0')}
                                </span>
                                {t(area.titleKey)}
                            </Link>
                        ))}
                        <Link
                            href="/settings/appearance"
                            className={cn(
                                'rack-module',
                                settingsActive && 'is-active',
                            )}
                        >
                            <span
                                className="rack-module-led"
                                aria-hidden="true"
                            />
                            <span
                                className="rack-module-channel"
                                aria-hidden="true"
                            >
                                99
                            </span>
                            {t('shell.system.appearance')}
                        </Link>
                    </nav>

                    <main id="theme-content" tabIndex={-1} className="rack-bay">
                        <div className="rack-bay-header">
                            <span className="rack-bay-channel">
                                CH {channel}
                            </span>
                            <span className="rack-bay-area">
                                {activeArea
                                    ? t(activeArea.titleKey)
                                    : t('shell.rack.defaultArea')}
                            </span>
                            <span className="rack-bay-knobs" aria-hidden="true">
                                <span className="rack-knob" />
                                <span className="rack-knob" />
                            </span>
                        </div>

                        {children}
                    </main>

                    <footer className="rack-serial">
                        <span aria-hidden="true">SN 0412-98</span>
                        <span>{t('shell.rack.footer')}</span>
                        <span aria-hidden="true">MADE FOR DAILY USE</span>
                    </footer>
                </div>

                <aside className="rack-rail" aria-hidden="true">
                    <Screws />
                </aside>
            </div>

            <RackPatchbay
                open={menuOpen}
                onOpenChange={setMenuOpen}
                pathname={pathname}
                restoreFocusRef={homeRef}
            />
        </div>
    );
}
