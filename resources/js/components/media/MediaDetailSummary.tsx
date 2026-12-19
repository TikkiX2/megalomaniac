import { ExternalLink, Heart } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import type { MediaEntryDetail } from '@/types/media';
import { CoverImage } from './MediaPoster';
import { formatDateLabel } from './shared';
import StatusBadge from './StatusBadge';

interface MediaDetailSummaryProps {
    detail: MediaEntryDetail;
}

/**
 * Top block of the detail sheet: cover, status/favorite, genres, the source
 * link and the derived dates. Purely presentational, so the sheet keeps the
 * data flow in one place.
 */
export default function MediaDetailSummary({
    detail,
}: MediaDetailSummaryProps) {
    const { t, locale } = useTranslation();

    return (
        <div className="flex items-start gap-4">
            <div className="group relative h-36 w-24 shrink-0 overflow-hidden rounded-xl border border-border bg-card shadow-lg shadow-black/30">
                <CoverImage entry={detail} />
            </div>

            <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge
                        status={detail.status}
                        label={detail.status_label}
                    />
                    {detail.favorite && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-muted-foreground">
                            <Heart
                                aria-hidden
                                className="h-3 w-3 fill-primary text-primary"
                            />
                            {t('media.favorite.badge')}
                        </span>
                    )}
                </div>

                {detail.genres !== null && detail.genres.length > 0 && (
                    <p className="text-xs text-muted-foreground">
                        {detail.genres.join(' · ')}
                    </p>
                )}

                {detail.external_url !== null && (
                    <a
                        href={detail.external_url}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={t('media.detail.openExternal', {
                            source: detail.external_source_label,
                        })}
                        className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary px-2 py-0.5 text-[10px] font-black tracking-widest text-muted-foreground uppercase transition-colors outline-none hover:border-primary/50 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
                    >
                        {detail.external_source_label}
                        <ExternalLink aria-hidden className="h-3 w-3" />
                    </a>
                )}

                {detail.started_at !== null && (
                    <p className="text-[11px] text-muted-foreground">
                        {t('media.detail.started', {
                            date: formatDateLabel(detail.started_at, locale),
                        })}
                        {detail.finished_at === null
                            ? ''
                            : ` · ${t('media.detail.finished', {
                                  date: formatDateLabel(
                                      detail.finished_at,
                                      locale,
                                  ),
                              })}`}
                    </p>
                )}
            </div>
        </div>
    );
}
