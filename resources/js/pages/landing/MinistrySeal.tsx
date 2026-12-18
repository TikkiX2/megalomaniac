import { useId } from 'react';
import type { CSSProperties } from 'react';
import { useTranslation } from '@/lib/i18n';

type MinistrySealProps = {
    size?: number;
    className?: string;
};

export default function MinistrySeal({
    size = 54,
    className = '',
}: MinistrySealProps) {
    const { t } = useTranslation();
    const arcId = `seal-arc-${useId().replace(/:/g, '')}`;

    return (
        <svg
            className={`seal ${className}`.trim()}
            style={{ '--seal-size': `${size}px` } as CSSProperties}
            viewBox="0 0 200 200"
            role="img"
            aria-label={t('seal.label')}
        >
            <circle
                cx="100"
                cy="100"
                r="96"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
            />
            <circle
                cx="100"
                cy="100"
                r="84"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
            />
            <path id={arcId} d="M 34,100 A 66,66 0 0 1 166,100" fill="none" />
            <text className="seal__arc" fill="currentColor">
                <textPath
                    href={`#${arcId}`}
                    startOffset="50%"
                    textAnchor="middle"
                >
                    {t('seal.top')}
                </textPath>
            </text>
            <text
                className="seal__bottom"
                x="100"
                y="174"
                textAnchor="middle"
                fill="currentColor"
            >
                {t('seal.bottom')}
            </text>
            <path
                d="M70 140 V66 H82 L100 96 L118 66 H130 V140 H118 V94 L100 124 L82 94 V140 Z"
                fill="currentColor"
            />
            <rect x="70" y="148" width="60" height="3" fill="currentColor" />
            <g fill="currentColor">
                <rect x="74" y="158" width="2" height="12" />
                <rect x="78" y="158" width="5" height="12" />
                <rect x="85" y="158" width="2" height="12" />
                <rect x="89" y="158" width="4" height="12" />
                <rect x="95" y="158" width="2" height="12" />
                <rect x="99" y="158" width="6" height="12" />
                <rect x="107" y="158" width="2" height="12" />
                <rect x="111" y="158" width="4" height="12" />
                <rect x="117" y="158" width="2" height="12" />
                <rect x="121" y="158" width="5" height="12" />
            </g>
        </svg>
    );
}
