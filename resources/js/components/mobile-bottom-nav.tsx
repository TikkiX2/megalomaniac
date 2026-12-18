import { Link, usePage } from '@inertiajs/react';
import {
    Brain,
    Dumbbell,
    FolderKanban,
    LayoutGrid,
    MoreHorizontal,
} from 'lucide-react';
import * as React from 'react';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import { dashboard } from '@/routes';

type BottomNavItem = {
    titleKey: TranslationKey;
    href: string;
    icon?: React.ElementType;
    matches: string[];
};

const primaryItems: BottomNavItem[] = [
    {
        titleKey: 'shell.nav.item.today',
        href: dashboard().url,
        icon: LayoutGrid,
        matches: ['/dashboard', '/today'],
    },
    {
        titleKey: 'shell.nav.area.gym',
        href: '/fitness/gym',
        icon: Dumbbell,
        matches: ['/fitness'],
    },
    {
        titleKey: 'shell.nav.item.projects',
        href: '/personal/projects',
        icon: FolderKanban,
        matches: ['/personal'],
    },
    {
        titleKey: 'shell.nav.area.ai',
        href: '/ai/chat',
        icon: Brain,
        matches: ['/ai'],
    },
];

const moreItems: BottomNavItem[] = [
    {
        titleKey: 'shell.nav.item.tasks',
        href: '/personal/tasks',
        matches: ['/personal/tasks'],
    },
    {
        titleKey: 'shell.nav.item.nutrition',
        href: '/fitness/nutrition',
        matches: ['/fitness/nutrition'],
    },
    {
        titleKey: 'shell.nav.item.supplements',
        href: '/fitness/supplements',
        matches: ['/fitness/supplements'],
    },
    {
        titleKey: 'shell.nav.item.shopping',
        href: '/fitness/groceries',
        matches: ['/fitness/groceries'],
    },
    {
        titleKey: 'shell.nav.area.finance',
        href: '/finance/dashboard',
        matches: ['/finance'],
    },
    {
        titleKey: 'shell.nav.area.freelance',
        href: '/freelance/dashboard',
        matches: ['/freelance'],
    },
    {
        titleKey: 'shell.nav.area.health',
        href: '/health',
        matches: ['/health'],
    },
    {
        titleKey: 'shell.nav.area.people',
        href: '/people',
        matches: ['/people'],
    },
    {
        titleKey: 'shell.nav.area.diario',
        href: '/diario',
        matches: ['/diario'],
    },
    {
        titleKey: 'shell.nav.group.inspiration',
        href: '/inspiration',
        matches: ['/inspiration'],
    },
    {
        titleKey: 'shell.nav.item.agents',
        href: '/agents',
        matches: ['/agents'],
    },
    {
        titleKey: 'shell.nav.item.feed',
        href: '/feed',
        matches: ['/feed'],
    },
    {
        titleKey: 'shell.nav.item.files',
        href: '/storage',
        matches: ['/storage'],
    },
    {
        titleKey: 'shell.nav.item.approvals',
        href: '/integrations/approvals',
        matches: ['/integrations/approvals'],
    },
];

export function MobileBottomNav() {
    const { t } = useTranslation();
    const { url } = usePage();
    const detailsRef = React.useRef<HTMLDetailsElement>(null);
    const isMoreActive = moreItems.some((item) =>
        item.matches.some((prefix) => url.startsWith(prefix)),
    );

    // Close the "Más" menu on navigation (Inertia preserves DOM, so <details> would stay open).
    React.useEffect(() => {
        detailsRef.current?.removeAttribute('open');
    }, [url]);

    // Close on Escape / outside click (<details> has no native dismiss).
    React.useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                detailsRef.current?.removeAttribute('open');
            }
        };
        const onPointerDown = (e: PointerEvent) => {
            const el = detailsRef.current;
            if (
                el?.hasAttribute('open') &&
                e.target instanceof Node &&
                !el.contains(e.target)
            ) {
                el.removeAttribute('open');
            }
        };
        document.addEventListener('keydown', onKeyDown);
        document.addEventListener('pointerdown', onPointerDown);
        return () => {
            document.removeEventListener('keydown', onKeyDown);
            document.removeEventListener('pointerdown', onPointerDown);
        };
    }, []);

    return (
        <nav
            aria-label={t('shell.mobileNav.label')}
            className="fixed inset-x-0 bottom-0 z-40 h-16 border-t border-border bg-card md:hidden"
            style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
            <div className="grid h-full w-full max-w-full grid-cols-5 overflow-x-clip overflow-y-visible">
                {primaryItems.map((item) => {
                    const isActive = item.matches.some((prefix) =>
                        url.startsWith(prefix),
                    );
                    const label = t(item.titleKey);
                    const Icon = item.icon;

                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            aria-label={label}
                            aria-current={isActive ? 'page' : undefined}
                            className={`flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
                                isActive
                                    ? 'text-primary'
                                    : 'text-muted-foreground hover:text-foreground'
                            }`}
                        >
                            {Icon && <Icon className="h-5 w-5" aria-hidden />}
                            <span className="leading-none">{label}</span>
                        </Link>
                    );
                })}
                <details ref={detailsRef} className="group relative">
                    <summary
                        aria-label={t('shell.nav.area.more')}
                        className={`flex h-full min-h-[44px] min-w-[44px] cursor-pointer list-none flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors [&::-webkit-details-marker]:hidden ${
                            isMoreActive
                                ? 'text-primary'
                                : 'text-muted-foreground hover:text-foreground'
                        }`}
                    >
                        <MoreHorizontal className="h-5 w-5" aria-hidden />
                        <span className="leading-none">
                            {t('shell.nav.area.more')}
                        </span>
                    </summary>
                    <div className="absolute right-2 bottom-full mb-2 max-h-[60vh] w-48 overflow-x-hidden overflow-y-auto rounded-xl border border-border bg-card shadow-lg">
                        {moreItems.map((item) => {
                            const isActive = item.matches.some((prefix) =>
                                url.startsWith(prefix),
                            );

                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    aria-current={isActive ? 'page' : undefined}
                                    className={`flex min-h-[44px] items-center px-4 text-sm font-semibold transition-colors ${
                                        isActive
                                            ? 'text-primary'
                                            : 'text-muted-foreground hover:text-foreground'
                                    }`}
                                >
                                    {t(item.titleKey)}
                                </Link>
                            );
                        })}
                    </div>
                </details>
            </div>
        </nav>
    );
}
