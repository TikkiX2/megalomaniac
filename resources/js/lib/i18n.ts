import { usePage } from '@inertiajs/react';
import en from '@/lang/en/landing.json';
import es from '@/lang/es/landing.json';
import type { SharedData } from '@/types';

const dictionaries = { es, en } as const;

export type TranslationKey = keyof typeof es;

export function useTranslation() {
    const { locale } = usePage<SharedData>().props;
    const active: 'es' | 'en' = locale === 'en' ? 'en' : 'es';
    const dictionary = dictionaries[active] as Record<TranslationKey, string>;

    const t = (key: TranslationKey): string =>
        dictionary[key] ??
        (dictionaries.es as Record<TranslationKey, string>)[key] ??
        key;

    return { t, locale: active };
}
