import { Head, Link, useForm, router } from '@inertiajs/react';
import {
    ArrowLeft,
    Pencil,
    Calendar,
    User,
    Briefcase,
    CheckCircle2,
    Clock,
    DollarSign,
    ExternalLink,
    FileText,
    MessageSquare,
    Zap,
} from 'lucide-react';
import React, { useState } from 'react';
import CommentSection from '@/components/freelance/CommentSection';
import MediaGallery from '@/components/freelance/MediaGallery';
import TaskBoard from '@/components/freelance/TaskBoard';
import RichTextEditor from '@/components/freelance/YooptaEditor';
import { MoveProjectDialog } from '@/components/projects/MoveProjectDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import { projectStatusBadgeClass } from '@/lib/project-status';
import freelance from '@/routes/freelance';

const STATUS_KEYS: Record<string, TranslationKey> = {
    pending: 'freelance.status.pending',
    in_progress: 'freelance.status.in_progress',
    completed: 'freelance.status.completed',
    cancelled: 'freelance.status.cancelled',
    maintenance: 'freelance.status.maintenance',
    postponed: 'freelance.status.postponed',
};

const PRIORITY_KEYS: Record<string, TranslationKey> = {
    Low: 'freelance.priority.low',
    Baja: 'freelance.priority.low',
    Normal: 'freelance.priority.normal',
    High: 'freelance.priority.high',
    Alta: 'freelance.priority.high',
    Urgent: 'freelance.priority.urgent',
    Urgente: 'freelance.priority.urgent',
};

