import type { ReactNode } from 'react';

export type ThemeId =
    'ember' | 'ps3' | 'wii' | 'metro' | 'editorial' | 'w98' | 'rack';

export type ThemeDefinition = {
    id: ThemeId;
    label: string;
    description: string;
    accent: string;
    scheme: 'dark' | 'light';
    preview: { background: string; card: string; accent: string };
    previewStyle?: 'editorial' | 'w98' | 'rack';
};

export type ShellProps = { children: ReactNode };
