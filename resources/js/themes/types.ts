import type { ReactNode } from 'react';
import type { TranslationKey } from '@/lib/i18n';

export type ThemeId =
    'ember' | 'ps3' | 'wii' | 'metro' | 'editorial' | 'w98' | 'rack';

export type ThemeDefinition = {
    id: ThemeId;
    labelKey: TranslationKey;
    descriptionKey: TranslationKey;
    accent: string;
    scheme: 'dark' | 'light';
    preview: { background: string; card: string; accent: string };
    previewStyle?: 'editorial' | 'w98' | 'rack';
};

export type ShellProps = { children: ReactNode };
