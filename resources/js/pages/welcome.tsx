import { Head, Link } from '@inertiajs/react';
import { useTranslation } from '@/lib/i18n';
import { login, register } from '@/routes';
import FigureOne from './landing/FigureOne';
import LocaleSwitcher from './landing/LocaleSwitcher';
import MinistrySeal from './landing/MinistrySeal';
import Ticker from './landing/Ticker';
import '../../css/landing.css';

export default function Welcome({
    canRegister = true,
}: {
    canRegister?: boolean;
}) {
    const { t } = useTranslation();
    const registerHref = canRegister ? register.url() : login.url();

    return (
        <div className="landing">
            <Head title={t('meta.title')}>
                <meta name="description" content={t('meta.description')} />
                <link rel="preconnect" href="https://fonts.googleapis.com" />
                <link
                    rel="preconnect"
                    href="https://fonts.gstatic.com"
                    crossOrigin="anonymous"
                />
                <link
                    href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600&family=Jost:wght@600;700;800&family=Libre+Franklin:wght@400;600&display=swap"
                    rel="stylesheet"
                />
            </Head>

            <div className="archive-strip">
                <div className="wrap archive-strip__inner">
                    <span>{t('strip.left')}</span>
                    <span className="barcode barcode--strip" aria-hidden="true" />
                    <span>{t('strip.right')}</span>
                </div>
            </div>

            <header className="header" id="top">
                <div className="wrap header__inner">
                    <Link className="brand" href="#top" aria-label="Megalomaniac Pro">
                        <MinistrySeal />
                        <span className="brand__word">
                            MEGALOMANIAC <b>PRO</b>
                        </span>
                    </Link>

                    <nav className="nav" aria-label="Principal">
                        <a href="#directivas">{t('nav.directives')}</a>
                        <a href="#procedimiento">{t('nav.procedure')}</a>
                        <a href="#registro">{t('nav.form')}</a>
                    </nav>

                    <div className="header__actions">
                        <LocaleSwitcher />
                        <Link
                            className="btn btn--ghost btn--sm header__login"
                            href={login.url()}
                        >
                            {t('nav.login')}
                        </Link>
                        <Link className="btn btn--red btn--sm" href={registerHref}>
                            {canRegister ? t('nav.enlist') : t('nav.login')}
                        </Link>
                    </div>
                </div>
            </header>

            <main id="main">
                <section className="hero">
                    <div className="wrap hero__grid">
                        <div className="hero__copy">
                            <div className="bulletin-head">
                                <span className="bulletin-head__no">
                                    {t('hero.bulletin')}
                                </span>
                                <span className="bulletin-head__stamp">
                                    {t('hero.distribution')}
                                </span>
                            </div>
                            <p className="subject">{t('hero.subject')}</p>
                            <h1 className="hero__title">
                                {t('hero.titleLead')} <em>{t('hero.titleEm')}</em>
                                {t('hero.titleTail')}
                            </h1>
                            <p className="hero__lede">{t('hero.lede')}</p>

                            {canRegister ? (
                                <form
                                    className="form-77"
                                    method="get"
                                    action={register.url()}
                                >
                                    <div className="form-77__head">
                                        <span>{t('hero.form.title')}</span>
                                        <span className="form-77__serial">
                                            07-11-2026
                                        </span>
                                    </div>
                                    <div className="form-77__row">
                                        <label>
                                            <span>{t('hero.form.name')}</span>
                                            <input
                                                type="text"
                                                name="name"
                                                autoComplete="name"
                                                placeholder={t(
                                                    'hero.form.namePlaceholder',
                                                )}
                                            />
                                        </label>
                                        <label>
                                            <span>{t('hero.form.email')}</span>
                                            <input
                                                type="email"
                                                name="email"
                                                autoComplete="email"
                                                placeholder={t(
                                                    'hero.form.emailPlaceholder',
                                                )}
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
                                    <p className="form-77__note">
                                        {t('hero.form.note')}
                                    </p>
                                </form>
                            ) : (
                                <div className="form-77">
                                    <div className="form-77__head">
                                        <span>{t('hero.form.title')}</span>
                                    </div>
                                    <Link
                                        className="btn btn--red"
                                        href={login.url()}
                                    >
                                        {t('nav.login')}
                                    </Link>
                                    <p className="form-77__note">
                                        {t('hero.form.note')}
                                    </p>
                                </div>
                            )}

                            <p className="hero__meta">{t('hero.meta')}</p>
                        </div>
                        <FigureOne />
                    </div>
                </section>

                <Ticker />
            </main>

            <footer className="footer">
                <div className="wrap footer__inner">
                    <div className="footer__brand">
                        <MinistrySeal size={48} className="seal--footer" />
                        <div>
                            <span className="footer__word">
                                MEGALOMANIAC <b>PRO</b>
                            </span>
                            <p>{t('footer.tagline')}</p>
                        </div>
                    </div>
                    <nav className="footer__nav" aria-label="Legal">
                        <a href="#">{t('footer.privacy')}</a>
                        <a href="#">{t('footer.terms')}</a>
                        <Link href={login.url()}>{t('footer.login')}</Link>
                        <Link href={registerHref}>{t('footer.register')}</Link>
                    </nav>
                    <p className="footer__legal">{t('footer.legal')}</p>
                    <p className="footer__mock">{t('footer.mock')}</p>
                </div>
            </footer>

            <div className="sticky-cta">
                <Link className="btn btn--red" href="#registro">
                    {t('sticky.cta')}
                </Link>
                <Link className="btn btn--ghost" href={login.url()}>
                    {t('sticky.login')}
                </Link>
            </div>
        </div>
    );
}
