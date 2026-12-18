import { useTranslation } from '@/lib/i18n';

export default function FigureOne() {
    const { t } = useTranslation();

    return (
        <figure className="figure">
            <div className="figure__head">
                <span>{t('hero.figure.title')}</span>
                <span>{t('hero.figure.sub')}</span>
            </div>
            <div className="figure__art">
                <span className="figure__stamp">{t('hero.figure.stamp')}</span>
                <svg
                    className="figure__svg"
                    viewBox="0 0 720 820"
                    role="img"
                    aria-labelledby="figTitle figDesc"
                >
                    <title id="figTitle">{t('fig.ariaTitle')}</title>
                    <desc id="figDesc">{t('fig.ariaDesc')}</desc>
                    <rect width="720" height="820" fill="#0B0806" />
                    <g stroke="#F2E4C8" strokeWidth="1" opacity=".08">
                        <path d="M0 100 H720 M0 200 H720 M0 300 H720 M0 400 H720 M0 500 H720 M0 600 H720 M0 700 H720" />
                        <path d="M100 0 V820 M200 0 V820 M300 0 V820 M400 0 V820 M500 0 V820 M600 0 V820" />
                    </g>

                    <g
                        fill="none"
                        stroke="#F2E4C8"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    >
                        {/* SUBJECT A */}
                        <path
                            d="M182 294 C182 204 214 168 250 168 C286 168 318 204 318 294 L318 362 L296 362 L296 294 C296 240 276 218 250 218 C224 218 204 240 204 294 L204 362 L182 362 Z"
                            fill="#B57A2A"
                            stroke="none"
                        />
                        <ellipse
                            cx="250"
                            cy="290"
                            rx="68"
                            ry="80"
                            fill="#F2E4C8"
                            stroke="none"
                        />
                        <path
                            d="M232 360 L232 410 C202 426 178 458 168 510 C160 558 158 590 156 620 L344 620 C342 590 340 558 332 510 C322 458 298 426 268 410 L268 360 Z"
                            fill="#F2E4C8"
                            stroke="none"
                        />
                        <path
                            d="M200 510 L250 546 L300 510"
                            stroke="#0B0806"
                            strokeWidth="3"
                        />
                        <path
                            d="M156 620 L344 620"
                            stroke="#0B0806"
                            strokeWidth="3"
                        />

                        {/* SUBJECT A: arm */}
                        <path
                            d="M300 548 C362 526 420 466 456 402 L486 422 C448 494 382 562 320 584 Z"
                            fill="#F2E4C8"
                            stroke="none"
                        />
                        <path
                            d="M420 448 L442 470 M436 432 L458 454"
                            stroke="#0B0806"
                            strokeWidth="3"
                        />
                        {/* hand */}
                        <path
                            d="M454 400 C444 380 452 356 470 346 C488 336 508 346 514 364 C520 382 510 402 492 410 Z"
                            fill="#F2E4C8"
                            stroke="#0B0806"
                            strokeWidth="3"
                        />
                        <path
                            d="M484 350 L496 326 M496 356 L512 334 M506 368 L524 350 M512 382 L530 370"
                            stroke="#0B0806"
                            strokeWidth="3"
                        />

                        {/* SUBJECT B */}
                        <g transform="rotate(-12 520 290)">
                            <path
                                d="M452 294 C452 204 484 168 520 168 C556 168 588 204 588 294 L588 362 L566 362 L566 294 C566 240 546 218 520 218 C494 218 474 240 474 294 L474 362 L452 362 Z"
                                fill="#B57A2A"
                                stroke="none"
                            />
                            <ellipse
                                cx="520"
                                cy="290"
                                rx="68"
                                ry="80"
                                fill="#F2E4C8"
                                stroke="none"
                            />
                            <path
                                d="M502 360 L502 410 C472 426 448 458 438 510 C430 558 428 590 426 620 L614 620 C612 590 610 558 602 510 C592 458 568 426 538 410 L538 360 Z"
                                fill="#F2E4C8"
                                stroke="none"
                            />
                            <path
                                d="M470 510 L520 546 L570 510"
                                stroke="#0B0806"
                                strokeWidth="3"
                            />
                            <path
                                d="M426 620 L614 620"
                                stroke="#0B0806"
                                strokeWidth="3"
                            />
                            <path
                                d="M520 546 L514 606 L520 618 L526 606 Z"
                                fill="#0B0806"
                                stroke="none"
                            />
                        </g>

                        {/* IMPACT */}
                        <circle
                            cx="474"
                            cy="340"
                            r="56"
                            fill="none"
                            stroke="#C62828"
                            strokeWidth="3"
                        />
                        <circle
                            cx="474"
                            cy="340"
                            r="42"
                            fill="#C62828"
                            opacity=".92"
                        />
                        <path
                            d="M444 340 L504 340 M474 310 L474 370"
                            stroke="#F2E4C8"
                            strokeWidth="2"
                        />
                        <g
                            transform="translate(486 350) rotate(-12)"
                            fill="#F2E4C8"
                            stroke="none"
                        >
                            <ellipse cx="0" cy="8" rx="14" ry="19" />
                            <rect
                                x="-14"
                                y="-18"
                                width="6"
                                height="17"
                                rx="3"
                            />
                            <rect x="-5" y="-23" width="6" height="21" rx="3" />
                            <rect x="4" y="-21" width="6" height="19" rx="3" />
                            <rect x="13" y="-15" width="6" height="14" rx="3" />
                            <rect
                                x="-21"
                                y="-2"
                                width="6"
                                height="14"
                                rx="3"
                                transform="rotate(-35 -18 5)"
                            />
                        </g>

                        {/* REDACTION BARS */}
                        <rect
                            x="196"
                            y="272"
                            width="108"
                            height="24"
                            fill="#0B0806"
                            stroke="#F2E4C8"
                            strokeWidth="2"
                            transform="rotate(-3 250 284)"
                        />
                        <rect
                            x="464"
                            y="262"
                            width="112"
                            height="24"
                            fill="#0B0806"
                            stroke="#F2E4C8"
                            strokeWidth="2"
                            transform="rotate(-12 520 274)"
                        />

                        {/* MEASUREMENTS */}
                        <path
                            d="M390 190 L390 520"
                            strokeDasharray="6 6"
                            strokeWidth="1.2"
                        />
                        <path
                            d="M380 190 L400 190 M380 520 L400 520"
                            strokeWidth="2"
                        />
                        <path
                            d="M390 230 L410 250 M390 230 L410 210"
                            strokeWidth="1.2"
                        />

                        {/* LEADERS */}
                        <path d="M250 208 L120 145 L70 145" strokeWidth="1.2" />
                        <path
                            d="M570 200 L640 135 L690 135"
                            strokeWidth="1.2"
                        />
                        <path
                            d="M504 310 L580 250 L600 250"
                            strokeWidth="1.2"
                        />
                        <path d="M468 390 L600 420" strokeWidth="1.2" />

                        {/* CHECKLIST */}
                        <rect
                            x="60"
                            y="650"
                            width="250"
                            height="130"
                            strokeWidth="2"
                        />
                        <rect
                            x="76"
                            y="692"
                            width="11"
                            height="11"
                            strokeWidth="1.5"
                        />
                        <path
                            d="M78 697 L82 701 L88 692"
                            stroke="#C62828"
                            strokeWidth="2"
                        />
                        <rect
                            x="76"
                            y="716"
                            width="11"
                            height="11"
                            strokeWidth="1.5"
                        />
                        <path
                            d="M78 721 L82 725 L88 716"
                            stroke="#C62828"
                            strokeWidth="2"
                        />
                        <rect
                            x="76"
                            y="740"
                            width="11"
                            height="11"
                            strokeWidth="1.5"
                        />
                        <path
                            d="M78 745 L82 749 L88 740"
                            stroke="#C62828"
                            strokeWidth="2"
                        />

                        {/* BARCODE */}
                        <g fill="#F2E4C8" stroke="none">
                            <rect x="540" y="700" width="3" height="60" />
                            <rect x="547" y="700" width="7" height="60" />
                            <rect x="558" y="700" width="2" height="60" />
                            <rect x="564" y="700" width="5" height="60" />
                            <rect x="573" y="700" width="3" height="60" />
                            <rect x="580" y="700" width="8" height="60" />
                            <rect x="592" y="700" width="2" height="60" />
                            <rect x="598" y="700" width="4" height="60" />
                            <rect x="606" y="700" width="6" height="60" />
                            <rect x="616" y="700" width="2" height="60" />
                            <rect x="622" y="700" width="5" height="60" />
                        </g>
                    </g>

                    <g
                        className="fig-labels"
                        fontFamily="IBM Plex Mono, monospace"
                        fontWeight="600"
                        fill="#F2E4C8"
                    >
                        <text x="50" y="136" fontSize="14" data-i18n="fig.a">
                            {t('fig.a')}
                        </text>
                        <text x="600" y="126" fontSize="14" data-i18n="fig.b">
                            {t('fig.b')}
                        </text>
                        <text
                            x="600"
                            y="238"
                            fontSize="10"
                            data-i18n="fig.impact"
                        >
                            {t('fig.impact')}
                        </text>
                        <g data-i18n="fig.force">
                            <rect
                                x="590"
                                y="410"
                                width="100"
                                height="14"
                                fill="#0B0806"
                            />
                            <text
                                x="600"
                                y="420"
                                fontSize="10"
                                data-i18n="fig.force"
                            >
                                {t('fig.force')}
                            </text>
                        </g>
                        <text x="404" y="222" fontSize="13">
                            47°
                        </text>
                        <text
                            x="70"
                            y="642"
                            fontSize="12"
                            data-i18n="fig.inset"
                        >
                            {t('fig.inset')}
                        </text>
                        <text
                            x="96"
                            y="702"
                            fontSize="11"
                            data-i18n="fig.check1"
                        >
                            {t('fig.check1')}
                        </text>
                        <text
                            x="96"
                            y="726"
                            fontSize="11"
                            data-i18n="fig.check2"
                        >
                            {t('fig.check2')}
                        </text>
                        <text
                            x="96"
                            y="750"
                            fontSize="11"
                            data-i18n="fig.check3"
                        >
                            {t('fig.check3')}
                        </text>
                        <text
                            x="430"
                            y="792"
                            fontSize="10"
                            data-i18n="fig.archive"
                        >
                            {t('fig.archive')}
                        </text>
                        <text
                            x="60"
                            y="30"
                            fontSize="10"
                            opacity=".6"
                            data-i18n="fig.site"
                        >
                            {t('fig.site')}
                        </text>
                    </g>
                </svg>
            </div>
            <figcaption className="figure__foot">
                <span>{t('hero.figure.note')}</span>
                <span className="barcode barcode--sm" aria-hidden="true" />
            </figcaption>
        </figure>
    );
}
