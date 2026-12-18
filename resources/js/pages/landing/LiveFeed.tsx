import { useEffect, useRef, useState } from 'react';
import { useTranslation } from '@/lib/i18n';

export default function LiveFeed() {
    const { t } = useTranslation();
    const sectionRef = useRef<HTMLElement>(null);
    const [paused, setPaused] = useState(false);

    useEffect(() => {
        const element = sectionRef.current;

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

    return (
        <section
            ref={sectionRef}
            className={`live${paused ? 'is-paused' : ''}`}
            id="senal"
        >
            <div className="wrap live__grid">
                <div className="live__copy">
                    <p className="kicker kicker--red">{t('live.kicker')}</p>
                    <h2 className="live__title">{t('live.title')}</h2>
                    <p>{t('live.body')}</p>
                    <p className="live__status">{t('live.status')}</p>
                    <a className="btn btn--paper" href="#registro">
                        {t('live.button')}
                    </a>
                </div>

                <div className="terminal">
                    <div className="terminal__bar">
                        <span>{t('live.terminal')}</span>
                        <span>SITE-07</span>
                    </div>
                    <div className="terminal__body">
                        <p className="terminal__line">
                            <b>{t('live.user')}:</b>{' '}
                            <span>{t('live.chat1')}</span>
                        </p>
                        <p className="terminal__line terminal__line--answer">
                            <b>{t('live.sys')}:</b>{' '}
                            <span>{t('live.chat2')}</span>
                        </p>
                        <p className="terminal__line">
                            <b>{t('live.user')}:</b>{' '}
                            <span>{t('live.chat3')}</span>
                        </p>
                        <p className="terminal__line terminal__line--answer">
                            <b>{t('live.sys')}:</b>{' '}
                            <span>{t('live.chat4')}</span>
                        </p>
                        <span className="terminal__cursor" aria-hidden="true" />
                    </div>
                    <div className="terminal__foot">
                        <span>{t('live.foot')}</span>
                        <span
                            className="barcode barcode--cream"
                            aria-hidden="true"
                        />
                    </div>
                </div>
            </div>
        </section>
    );
}
