import { Head, Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import AgentWizard, { type AgentRow } from '@/components/agents/AgentWizard';
import Heading from '@/components/heading';
import EmptyState from '@/components/integrations/EmptyState';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import type { TranslationKey, TranslationReplacements } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import type { SharedData } from '@/types';
import type { FlashProps } from '@/types/integrations';

interface AgentsPageProps {
    agents: AgentRow[];
    scheduleIntervals: string[];
    internalTools: { key: string; label: string }[];
    integrations: { kind: string; name: string }[];
    flash: FlashProps;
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

function relative(
    value: string | null,
    t: (key: TranslationKey, replacements?: TranslationReplacements) => string,
): string {
    if (!value) {
        return '—';
    }

    const diff = Math.round((new Date(value).getTime() - Date.now()) / 60000);
    const future = diff >= 0;
    const minutes = Math.abs(diff);

    if (minutes < 1) {
        return t('agents.relative.now');
    }

    const label =
        minutes < 60
            ? t('agents.relative.minutes', { count: minutes })
            : t('agents.relative.hours', { count: Math.round(minutes / 60) });

    return future
        ? t('agents.relative.in', { time: label })
        : t('agents.relative.ago', { time: label });
}

export default function AgentsIndex() {
    const { t } = useTranslation();
    const { agents, scheduleIntervals, internalTools, integrations, flash } =
        usePage<SharedData & AgentsPageProps>().props;

    const [wizardOpen, setWizardOpen] = useState(false);
    const [editing, setEditing] = useState<AgentRow | null>(null);

    const openCreate = () => {
        setEditing(null);
        setWizardOpen(true);
    };

    const openEdit = (agent: AgentRow) => {
        setEditing(agent);
        setWizardOpen(true);
    };

    const toggle = (agent: AgentRow) => {
        router.post(`/agents/${agent.id}/toggle`, {}, { preserveScroll: true });
    };

    const runNow = (agent: AgentRow) => {
        router.post(`/agents/${agent.id}/run`, {}, { preserveScroll: true });
    };

    const remove = (agent: AgentRow) => {
        if (!window.confirm(t('agents.confirmDelete', { name: agent.name }))) {
            return;
        }

        router.delete(`/agents/${agent.id}`, { preserveScroll: true });
    };

    return (
        <>
            <Head title={t('agents.meta.title')} />

            <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <Heading
                        title={t('agents.title')}
                        description={t('agents.description')}
                    />
                    <Button
                        onClick={openCreate}
                        className="bg-primary font-bold"
                    >
                        {t('agents.new')}
                    </Button>
                </div>

                {flash?.success && (
                    <div className="rounded-xl border border-primary/30 bg-primary/10 p-3 text-sm text-primary">
                        {flash.success}
                    </div>
                )}

                {agents.length === 0 ? (
                    <EmptyState
                        title={t('agents.emptyTitle')}
                        description={t('agents.emptyDescription')}
                        action={
                            <Button
                                onClick={openCreate}
                                className="bg-primary font-bold"
                            >
                                {t('agents.new')}
                            </Button>
                        }
                    />
                ) : (
                    <div className="grid gap-3 md:grid-cols-2">
                        {agents.map((agent) => (
                            <Card
                                key={agent.id}
                                className="border-border bg-card"
                            >
                                <CardHeader className="gap-1">
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <CardTitle className="text-base font-bold">
                                                {agent.name}
                                            </CardTitle>
                                            <CardDescription className="text-xs">
                                                {agent.schedule_type === 'cron'
                                                    ? t(
                                                          'agents.schedule.cron',
                                                          {
                                                              value: agent.schedule_value,
                                                          },
                                                      )
                                                    : t(
                                                          'agents.schedule.every',
                                                          {
                                                              value: agent.schedule_value,
                                                          },
                                                      )}
                                                {' · '}
                                                {agent.enabled
                                                    ? t('agents.enabled')
                                                    : t('agents.paused')}
                                            </CardDescription>
                                        </div>
                                        {agent.last_status && (
                                            <span
                                                className={`text-[11px] font-bold tracking-widest uppercase ${statusStyles[agent.last_status] ?? ''}`}
                                            >
                                                {statusLabelKeys[
                                                    agent.last_status
                                                ]
                                                    ? t(
                                                          statusLabelKeys[
                                                              agent.last_status
                                                          ],
                                                      )
                                                    : agent.last_status}
                                            </span>
                                        )}
                                    </div>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    {agent.description && (
                                        <p className="text-xs text-muted-foreground">
                                            {agent.description}
                                        </p>
                                    )}
                                    <dl className="grid grid-cols-2 gap-1 text-[11px] text-muted-foreground">
                                        <dt>{t('agents.card.nextRun')}</dt>
                                        <dd>
                                            {agent.enabled
                                                ? relative(agent.next_run_at, t)
                                                : '—'}
                                        </dd>
                                        <dt>{t('agents.card.lastRun')}</dt>
                                        <dd>
                                            {relative(
                                                agent.last_run_at ?? null,
                                                t,
                                            )}
                                        </dd>
                                        <dt>{t('agents.card.runs')}</dt>
                                        <dd>{agent.runs_count ?? 0}</dd>
                                        <dt>{t('agents.card.failures')}</dt>
                                        <dd>{agent.failure_count ?? 0}</dd>
                                    </dl>
                                    <div className="flex flex-wrap gap-2">
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            asChild
                                        >
                                            <Link href={`/agents/${agent.id}`}>
                                                {t('agents.actions.viewRuns')}
                                            </Link>
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => runNow(agent)}
                                        >
                                            {t('agents.actions.run')}
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="ghost"
                                            onClick={() => toggle(agent)}
                                        >
                                            {agent.enabled
                                                ? t('agents.actions.pause')
                                                : t('agents.actions.activate')}
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="ghost"
                                            onClick={() => openEdit(agent)}
                                        >
                                            {t('common.edit')}
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="ghost"
                                            className="text-destructive"
                                            onClick={() => remove(agent)}
                                        >
                                            {t('common.delete')}
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}
            </div>

            <AgentWizard
                agent={editing}
                open={wizardOpen}
                onOpenChange={setWizardOpen}
                scheduleIntervals={scheduleIntervals}
                internalTools={internalTools}
                integrations={integrations}
            />
        </>
    );
}