export default function ProjectShow({
    project,
    tasks,
    comments,
    currencies,
    clients,
    boardColumns,
}: any) {
    const { t, locale } = useTranslation();
    const dateLocale = locale === 'en' ? 'en-US' : 'es-ES';
    const { data, setData, patch, processing } = useForm({
        status: project.status,
    });

    const handleStatusChange = (newStatus: string) => {
        setData('status', newStatus);
        patch(freelance.projects.update(project.id).url, {
            preserveScroll: true,
        });
    };

    const getStatusBadge = (status: string) => {
        return (
            <Badge
                variant="outline"
                className={`border-0 text-[10px] font-black tracking-tighter uppercase ${projectStatusBadgeClass(status)}`}
            >
                {STATUS_KEYS[status] ? t(STATUS_KEYS[status]) : status}
            </Badge>
        );
    };

    return (
        <>
            <Head
                title={t('freelance.projects.show.title', {
                    name: project.name,
                })}
            />

            <div className="flex h-full animate-in flex-col gap-6 p-4 duration-700 fade-in md:p-6">
                {/* Header */}
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div className="flex items-center gap-4">
                        <Button
                            variant="outline"
                            size="icon"
                            asChild
                            className="border-border bg-card text-muted-foreground hover:bg-foreground/5"
                        >
                            <Link href={freelance.projects.index().url}>
                                <ArrowLeft className="h-4 w-4" />
                            </Link>
                        </Button>
                        <div>
                            <div className="flex items-center gap-2">
                                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                                    {project.name}
                                </h1>
                                {getStatusBadge(project.status)}
                            </div>
                            <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                                <User className="h-3 w-3" />{' '}
                                {project.client?.name}
                                {project.notion_page_id && (
                                    <Badge
                                        variant="secondary"
                                        className="h-4 bg-foreground/5 text-[10px]"
                                    >
                                        {t(
                                            'freelance.projects.show.notionSynced',
                                        )}
                                    </Badge>
                                )}
                            </p>
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <MoveProjectDialog
                            project={project}
                            clients={clients ?? []}
                            updateUrl={
                                freelance.projects.update(project.id).url
                            }
                        />
                        <Button
                            variant="outline"
                            asChild
                            className="border-border bg-card text-muted-foreground hover:bg-foreground/5"
                        >
                            <Link
                                href={freelance.projects.edit(project.id).url}
                            >
                                <Pencil className="mr-2 h-4 w-4" />{' '}
                                {t('common.edit')}
                            </Link>
                        </Button>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
                    {/* Main Content Area */}
                    <div className="space-y-6 lg:col-span-3">
                        <Tabs defaultValue="overview" className="w-full">
                            <TabsList className="h-12 border border-border bg-card p-1">
                                <TabsTrigger
                                    value="overview"
                                    className="px-6 data-[state=active]:bg-background data-[state=active]:text-primary"
                                >
                                    {t('freelance.projects.show.tabs.overview')}
                                </TabsTrigger>
                                <TabsTrigger
                                    value="tasks"
                                    className="px-6 data-[state=active]:bg-background data-[state=active]:text-primary"
                                >
                                    {t('freelance.projects.show.tabs.tasks')}
                                </TabsTrigger>
                                <TabsTrigger
                                    value="comments"
                                    className="px-6 data-[state=active]:bg-background data-[state=active]:text-primary"
                                >
                                    {t('freelance.projects.show.tabs.comments')}
                                </TabsTrigger>
                                <TabsTrigger
                                    value="files"
                                    className="px-6 data-[state=active]:bg-background data-[state=active]:text-primary"
                                >
                                    {t('freelance.projects.show.tabs.files')}
                                </TabsTrigger>
                            </TabsList>

                            <TabsContent
                                value="overview"
                                className="mt-6 space-y-6"
                            >
                                <Card className="border-border bg-card text-foreground">
                                    <CardHeader>
                                        <CardTitle className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                                            {t(
                                                'freelance.projects.show.description',
                                            )}
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent>
                                        <RichTextEditor
                                            value={project.description}
                                            readOnly
                                            className="min-h-[100px] border-0 p-0 shadow-none"
                                        />
                                    </CardContent>
                                </Card>
                            </TabsContent>

                            <TabsContent value="tasks" className="mt-6">
                                <TaskBoard
                                    project={project}
                                    tasks={tasks || project.tasks || []}
                                    columns={boardColumns || []}
                                />
                            </TabsContent>

                            <TabsContent value="comments" className="mt-6">
                                <CommentSection
                                    project={project}
                                    comments={
                                        comments || project.comments || []
                                    }
                                />
                            </TabsContent>

                            <TabsContent value="files" className="mt-6">
                                <Card className="border-border bg-card">
                                    <CardHeader>
                                        <CardTitle className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                                            {t(
                                                'freelance.projects.show.filesTitle',
                                            )}
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent>
                                        <MediaGallery
                                            files={project.media || []}
                                            uploadUrl={
                                                freelance.projects.media.upload(
                                                    project.id,
                                                ).url
                                            }
                                            deleteUrl={
                                                freelance.media.delete('__ID__')
                                                    .url
                                            }
                                            downloadUrl={
                                                freelance.media.download(
                                                    '__ID__',
                                                ).url
                                            }
                                        />
                                    </CardContent>
                                </Card>
                            </TabsContent>
                        </Tabs>
                    </div>

                    {/* Sidebar Info */}
                    <div className="space-y-6">
                        <Card className="border-border bg-card text-foreground">
                            <CardHeader>
                                <CardTitle className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                                    {t('freelance.projects.show.detailsTitle')}
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="space-y-1">
                                    <p className="text-[10px] font-bold text-muted-foreground uppercase">
                                        {t(
                                            'freelance.projects.show.areaModule',
                                        )}
                                    </p>
                                    <p className="text-sm font-semibold">
                                        {project.area} • {project.module}
                                    </p>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-[10px] font-bold text-muted-foreground uppercase">
                                        {t('freelance.projects.show.priority')}
                                    </p>
                                    <Badge
                                        variant="outline"
                                        className="border-primary/20 text-[10px] text-primary uppercase"
                                    >
                                        {project.priority
                                            ? PRIORITY_KEYS[project.priority]
                                                ? t(
                                                      PRIORITY_KEYS[
                                                          project.priority
                                                      ],
                                                  )
                                                : project.priority
                                            : t('freelance.priority.normal')}
                                    </Badge>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-[10px] font-bold text-muted-foreground uppercase">
                                        {t('freelance.projects.show.deadline')}
                                    </p>
                                    <div className="flex items-center gap-2 text-sm font-semibold">
                                        <Calendar className="h-4 w-4 text-primary" />
                                        {project.deadline
                                            ? new Date(
                                                  project.deadline,
                                              ).toLocaleDateString(dateLocale)
                                            : t('freelance.common.noDate')}
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        <Card className="border-primary/20 bg-background text-foreground">
                            <CardHeader>
                                <CardTitle className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                                    {t('freelance.projects.show.finance')}
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="space-y-1">
                                    <p className="text-[10px] font-bold text-muted-foreground uppercase">
                                        {t('freelance.common.totalBudgeted')}
                                    </p>
                                    <p className="text-2xl font-black text-foreground">
                                        {project.currency?.symbol}{' '}
                                        {Number(
                                            project.total_amount,
                                        ).toLocaleString(dateLocale)}
                                    </p>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-[10px] font-bold text-muted-foreground uppercase">
                                        {t(
                                            'freelance.projects.show.paidToDate',
                                        )}
                                    </p>
                                    <p className="text-lg font-bold text-primary">
                                        {project.currency?.symbol}{' '}
                                        {Number(
                                            project.paid_amount,
                                        ).toLocaleString(dateLocale)}
                                    </p>
                                </div>
                                <div className="space-y-2 pt-2">
                                    <div className="flex justify-between text-[10px] font-bold">
                                        <span>
                                            {t(
                                                'freelance.projects.show.paymentProgress',
                                            )}
                                        </span>
                                        <span>
                                            {Math.round(
                                                (project.paid_amount /
                                                    project.total_amount) *
                                                    100,
                                            )}
                                            %
                                        </span>
                                    </div>
                                    <Progress
                                        value={
                                            (project.paid_amount /
                                                project.total_amount) *
                                            100
                                        }
                                        className="h-1.5"
                                    />
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>
        </>
    );
}
