import { useTranslation } from '@/lib/i18n';
import type { TranslationKey } from '@/lib/i18n';

type Directive = {
    num: string;
    dept: TranslationKey;
    title: TranslationKey;
    body: TranslationKey;
    protocol: TranslationKey;
    metric: string;
    metricLabel: TranslationKey;
    stamp: TranslationKey;
};

const directives: Directive[] = [
    {
        num: '01',
        dept: 'd1.dept',
        title: 'd1.title',
        body: 'd1.body',
        protocol: 'd1.protocol',
        metric: '102.5',
        metricLabel: 'd1.metricLabel',
        stamp: 'd1.stamp',
    },
    {
        num: '02',
        dept: 'd2.dept',
        title: 'd2.title',
        body: 'd2.body',
        protocol: 'd2.protocol',
        metric: '2.840',
        metricLabel: 'd2.metricLabel',
        stamp: 'd2.stamp',
    },
    {
        num: '03',
        dept: 'd3.dept',
        title: 'd3.title',
        body: 'd3.body',
        protocol: 'd3.protocol',
        metric: '+$1.24M',
        metricLabel: 'd3.metricLabel',
        stamp: 'd3.stamp',
    },
    {
        num: '04',
        dept: 'd4.dept',
        title: 'd4.title',
        body: 'd4.body',
        protocol: 'd4.protocol',
        metric: '3',
        metricLabel: 'd4.metricLabel',
        stamp: 'd4.stamp',
    },
    {
        num: '05',
        dept: 'd5.dept',
        title: 'd5.title',
        body: 'd5.body',
        protocol: 'd5.protocol',
        metric: '6',
        metricLabel: 'd5.metricLabel',
        stamp: 'd5.stamp',
    },
    {
        num: '06',
        dept: 'd6.dept',
        title: 'd6.title',
        body: 'd6.body',
        protocol: 'd6.protocol',
        metric: '24/7',
        metricLabel: 'd6.metricLabel',
        stamp: 'd6.stamp',
    },
    {
        num: '07',
        dept: 'd7.dept',
        title: 'd7.title',
        body: 'd7.body',
        protocol: 'd7.protocol',
        metric: '142',
        metricLabel: 'd7.metricLabel',
        stamp: 'd7.stamp',
    },
];

export default function Directives() {
    const { t } = useTranslation();

    return (
        <section className="directives" id="directivas">
            <div className="wrap">
                <header className="section-head">
                    <p className="kicker">{t('directives.kicker')}</p>
                    <h2>{t('directives.title')}</h2>
                    <p className="section-lede">{t('directives.lede')}</p>
                </header>

                <div className="pamphlet">
                    <div className="pamphlet__main">
                        {directives.map((directive) => (
                            <article className="directive" key={directive.num}>
                                <div className="directive__top">
                                    <span className="directive__num">
                                        {directive.num}
                                    </span>
                                    <span className="directive__dept">
                                        {t(directive.dept)}
                                    </span>
                                </div>
                                <div className="directive__body">
                                    <h3>{t(directive.title)}</h3>
                                    <p>{t(directive.body)}</p>
                                    <p className="directive__protocol">
                                        {t(directive.protocol)}
                                    </p>
                                </div>
                                <div className="directive__metric">
                                    <strong>{directive.metric}</strong>
                                    <span>{t(directive.metricLabel)}</span>
                                </div>
                                <span className="directive__stamp">
                                    {t(directive.stamp)}
                                </span>
                            </article>
                        ))}
                    </div>

                    <aside className="pamphlet__notes">
                        <div className="note">
                            <span className="note__label">
                                {t('directives.noteLabel')}
                            </span>
                            <p>{t('directives.note')}</p>
                        </div>
                        <div className="note note--warning">
                            <span className="note__label">
                                {t('directives.warningLabel')}
                            </span>
                            <p>{t('directives.warning')}</p>
                        </div>
                        <div className="note note--quote">
                            <span className="note__label">
                                {t('directives.quoteLabel')}
                            </span>
                            <p>{t('directives.quote')}</p>
                        </div>
                        <div className="note note--signature">
                            <span>{t('directives.signature')}</span>
                            <span className="note__stamp">07-B</span>
                        </div>
                    </aside>
                </div>
            </div>
        </section>
    );
}
