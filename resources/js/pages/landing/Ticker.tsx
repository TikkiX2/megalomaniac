import { Fragment, useEffect, useRef, useState } from 'react';
import { useTranslation } from '@/lib/i18n';
import type { TranslationKey } from '@/lib/i18n';

const tickerKeys: TranslationKey[] = [
    'ticker.1',
    'ticker.2',
    'ticker.3',
    'ticker.4',
    'ticker.5',
    'ticker.6',
];

export default function Ticker() {
    const { t } = useTranslation();
    const tickerRef = useRef<HTMLDivElement>(null);
    const [paused, setPaused] = useState(false);

    useEffect(() => {
        const element = tickerRef.current;

        if (!element || !('IntersectionObserver' in window)) {
            return;
        }

        const observer = new IntersectionObserver(
            ([entry]) => setPaused(!entry.isIntersecting),
            { threshold: 0 },
        );

        observer.observe(element);

        return () => observer.disconnect();
    }, []);

    const group = (hidden: boolean) => (
        <div
            className="ticker__group"
            aria-hidden={hidden ? 'true' : undefined}
        >
            {tickerKeys.map((key) => (
                <Fragment key={key}>
                    <span>{t(key)}</span>
                    <i>◆</i>
                </Fragment>
            ))}
        </div>
    );

    return (
        <div
            ref={tickerRef}
            className={`ticker${paused ? ' is-paused' : ''}`}
            aria-hidden="true"
        >
            <div className="ticker__label">
                <span className="live-dot" />
                <span>{t('ticker.label')}</span>
            </div>
            <div className="ticker__viewport">
                <div className="ticker__track">
                    {group(false)}
                    {group(true)}
                </div>
            </div>
        </div>
    );
}
