import type { TranslationKey } from '@/lib/i18n';

export type Translator = (
    key: TranslationKey,
    replacements?: Record<string, string | number>,
) => string;

export function translateLabel(
    labels: Record<string, TranslationKey>,
    value: string,
    t: Translator,
): string {
    const key = labels[value];
    return key ? t(key) : value;
}
