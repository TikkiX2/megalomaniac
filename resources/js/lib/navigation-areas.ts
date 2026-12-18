import type { LucideIcon } from 'lucide-react';
import {
    Brain,
    Briefcase,
    CheckSquare,
    Contact,
    Dumbbell,
    FolderKanban,
    Gamepad2,
    HeartPulse,
    LayoutGrid,
    NotebookPen,
    Wallet,
} from 'lucide-react';
import type { TranslationKey } from '@/lib/i18n';
import { dashboard } from '@/routes';
import freelance from '@/routes/freelance';
import inspiration from '@/routes/inspiration';

export interface NavAreaItem {
    titleKey: TranslationKey;
    href: string;
    match?: string[];
    badge?: 'approvals';
}

export interface NavAreaGroup {
    labelKey?: TranslationKey;
    items: NavAreaItem[];
}

export interface NavArea {
    key: string;
    titleKey: TranslationKey;
    icon: LucideIcon;
    href: string;
    match: string[];
    groups: NavAreaGroup[];
}

export const navAreas: NavArea[] = [
    {
        key: 'today',
        titleKey: 'shell.nav.area.today',
        icon: CheckSquare,
        href: dashboard().url,
        match: ['/dashboard', '/today'],
        groups: [
            {
                items: [
                    {
                        titleKey: 'shell.nav.item.today',
                        href: dashboard().url,
                        match: [dashboard().url, '/today'],
                    },
                    { titleKey: 'shell.nav.item.week', href: '/today/week' },
                    { titleKey: 'shell.nav.item.queue', href: '/today/queue' },
                    {
                        titleKey: 'shell.nav.item.archived',
                        href: '/today/archived',
                    },
                ],
            },
        ],
    },
    {
        key: 'gym',
        titleKey: 'shell.nav.area.gym',
        icon: Dumbbell,
        href: '/fitness/gym',
        match: ['/fitness', '/gym'],
        groups: [
            {
                items: [
                    {
                        titleKey: 'shell.nav.item.training',
                        href: '/fitness/gym',
                    },
                    {
                        titleKey: 'shell.nav.item.routines',
                        href: '/fitness/routines',
                    },
                    {
                        titleKey: 'shell.nav.item.history',
                        href: '/fitness/history',
                    },
                    {
                        titleKey: 'shell.nav.item.nutrition',
                        href: '/fitness/nutrition',
                    },
                    {
                        titleKey: 'shell.nav.item.supplements',
                        href: '/fitness/supplements',
                    },
                    {
                        titleKey: 'shell.nav.item.shopping',
                        href: '/fitness/groceries',
                    },
                ],
            },
        ],
    },
    {
        key: 'personal',
        titleKey: 'shell.nav.area.personal',
        icon: FolderKanban,
        href: '/personal/projects',
        match: ['/personal'],
        groups: [
            {
                items: [
                    {
                        titleKey: 'shell.nav.item.projects',
                        href: '/personal/projects',
                    },
                    {
                        titleKey: 'shell.nav.item.tasks',
                        href: '/personal/tasks',
                    },
                ],
            },
        ],
    },
    {
        key: 'diario',
        titleKey: 'shell.nav.area.diario',
        icon: NotebookPen,
        href: '/diario',
        match: ['/diario'],
        groups: [
            {
                items: [
                    { titleKey: 'shell.nav.item.today', href: '/diario' },
                    {
                        titleKey: 'shell.nav.item.calendar',
                        href: '/diario/calendario',
                    },
                    {
                        titleKey: 'shell.nav.item.all',
                        href: '/diario/todas',
                        match: ['/diario/todas', '/diario/buscar'],
                    },
                    {
                        titleKey: 'shell.nav.item.review',
                        href: '/diario/repaso',
                    },
                ],
            },
        ],
    },
    {
        key: 'media',
        titleKey: 'shell.nav.area.media',
        icon: Gamepad2,
        href: '/multimedia',
        match: ['/multimedia'],
        groups: [
            {
                items: [
                    { titleKey: 'shell.nav.item.library', href: '/multimedia' },
                ],
            },
        ],
    },
    {
        key: 'ai',
        titleKey: 'shell.nav.area.ai',
        icon: Brain,
        href: '/ai/chat',
        match: ['/ai'],
        groups: [
            {
                items: [{ titleKey: 'shell.nav.item.chat', href: '/ai/chat' }],
            },
            {
                labelKey: 'shell.nav.group.assistants',
                items: [
                    { titleKey: 'shell.nav.area.gym', href: '/ai/gym' },
                    {
                        titleKey: 'shell.nav.item.nutrition',
                        href: '/ai/nutrition',
                    },
                    {
                        titleKey: 'shell.nav.item.shopping',
                        href: '/ai/grocery',
                    },
                    {
                        titleKey: 'shell.nav.area.finance',
                        href: '/ai/finance',
                    },
                    {
                        titleKey: 'shell.nav.area.freelance',
                        href: '/ai/freelance',
                    },
                    {
                        titleKey: 'shell.nav.area.health',
                        href: '/ai/health',
                    },
                    {
                        titleKey: 'shell.nav.area.people',
                        href: '/ai/people',
                    },
                ],
            },
            {
                labelKey: 'shell.nav.group.system',
                items: [
                    { titleKey: 'shell.nav.item.sources', href: '/ai/sources' },
                    { titleKey: 'shell.nav.item.memory', href: '/ai/memory' },
                ],
            },
        ],
    },
    {
        key: 'finance',
        titleKey: 'shell.nav.area.finance',
        icon: Wallet,
        href: '/finance/dashboard',
        match: ['/finance'],
        groups: [
            {
                items: [
                    {
                        titleKey: 'shell.nav.item.panel',
                        href: '/finance/dashboard',
                    },
                    {
                        titleKey: 'shell.nav.item.shopping',
                        href: '/finance/purchases',
                    },
                    {
                        titleKey: 'shell.nav.item.incomes',
                        href: '/finance/incomes',
                    },
                ],
            },
        ],
    },
    {
        key: 'freelance',
        titleKey: 'shell.nav.area.freelance',
        icon: Briefcase,
        href: freelance.dashboard().url,
        match: ['/freelance'],
        groups: [
            {
                items: [
                    {
                        titleKey: 'shell.nav.item.panel',
                        href: freelance.dashboard().url,
                    },
                    {
                        titleKey: 'shell.nav.item.clients',
                        href: freelance.clients.index().url,
                    },
                    {
                        titleKey: 'shell.nav.item.projects',
                        href: freelance.projects.index().url,
                    },
                    {
                        titleKey: 'shell.nav.item.quotes',
                        href: freelance.quotes.index().url,
                    },
                ],
            },
        ],
    },
    {
        key: 'health',
        titleKey: 'shell.nav.area.health',
        icon: HeartPulse,
        href: '/health',
        match: ['/health'],
        groups: [
            {
                items: [
                    { titleKey: 'shell.nav.item.panel', href: '/health' },
                    {
                        titleKey: 'shell.nav.item.conditions',
                        href: '/health/conditions',
                    },
                    {
                        titleKey: 'shell.nav.item.medications',
                        href: '/health/medications',
                    },
                    {
                        titleKey: 'shell.nav.item.measurements',
                        href: '/health/measurements',
                    },
                    {
                        titleKey: 'shell.nav.item.symptoms',
                        href: '/health/symptoms',
                    },
                    {
                        titleKey: 'shell.nav.item.studies',
                        href: '/health/studies',
                    },
                    {
                        titleKey: 'shell.nav.item.appointments',
                        href: '/health/appointments',
                    },
                    {
                        titleKey: 'shell.nav.item.professionals',
                        href: '/health/professionals',
                    },
                    {
                        titleKey: 'shell.nav.item.chats',
                        href: '/health/chats',
                    },
                ],
            },
        ],
    },
    {
        key: 'people',
        titleKey: 'shell.nav.area.people',
        icon: Contact,
        href: '/people',
        match: ['/people'],
        groups: [
            {
                items: [
                    { titleKey: 'shell.nav.area.people', href: '/people' },
                    {
                        titleKey: 'shell.nav.item.history',
                        href: '/people/timeline',
                    },
                    {
                        titleKey: 'shell.nav.item.calendar',
                        href: '/people/calendar',
                    },
                ],
            },
        ],
    },
    {
        key: 'more',
        titleKey: 'shell.nav.area.more',
        icon: LayoutGrid,
        href: inspiration.explore().url,
        match: [
            '/inspiration',
            '/agents',
            '/feed',
            '/storage',
            '/integrations',
        ],
        groups: [
            {
                labelKey: 'shell.nav.group.inspiration',
                items: [
                    {
                        titleKey: 'shell.nav.item.explore',
                        href: inspiration.explore().url,
                    },
                    {
                        titleKey: 'shell.nav.item.sourceSettings',
                        href: inspiration.settings.index().url,
                    },
                ],
            },
            {
                labelKey: 'shell.nav.group.system',
                items: [
                    { titleKey: 'shell.nav.item.agents', href: '/agents' },
                    { titleKey: 'shell.nav.item.feed', href: '/feed' },
                    { titleKey: 'shell.nav.item.files', href: '/storage' },
                    {
                        titleKey: 'shell.nav.item.approvals',
                        href: '/integrations/approvals',
                        badge: 'approvals',
                    },
                ],
            },
        ],
    },
];

export function matchesHref(pathname: string, href: string): boolean {
    const cleanPathname = pathname.split('?')[0];
    const cleanHref = href.split('?')[0];

    return (
        cleanPathname === cleanHref ||
        cleanPathname.startsWith(cleanHref === '/' ? '/' : `${cleanHref}/`)
    );
}

export function findActiveArea(pathname: string): NavArea | null {
    let active: NavArea | null = null;
    let activeLength = 0;

    for (const area of navAreas) {
        for (const prefix of area.match) {
            if (matchesHref(pathname, prefix) && prefix.length > activeLength) {
                active = area;
                activeLength = prefix.length;
            }
        }
    }

    return active;
}

export function findActiveItem(
    pathname: string,
    area: NavArea,
): NavAreaItem | null {
    let active: NavAreaItem | null = null;
    let activeLength = 0;

    for (const group of area.groups) {
        for (const item of group.items) {
            const matchedLength = (item.match ?? [item.href])
                .filter((href) => matchesHref(pathname, href))
                .map((href) => href.split('?')[0].length)
                .sort((a, b) => b - a)[0];

            if (matchedLength !== undefined && matchedLength > activeLength) {
                active = item;
                activeLength = matchedLength;
            }
        }
    }

    return active;
}
