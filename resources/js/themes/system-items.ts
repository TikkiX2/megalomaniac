import { LogOut, Palette, Settings, UserRound } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export type SystemItem = {
    title: string;
    href?: string;
    icon: LucideIcon;
    logout?: boolean;
};

export const systemArea = {
    key: 'system',
    title: 'Sistema',
    icon: Settings,
};

export const systemItems: SystemItem[] = [
    {
        title: 'Apariencia',
        href: '/settings/appearance',
        icon: Palette,
    },
    {
        title: 'Perfil',
        href: '/settings/profile',
        icon: UserRound,
    },
    {
        title: 'Cerrar sesión',
        icon: LogOut,
        logout: true,
    },
];
