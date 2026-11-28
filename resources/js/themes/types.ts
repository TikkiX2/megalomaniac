import type { ReactNode } from 'react';

export type ThemeId = 'ember' | 'ps3' | 'wii' | 'metro';

export type ThemeDefinition = {
    id: ThemeId;
    label: string;
    description: string;
    accent: string;
    preview: { background: string; card: string; accent: string };
};

export type ShellProps = { children: ReactNode };
