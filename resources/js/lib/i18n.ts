import { usePage } from '@inertiajs/react';
import { useCallback } from 'react';
import enToday from '@/lang/en/today.json';
import enFitness from '@/lang/en/fitness.json';
import enPersonal from '@/lang/en/personal.json';
import enJournal from '@/lang/en/journal.json';
import enFinance from '@/lang/en/finance.json';
import enFreelance from '@/lang/en/freelance.json';
import enHealth from '@/lang/en/health.json';
import enPeople from '@/lang/en/people.json';
import enMedia from '@/lang/en/media.json';
import enAi from '@/lang/en/ai.json';
import enInspiration from '@/lang/en/inspiration.json';
import enAgents from '@/lang/en/agents.json';
import enFeed from '@/lang/en/feed.json';
import enStorage from '@/lang/en/storage.json';
import enIntegrations from '@/lang/en/integrations.json';
import enAuth from '@/lang/en/auth.json';
import enCommon from '@/lang/en/common.json';
import enLanding from '@/lang/en/landing.json';
import enSettings from '@/lang/en/settings.json';
import enShell from '@/lang/en/shell.json';
import esToday from '@/lang/es/today.json';
import esFitness from '@/lang/es/fitness.json';
import esPersonal from '@/lang/es/personal.json';
import esJournal from '@/lang/es/journal.json';
import esFinance from '@/lang/es/finance.json';
import esFreelance from '@/lang/es/freelance.json';
import esHealth from '@/lang/es/health.json';
import esPeople from '@/lang/es/people.json';
import esMedia from '@/lang/es/media.json';
import esAi from '@/lang/es/ai.json';
import esInspiration from '@/lang/es/inspiration.json';
import esAgents from '@/lang/es/agents.json';
import esFeed from '@/lang/es/feed.json';
import esStorage from '@/lang/es/storage.json';
import esIntegrations from '@/lang/es/integrations.json';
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
    ...esToday,
    ...esFitness,
    ...esPersonal,
    ...esJournal,
    ...esFinance,
    ...esFreelance,
    ...esHealth,
    ...esPeople,
    ...esMedia,
    ...esAi,
    ...esInspiration,
    ...esAgents,
    ...esFeed,
    ...esStorage,
    ...esIntegrations,
};

const en = {
    ...enLanding,
    ...enCommon,
    ...enAuth,
    ...enShell,
    ...enSettings,
    ...enToday,
    ...enFitness,
    ...enPersonal,
    ...enJournal,
    ...enFinance,
    ...enFreelance,
    ...enHealth,
    ...enPeople,
    ...enMedia,
    ...enAi,
    ...enInspiration,
    ...enAgents,
    ...enFeed,
    ...enStorage,
    ...enIntegrations,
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
