import { Head, Link, usePage } from '@inertiajs/react';
import Heading from '@/components/heading';
import EmptyState from '@/components/integrations/EmptyState';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import type { SharedData } from '@/types';

interface AgentRunRow {
    id: number;
    status: string;
    triggered_by: string;
    report: string | null;
    error: string | null;
    suggestions_created: number;
    approvals_created: number;
    usage: Record<string, number> | null;
    created_at: string | null;
}

interface AgentDetail {
    id: number;
    key: string;
    name: string;
    description: string | null;
    instructions: string;
    enabled: boolean;
    schedule_type: string;
    schedule_value: string;
    tools_policy: { internal?: string[]; integrations?: string[] };
    next_run_at: string | null;
    failure_count: number;
}

interface ShowPageProps {
    agent: AgentDetail;
    runs: {
        data: AgentRunRow[];
        links: { url: string | null; label: string; active: boolean }[];
    };
}

const statusStyles: Record<string, string> = {
    success: 'text-primary',
    failed: 'text-destructive',
    skipped: 'text-muted-foreground',
    running: 'text-amber-500',
};

const statusLabelKeys: Record<string, TranslationKey> = {
    success: 'agents.status.success',
    failed: 'agents.status.failed',
    skipped: 'agents.status.skipped',
    running: 'agents.status.running',
};

export default function AgentShow() {
    const { t, locale } = useTranslation();
    const { agent, runs } = usePage<SharedData & ShowPageProps>().props;

    return (
        <>
            <Head title={agent.name} />

            <div className="mx-auto max-w-4xl space-y-6 px-4 py-6">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <Heading
                        title={agent.name}
                        description={agent.description ?? undefined}
                    />
                    <Button variant="outline" asChild>
                        <Link href="/agents">{t('common.back')}</Link>
                    </Button>
                </div>

                <Card className="border-border bg-card">
                    <CardHeader>
                        <CardTitle className="text-sm font-bold tracking-widest text-muted-foreground uppercase">
                            {t('agents.show.configuration')}
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2 text-sm">
                        <p className="text-muted-foreground">
                            <span className="font-bold text-foreground">
                                {t('agents.show.scheduleLabel')}
                            </span>{' '}
                            {agent.schedule_type === 'cron'
                                ? t('agents.schedule.cron', {
                                      value: agent.schedule_value,
                                  })
                                : t('agents.schedule.every', {
                                      value: agent.schedule_value,
                                  })}{' '}
                            ·{' '}
                            {agent.enabled
                                ? t('agents.enabled')
                                : t('agents.paused')}{' '}
                            ·{' '}
                            {t('agents.show.failures', {
                                count: agent.failure_count,
                            })}
                        </p>
                        <p className="text-muted-foreground">
                            <span className="font-bold text-foreground">
                                {t('agents.show.instructions')}
                            </span>{' '}
                            {agent.instructions}
                        </p>
                        <p className="text-muted-foreground">
                            <span className="font-bold text-foreground">
                                {t('agents.show.tools')}
                            </span>{' '}
                            {[
                                ...(agent.tools_policy.internal ?? []),
                                ...(agent.tools_policy.integrations ?? []),
                            ].join(', ') || t('agents.show.none')}
                        </p>
                    </CardContent>
                </Card>

                <div className="space-y-3">
                    <h2 className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                        {t('agents.show.history')}
                    </h2>

                    {runs.data.length === 0 ? (
                        <EmptyState
                            title={t('agents.show.emptyTitle')}
                            description={t('agents.show.emptyDescription')}
                        />
                    ) : (
                        runs.data.map((run) => (
                            <Card
                                key={run.id}
                                className="border-border bg-card"
                            >
                                <CardContent className="space-y-2 pt-4">
                                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                        <span
                                            className={`font-bold tracking-widest uppercase ${statusStyles[run.status] ?? ''}`}
                                        >
                                            {statusLabelKeys[run.status]
                                                ? t(statusLabelKeys[run.status])
                                                : run.status}
                                        </span>
                                        <span className="text-muted-foreground">
                                            {run.triggered_by} ·{' '}
                                            {run.created_at
                                                ? new Date(
                                                      run.created_at,
                                                  ).toLocaleString(
                                                      locale === 'en'
                                                          ? 'en-US'
                                                          : 'es-AR',
                                                  )
                                                : ''}
                                        </span>
                                    </div>
                                    {run.error && (
                                        <p className="text-xs text-destructive">
                                            {run.error}
                                        </p>
                                    )}
                                    {run.report && (
                                        <pre className="max-h-64 overflow-auto rounded-lg bg-background/50 p-3 text-xs whitespace-pre-wrap text-foreground">
                                            {run.report}
                                        </pre>
                                    )}
                                    <div className="flex flex-wrap gap-3 text-[11px] text-muted-foreground">
                                        <span>
                                            {t('agents.show.suggestions', {
                                                count: run.suggestions_created,
                                            })}
                                        </span>
                                        <span>
                                            {t('agents.show.approvals', {
                                                count: run.approvals_created,
                                            })}
                                        </span>
                                        {run.usage && (
                                            <span>
                                                {t('agents.show.tokens', {
                                                    prompt:
                                                        run.usage
                                                            .promptTokens ?? 0,
                                                    completion:
                                                        run.usage
                                                            .completionTokens ??
                                                        0,
                                                })}
                                            </span>
                                        )}
                                    </div>
                                </CardContent>
                            </Card>
                        ))
                    )}
                </div>
            </div>
        </>
    );
}
