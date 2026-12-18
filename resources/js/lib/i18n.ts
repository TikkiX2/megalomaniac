import { usePage } from '@inertiajs/react';
import { useCallback } from 'react';
import enAuth from '@/lang/en/auth.json';
import enCommon from '@/lang/en/common.json';
import enLanding from '@/lang/en/landing.json';
import enSettings from '@/lang/en/settings.json';
import enShell from '@/lang/en/shell.json';
import esAuth from '@/lang/es/auth.json';
import esCommon from '@/lang/es/common.json';
import esLanding from '@/lang/es/landing.json';
import esSettings from '@/lang/es/settings.json';
import esShell from '@/lang/es/shell.json';
import type { SharedData } from '@/types';

const es = {
    ...esLanding,
    ...esCommon,
    ...esAuth,
    ...esShell,
    ...esSettings,
};

const en = {
    ...enLanding,
    ...enCommon,
    ...enAuth,
    ...enShell,
    ...enSettings,
};

const dictionaries = { es, en } as const;

export type TranslationKey = keyof typeof es;

export type TranslationReplacements = Record<string, string | number>;

export function useTranslation() {
    const { locale } = usePage<SharedData>().props;
    const active: 'es' | 'en' = locale === 'en' ? 'en' : 'es';
    const dictionary = dictionaries[active] as Record<TranslationKey, string>;

    const t = useCallback(
        (
            key: TranslationKey,
            replacements?: TranslationReplacements,
        ): string => {
            let value =
                dictionary[key] ??
                (dictionaries.es as Record<TranslationKey, string>)[key] ??
                key;

            if (replacements) {
                for (const [name, replacement] of Object.entries(
                    replacements,
                )) {
                    value = value.split(`:${name}`).join(String(replacement));
                }
            }

            return value;
        },
        [dictionary],
    );

    return { t, locale: active };
}
