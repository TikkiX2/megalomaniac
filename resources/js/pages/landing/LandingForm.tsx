import { Link } from '@inertiajs/react';
import { useTranslation } from '@/lib/i18n';
import { login, register } from '@/routes';

type LandingFormProps = {
    variant: 'hero' | 'coupon';
    canRegister: boolean;
};

export default function LandingForm({
    variant,
    canRegister,
}: LandingFormProps) {
    const { t } = useTranslation();
    const isCoupon = variant === 'coupon';

    if (!canRegister) {
        return (
            <Link className="btn btn--red" href={login.url()}>
                {t('nav.login')}
            </Link>
        );
    }

    if (isCoupon) {
        return (
            <form
                className="coupon__form"
                method="get"
                action={register.url()}
            >
                <label>
                    <span>{t('coupon.field1')}</span>
                    <input type="text" name="name" autoComplete="name" />
                </label>
                <label>
                    <span>{t('coupon.field2')}</span>
                    <input
                        type="email"
                        name="email"
                        autoComplete="email"
                        required
                    />
                </label>
                <label>
                    <span>{t('coupon.field3')}</span>
                    <input
                        type="text"
                        name="level"
                        value={t('coupon.field3v')}
                        readOnly
                    />
                </label>
                <label className="check">
                    <input type="checkbox" required />
                    <span>{t('coupon.check')}</span>
                </label>
                <button className="btn btn--red" type="submit">
                    {t('coupon.button')}
                </button>
                <p className="coupon__note">{t('coupon.note')}</p>
            </form>
        );
    }

    return (
        <form className="form-77" method="get" action={register.url()}>
            <div className="form-77__head">
                <span>{t('hero.form.title')}</span>
                <span className="form-77__serial">07-11-2026</span>
            </div>
            <div className="form-77__row">
                <label>
                    <span>{t('hero.form.name')}</span>
                    <input
                        type="text"
                        name="name"
                        autoComplete="name"
                        placeholder={t('hero.form.namePlaceholder')}
                    />
                </label>
                <label>
                    <span>{t('hero.form.email')}</span>
                    <input
                        type="email"
                        name="email"
                        autoComplete="email"
                        placeholder={t('hero.form.emailPlaceholder')}
                        required
                    />
                </label>
            </div>
            <label className="check">
                <input type="checkbox" required />
                <span>{t('hero.form.accept')}</span>
            </label>
            <button className="btn btn--red" type="submit">
                {t('hero.form.button')}
            </button>
            <p className="form-77__note">{t('hero.form.note')}</p>
        </form>
    );
}
