import { Head, Link } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { useTranslation } from '@/lib/i18n';
import { login, register } from '@/routes';
import Coupon from './landing/Coupon';
import Directives from './landing/Directives';
import FigureOne from './landing/FigureOne';
import LandingForm from './landing/LandingForm';
import LiveFeed from './landing/LiveFeed';
import LocaleSwitcher from './landing/LocaleSwitcher';
import MinistrySeal from './landing/MinistrySeal';
import Procedure from './landing/Procedure';
import Ticker from './landing/Ticker';
import '../../css/landing.css';

export default function Welcome({
    canRegister = true,
}: {
    canRegister?: boolean;
}) {
    const { t } = useTranslation();
    const registerHref = canRegister ? register.url() : login.url();
    const [scrolled, setScrolled] = useState(false);

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 8);
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });

        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    return (
        <div className="landing">
            <Head title={t('meta.title')}>
                <meta name="description" content={t('meta.description')} />
                <meta name="theme-color" content="#E6D2AE" />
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

            <a className="skip" href="#main">
                {t('a11y.skip')}
            </a>

            <div className="archive-strip">
                <div className="wrap archive-strip__inner">
                    <span>{t('strip.left')}</span>
                    <span
                        className="barcode barcode--strip"
                        aria-hidden="true"
                    />
                    <span>{t('strip.right')}</span>
                </div>
            </div>

            <header
                className={`header${scrolled ? 'is-scrolled' : ''}`}
                id="top"
            >
                <div className="wrap header__inner">
                    <a
                        className="brand"
                        href="#top"
                        aria-label="Megalomaniac Pro"
                    >
                        <MinistrySeal />
                        <span className="brand__word">
                            MEGALOMANIAC <b>PRO</b>
                        </span>
                    </a>

                    <nav className="nav" aria-label={t('nav.label')}>
                        <a href="#directivas">{t('nav.directives')}</a>
                        <a href="#procedimiento">{t('nav.procedure')}</a>
                        <a href="#registro">{t('nav.form')}</a>
                    </nav>

                    <div className="header__actions">
                        <LocaleSwitcher />
                        {canRegister && (
                            <Link
                                className="btn btn--ghost btn--sm header__login"
                                href={login.url()}
                            >
                                {t('nav.login')}
                            </Link>
                        )}
                        <Link
                            className="btn btn--red btn--sm"
                            href={registerHref}
                        >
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
                                {t('hero.titleLead')}{' '}
                                <em>{t('hero.titleEm')}</em>
                                {t('hero.titleTail')}
                            </h1>
                            <p className="hero__lede">{t('hero.lede')}</p>

                            <LandingForm
                                variant="hero"
                                canRegister={canRegister}
                            />

                            <p className="hero__meta">{t('hero.meta')}</p>
                        </div>
                        <FigureOne />
                    </div>
                </section>

                <Ticker />
                <Directives />
                <LiveFeed />
                <Procedure />
                <Coupon canRegister={canRegister} />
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
                        <Link href={registerHref}>
                            {canRegister
                                ? t('footer.register')
                                : t('nav.login')}
                        </Link>
                    </nav>
                    <p className="footer__legal">{t('footer.legal')}</p>
                </div>
            </footer>

            <div className="sticky-cta">
                <a className="btn btn--red" href="#registro">
                    {t('sticky.cta')}
                </a>
                <Link className="btn btn--ghost" href={login.url()}>
                    {t('sticky.login')}
                </Link>
            </div>
        </div>
    );
}
