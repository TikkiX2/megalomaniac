import { router } from '@inertiajs/react';
import { useTranslation } from '@/lib/i18n';
import { cn } from '@/lib/utils';

export function useLocaleSwitcher() {
    const { locale } = useTranslation();

    const change = (next: 'es' | 'en') => {
        if (next === locale) {
            return;
        }

        const url = new URL(window.location.href);
        url.searchParams.set('lang', next);

        router.get(
            url.pathname + url.search,
            {},
            {
                preserveScroll: true,
                preserveState: false,
                onSuccess: () => {
                    document.documentElement.lang = next;
                },
            },
        );
    };

    return { change };
}

type Props = {
    className?: string;
};

export default function LocaleSwitcher({ className }: Props) {
    const { t, locale } = useTranslation();
    const { change } = useLocaleSwitcher();

    const buttonClass = (active: boolean) =>
        cn(
            'rounded px-1.5 py-0.5 text-xs font-semibold transition-colors',
            active
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground',
        );

    return (
        <div
            className={cn('inline-flex items-center gap-1', className)}
            role="group"
            aria-label={t('common.locale.label')}
        >
            <button
                type="button"
                aria-pressed={locale === 'es'}
                aria-label={t('common.locale.spanish')}
                onClick={() => change('es')}
                className={buttonClass(locale === 'es')}
            >
                ES
            </button>
            <span aria-hidden="true" className="text-xs text-muted-foreground">
                /
            </span>
            <button
                type="button"
                aria-pressed={locale === 'en'}
                aria-label={t('common.locale.english')}
                onClick={() => change('en')}
                className={buttonClass(locale === 'en')}
            >
                EN
            </button>
        </div>
    );
}
