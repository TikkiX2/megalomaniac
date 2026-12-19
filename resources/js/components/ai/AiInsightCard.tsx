import { Sparkles, Loader2 } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import { cn } from '@/lib/utils';

interface AiInsightCardProps {
    title: string;
    insight: string | null;
    loading: boolean;
    icon?: string;
    className?: string;
    onRequest?: () => void;
    requestLabel?: string;
    error?: string | null;
}

export function AiInsightCard({
    title,
    insight,
    loading,
    icon = 'sparkles',
    className,
    onRequest,
    requestLabel,
    error,
}: AiInsightCardProps) {
    const { t } = useTranslation();

    return (
        <div
            className={cn(
                'relative overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-lg',
                className,
            )}
        >
            <div className="pointer-events-none absolute -top-8 -right-8 h-32 w-32 rounded-full bg-primary/5 blur-2xl" />
            <div className="relative z-10">
                <div className="mb-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                            <span className="material-symbols-outlined text-[20px]">
                                {icon}
                            </span>
                        </span>
                        <div>
                            <h3 className="text-sm font-black tracking-widest text-foreground uppercase">
                                {title}
                            </h3>
                            <p className="text-[11px] font-bold text-muted-foreground">
                                {t('ai.insight.poweredBy')}
                            </p>
                        </div>
                    </div>
                    <span className="flex items-center gap-1 rounded-full border border-primary/20 bg-primary/10 px-2 py-1 text-[10px] font-black tracking-widest text-primary uppercase">
                        <Sparkles className="h-3 w-3" />
                        {t('ai.common.aiLabel')}
                    </span>
                </div>

                {loading ? (
                    <div className="flex items-center justify-center gap-3 py-6">
                        <Loader2 className="h-5 w-5 animate-spin text-primary" />
                        <span className="text-xs font-bold text-muted-foreground">
                            {t('ai.insight.analyzing')}
                        </span>
                    </div>
                ) : insight ? (
                    <div className="flex flex-col gap-3">
                        {error && (
                            <div
                                role="alert"
                                className="rounded-xl border border-primary/30 bg-background p-3 text-center"
                            >
                                <p className="text-xs font-bold text-muted-foreground">
                                    {error}
                                </p>
                            </div>
                        )}
                        <div className="rounded-xl border border-border/50 bg-background p-4">
                            <p className="text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">
                                {insight}
                            </p>
                            {onRequest && (
                                <button
                                    type="button"
                                    onClick={onRequest}
                                    data-test="ai-insight-refresh"
                                    className="mt-4 min-h-[44px] rounded-xl border border-border bg-card px-4 py-2 text-xs font-black tracking-widest text-foreground uppercase transition hover:bg-muted"
                                >
                                    {t('ai.insight.refresh')}
                                </button>
                            )}
                        </div>
                    </div>
                ) : error ? (
                    <div
                        role="alert"
                        className="rounded-xl border border-border bg-background p-4 text-center"
                    >
                        <p className="text-xs font-bold text-muted-foreground">
                            {error}
                        </p>
                        {onRequest && (
                            <button
                                type="button"
                                onClick={onRequest}
                                data-test="ai-insight-retry"
                                className="mt-3 min-h-[44px] rounded-xl border border-border bg-card px-4 py-2 text-xs font-black tracking-widest text-foreground uppercase transition hover:bg-muted"
                            >
                                {t('ai.common.retry')}
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background py-6 text-center">
                        <span className="material-symbols-outlined mb-2 text-2xl text-muted-foreground">
                            psychology
                        </span>
                        {onRequest ? (
                            <>
                                <p className="text-xs font-bold text-muted-foreground">
                                    {t('ai.insight.emptyTitle')}
                                </p>
                                <p className="mt-1 text-[10px] text-muted-foreground/60">
                                    {t('ai.insight.emptyDescription')}
                                </p>
                                <button
                                    type="button"
                                    onClick={onRequest}
                                    data-test="ai-insight-request"
                                    className="glow-primary mt-4 min-h-[44px] rounded-xl bg-primary px-4 py-2 text-xs font-black tracking-widest text-primary-foreground uppercase transition hover:bg-primary/90"
                                >
                                    {requestLabel ??
                                        t('ai.insight.analyzeDefault')}
                                </button>
                            </>
                        ) : (
                            <>
                                <p className="text-xs font-bold text-muted-foreground">
                                    {t('ai.insight.noDataTitle')}
                                </p>
                                <p className="mt-1 text-[10px] text-muted-foreground/60">
                                    {t('ai.insight.noDataDescription')}
                                </p>
                            </>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
