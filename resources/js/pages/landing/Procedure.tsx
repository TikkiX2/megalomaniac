import { useTranslation } from '@/lib/i18n';
import type { TranslationKey } from '@/lib/i18n';

type Step = {
    num: string;
    title: TranslationKey;
    body: TranslationKey;
};

const steps: Step[] = [
    { num: '01', title: 'procedure.s1t', body: 'procedure.s1d' },
    { num: '02', title: 'procedure.s2t', body: 'procedure.s2d' },
    { num: '03', title: 'procedure.s3t', body: 'procedure.s3d' },
];

export default function Procedure() {
    const { t } = useTranslation();

    return (
        <section className="procedure" id="procedimiento">
            <div className="wrap">
                <header className="section-head">
                    <p className="kicker">{t('procedure.kicker')}</p>
                    <h2>{t('procedure.title')}</h2>
                    <p className="section-lede">{t('procedure.lede')}</p>
                </header>

                <div className="steps">
                    {steps.map((step) => (
                        <article className="step" key={step.num}>
                            <span className="step__num">{step.num}</span>
                            <div>
                                <h3>{t(step.title)}</h3>
                                <p>{t(step.body)}</p>
                            </div>
                        </article>
                    ))}
                </div>

                <p className="procedure__note">{t('procedure.note')}</p>
            </div>
        </section>
    );
}
