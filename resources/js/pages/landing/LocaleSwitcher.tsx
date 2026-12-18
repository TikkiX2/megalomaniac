import { router } from '@inertiajs/react';
import { useTranslation } from '@/lib/i18n';

export default function LocaleSwitcher() {
    const { locale } = useTranslation();

    const change = (next: 'es' | 'en') => {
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

    return (
        <div className="lang" role="group" aria-label="Idioma / Language">
            <button
                type="button"
                className={locale === 'es' ? 'is-active' : ''}
                aria-pressed={locale === 'es'}
                onClick={() => change('es')}
            >
                ES
            </button>
            <span>/</span>
            <button
                type="button"
                className={locale === 'en' ? 'is-active' : ''}
                aria-pressed={locale === 'en'}
                onClick={() => change('en')}
            >
                EN
            </button>
        </div>
    );
}
