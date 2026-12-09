import { useTranslation } from '@/lib/i18n';
import LandingForm from './LandingForm';

export default function Coupon({ canRegister }: { canRegister: boolean }) {
    const { t } = useTranslation();

    return (
        <section className="coupon" id="registro">
            <div className="wrap">
                <div className="coupon__paper">
                    <div className="coupon__perf" aria-hidden="true">
                        <span>✂</span>
                    </div>
                    <div className="coupon__head">
                        <p className="kicker">{t('coupon.kicker')}</p>
                        <h2>{t('coupon.title')}</h2>
                        <p>{t('coupon.body')}</p>
                    </div>

                    <LandingForm
                        variant="coupon"
                        canRegister={canRegister}
                    />

                    <div className="coupon__foot">
                        <span>{t('coupon.signature')}</span>
                        <span className="barcode" aria-hidden="true" />
                        <span>{t('coupon.serial')}</span>
                    </div>
                    <span className="coupon__stamp">{t('coupon.stamp')}</span>
                </div>
            </div>
        </section>
    );
}
