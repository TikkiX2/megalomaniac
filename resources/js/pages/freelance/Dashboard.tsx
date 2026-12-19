import { Head, Link } from '@inertiajs/react';
import {
    Users,
    Briefcase,
    FileText,
    TrendingUp,
    Clock,
    CheckCircle2,
    Calendar,
    ArrowRight,
    Sparkles,
    Settings,
} from 'lucide-react';
import React, { useState, useEffect } from 'react';
import { ModuleAiButton } from '@/components/ai/module-ai-button';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import freelance from '@/routes/freelance';

const PROJECT_STATUS_KEYS: Record<string, TranslationKey> = {
    pending: 'freelance.status.pending',
    in_progress: 'freelance.status.in_progress',
    completed: 'freelance.status.completed',
    cancelled: 'freelance.status.cancelled',
    maintenance: 'freelance.status.maintenance',
    postponed: 'freelance.status.postponed',
};

interface DashboardProps {
    stats: {
        active_projects: number;
        pending_quotes: number;
        monthly_income: number;
        pending_tasks: number;
    };
    recent_projects: any[];
    upcoming_tasks: any[];
}

export default function Dashboard({
    stats,
    recent_projects,
    upcoming_tasks,
}: DashboardProps) {
    const { t, locale } = useTranslation();
    const dateLocale = locale === 'en' ? 'en-US' : 'es-ES';
    const [projectHealth, setProjectHealth] = useState<string | null>(null);
    const [healthLoading, setHealthLoading] = useState(true);

    useEffect(() => {
        if (stats.active_projects > 0) {
            const projects =
                stats.active_projects === 1
                    ? t('freelance.dashboard.ai.activeProjectOne')
                    : t('freelance.dashboard.ai.activeProjects', {
                          count: stats.active_projects,
                      });
            const tasks =
                stats.pending_tasks === 1
                    ? t('freelance.dashboard.ai.pendingTaskOne')
                    : t('freelance.dashboard.ai.pendingTasks', {
                          count: stats.pending_tasks,
                      });
            let health = t('freelance.dashboard.ai.healthSummary', {
                projects,
                tasks,
            });
            if (stats.pending_quotes > 0) {
                health +=
                    ' ' +
                    (stats.pending_quotes === 1
                        ? t('freelance.dashboard.ai.quoteWaitingOne')
                        : t('freelance.dashboard.ai.quotesWaiting', {
                              count: stats.pending_quotes,
                          }));
            }
            health +=
                ' ' +
                t('freelance.dashboard.ai.monthlyIncome', {
                    amount: (stats.monthly_income ?? 0).toLocaleString(
                        dateLocale,
                    ),
                });
            setProjectHealth(health);
        }
        setHealthLoading(false);
    }, [stats, t, dateLocale]);

    const statusLabel = (status: string) => {
        const key = PROJECT_STATUS_KEYS[status];
        return key ? t(key) : status.replace('_', ' ');
    };

    return (
        <>
            <Head title={t('freelance.dashboard.title')} />

            <div className="flex h-full animate-in flex-col gap-6 p-4 duration-700 fade-in md:p-6 lg:p-8">
                <div className="flex flex-col flex-wrap gap-4 md:flex-row md:items-center md:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight md:text-4xl">
                            {t('freelance.dashboard.heading')}
                        </h1>
                        <p className="text-muted-foreground">
                            {t('freelance.dashboard.subtitle')}
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            asChild
                            variant="outline"
                            className="min-h-[44px] w-full justify-center sm:w-auto"
                        >
                            <Link href={freelance.clients.create().url}>
                                <Users className="mr-2 h-4 w-4" />{' '}
                                {t('freelance.dashboard.quickClient')}
                            </Link>
                        </Button>
                        <Button
                            asChild
                            variant="outline"
                            className="min-h-[44px] w-full justify-center sm:w-auto"
                        >
                            <Link href={freelance.projects.create().url}>
                                <Briefcase className="mr-2 h-4 w-4" />{' '}
                                {t('freelance.dashboard.quickProject')}
                            </Link>
                        </Button>
                        <Button
                            asChild
                            variant="outline"
                            className="min-h-[44px] w-full justify-center sm:w-auto"
                        >
                            <Link href={freelance.quotes.create().url}>
                                <FileText className="mr-2 h-4 w-4" />{' '}
                                {t('freelance.dashboard.quickQuote')}
                            </Link>
                        </Button>
                        <ModuleAiButton
                            module="freelance"
                            className="min-h-[44px] w-full shrink-0 justify-center text-muted-foreground hover:text-primary sm:w-auto"
                        />
                    </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <StatCard
                        title={t(
                            'freelance.dashboard.stats.activeProjects.title',
                        )}
                        value={stats.active_projects}
                        icon={Briefcase}
                        description={t(
                            'freelance.dashboard.stats.activeProjects.description',
                        )}
                    />
                    <StatCard
                        title={t(
                            'freelance.dashboard.stats.pendingQuotes.title',
                        )}
                        value={stats.pending_quotes}
                        icon={FileText}
                        description={t(
                            'freelance.dashboard.stats.pendingQuotes.description',
                        )}
                    />
                    <StatCard
                        title={t(
                            'freelance.dashboard.stats.monthlyIncome.title',
                        )}
                        value={`$${(stats.monthly_income ?? 0).toLocaleString(dateLocale)}`}
                        icon={TrendingUp}
                        description={t(
                            'freelance.dashboard.stats.monthlyIncome.description',
                        )}
                    />
                    <StatCard
                        title={t(
                            'freelance.dashboard.stats.pendingTasks.title',
                        )}
                        value={stats.pending_tasks}
                        icon={Clock}
                        description={t(
                            'freelance.dashboard.stats.pendingTasks.description',
                        )}
                    />
                </div>

                {/* AI Insights */}
                <Card className="border-border bg-card">
                    <CardContent className="p-6">
                        <div className="mb-4 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                                    <Sparkles className="h-4 w-4" />
                                </span>
                                <div>
                                    <h3 className="text-sm font-black tracking-widest text-foreground uppercase">
                                        {t('freelance.dashboard.ai.title')}
                                    </h3>
                                    <p className="text-[11px] font-bold text-muted-foreground">
                                        {t('freelance.dashboard.ai.subtitle')}
                                    </p>
                                </div>
                            </div>
                            <Badge variant="outline" className="text-[10px]">
                                <Sparkles className="mr-1 h-3 w-3" />
                                {t('freelance.dashboard.ai.badge')}
                            </Badge>
                        </div>
                        {healthLoading ? (
                            <div className="flex items-center justify-center gap-3 py-4">
                                <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                                <span className="text-xs font-bold text-muted-foreground">
                                    {t('freelance.dashboard.ai.analyzing')}
                                </span>
                            </div>
                        ) : projectHealth ? (
                            <div className="rounded-xl border border-border/50 bg-background p-4">
                                <p className="text-sm leading-relaxed text-muted-foreground">
                                    {projectHealth}
                                </p>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background py-6 text-center">
                                <Settings className="mb-2 h-6 w-6 text-muted-foreground" />
                                <p className="text-xs font-bold text-muted-foreground">
                                    {t('freelance.dashboard.ai.emptyTitle')}
                                </p>
                                <p className="mt-1 text-[10px] text-muted-foreground/60">
                                    {t(
                                        'freelance.dashboard.ai.emptyDescription',
                                    )}
                                </p>
                            </div>
                        )}
                    </CardContent>
                </Card>

                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
                    <Card className="col-span-4 border-border bg-card">
                        <CardHeader className="flex flex-row items-center justify-between">
                            <CardTitle>
                                {t('freelance.dashboard.recentProjects')}
                            </CardTitle>
                            <Button variant="ghost" size="sm" asChild>
                                <Link href={freelance.projects.index().url}>
                                    {t('freelance.dashboard.viewAll')}{' '}
                                    <ArrowRight className="ml-2 h-4 w-4" />
                                </Link>
                            </Button>
                        </CardHeader>
                        <CardContent>
                            <div className="space-y-4">
                                {recent_projects.length === 0 ? (
                                    <p className="py-4 text-center text-sm text-muted-foreground">
                                        {t(
                                            'freelance.dashboard.noRecentProjects',
                                        )}
                                    </p>
                                ) : (
                                    recent_projects.map((project) => (
                                        <div
                                            key={project.id}
                                            className="flex items-center justify-between rounded-lg border border-border bg-background p-3"
                                        >
                                            <div className="flex flex-col">
                                                <span className="font-medium">
                                                    {project.name}
                                                </span>
                                                <span className="text-xs text-muted-foreground">
                                                    {project.client?.name}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-4">
                                                <Badge
                                                    variant="outline"
                                                    className="capitalize"
                                                >
                                                    {statusLabel(
                                                        project.status,
                                                    )}
                                                </Badge>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    asChild
                                                >
                                                    <Link
                                                        href={
                                                            freelance.projects.show(
                                                                project.id,
                                                            ).url
                                                        }
                                                    >
                                                        <ArrowRight className="h-4 w-4" />
                                                    </Link>
                                                </Button>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="col-span-3 border-border bg-card">
                        <CardHeader>
                            <CardTitle>
                                {t('freelance.dashboard.upcomingTasks')}
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="space-y-4">
                                {upcoming_tasks.length === 0 ? (
                                    <p className="py-4 text-center text-sm text-muted-foreground">
                                        {t(
                                            'freelance.dashboard.noPendingTasks',
                                        )}
                                    </p>
                                ) : (
                                    upcoming_tasks.map((task) => (
                                        <div
                                            key={task.id}
                                            className="flex items-start gap-3 rounded-lg border border-border bg-background p-3"
                                        >
                                            <Clock className="mt-0.5 h-4 w-4 text-primary" />
                                            <div className="flex flex-1 flex-col">
                                                <span className="text-sm font-medium">
                                                    {task.title}
                                                </span>
                                                <div className="mt-1 flex items-center justify-between">
                                                    <span className="text-[10px] text-muted-foreground">
                                                        {task.project?.name}
                                                    </span>
                                                    <span className="rounded bg-muted px-1.5 py-0.5 text-[10px]">
                                                        {task.due_date
                                                            ? new Date(
                                                                  task.due_date,
                                                              ).toLocaleDateString(
                                                                  dateLocale,
                                                              )
                                                            : t(
                                                                  'freelance.common.noDate',
                                                              )}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </>
    );
}

function StatCard({ title, value, icon: Icon, description }: any) {
    return (
        <Card className="border-border bg-card">
            <CardContent className="p-6">
                <div className="flex items-center justify-between space-y-0 pb-2">
                    <p className="text-sm font-medium tracking-widest text-muted-foreground uppercase">
                        {title}
                    </p>
                    <Icon className="h-4 w-4 text-primary" />
                </div>
                <div className="flex flex-col gap-1">
                    <div className="text-2xl font-bold">{value}</div>
                    <p className="text-xs text-muted-foreground">
                        {description}
                    </p>
                </div>
            </CardContent>
        </Card>
    );
}
