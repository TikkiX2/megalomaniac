import { LogOut, Palette, Settings, UserRound } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { TranslationKey } from '@/lib/i18n';

export type SystemItem = {
    titleKey: TranslationKey;
    href?: string;
    icon: LucideIcon;
    logout?: boolean;
};

export const systemArea = {
    key: 'system',
    titleKey: 'shell.system.title' as TranslationKey,
    icon: Settings,
};

export const systemItems: SystemItem[] = [
    {
        titleKey: 'shell.system.appearance',
        href: '/settings/appearance',
        icon: Palette,
    },
    {
        titleKey: 'shell.system.profile',
        href: '/settings/profile',
        icon: UserRound,
    },
    {
        titleKey: 'shell.system.logout',
        icon: LogOut,
        logout: true,
    },
];
