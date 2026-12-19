import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    Trash,
    Pencil,
    Target,
    Users,
    CheckSquare,
} from 'lucide-react';
import {
    PRIORITY_LABEL_KEYS,
    PROJECT_STATUS_LABEL_KEYS,
    TASK_STATUS_LABEL_KEYS,
    enumLabel,
} from '@/components/personal/labels';
import { MoveProjectDialog } from '@/components/projects/MoveProjectDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { useTranslation } from '@/lib/i18n';
import { projectStatusBadgeClass } from '@/lib/project-status';
import type { PersonalProject } from '@/types/personal';

interface Props {
    project: PersonalProject;
    clients?: { id: number; name: string }[];
}

export default function PersonalProjectShow({ project, clients = [] }: Props) {
    const { t, locale } = useTranslation();
    const dateLocale = locale === 'en' ? 'en-US' : 'es-ES';
    const handleDelete = () => {
        if (confirm(t('personal.projects.deleteWithTasksConfirm'))) {
            router.delete(`/personal/projects/${project.id}`);
        }
    };

    return (
        <>
            <Head title={project.name} />
            <div className="mx-auto flex max-w-5xl animate-in flex-col gap-6 p-4 duration-700 fade-in md:p-6">
                <Button variant="ghost" asChild className="w-fit">
                    <Link href="/personal/projects">
                        <ArrowLeft className="mr-2 h-4 w-4" />
                        {t('common.back')}
                    </Link>
                </Button>

                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
                    <div className="flex gap-4">
                        <div
                            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl text-lg font-black text-foreground"
                            style={{
                                backgroundColor: project.color || '#EF4444',
                            }}
                        >
                            {project.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight">
                                {project.name}
                            </h1>
                            <div className="mt-2 flex flex-wrap gap-2">
                                <Badge
                                    variant="outline"
                                    className={`text-[10px] font-black uppercase ${projectStatusBadgeClass(project.status)}`}
                                >
                                    {enumLabel(
                                        t,
                                        PROJECT_STATUS_LABEL_KEYS,
                                        project.status,
                                    )}
                                </Badge>
                                {project.priority && (
                                    <Badge variant="secondary">
                                        {enumLabel(
                                            t,
                                            PRIORITY_LABEL_KEYS,
                                            project.priority,
                                        )}
                                    </Badge>
                                )}
                                {project.is_archived && (
                                    <Badge variant="destructive">
                                        {t('personal.projects.archived')}
                                    </Badge>
                                )}
                            </div>
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <MoveProjectDialog
                            project={project}
                            clients={clients}
                            updateUrl={`/personal/projects/${project.id}`}
                        />
                        <Button variant="outline" asChild>
                            <Link
                                href={`/personal/projects/${project.id}/edit`}
                            >
                                <Pencil className="mr-2 h-4 w-4" />
                                {t('common.edit')}
                            </Link>
                        </Button>
                        <Button variant="destructive" onClick={handleDelete}>
                            <Trash className="mr-2 h-4 w-4" />
                            {t('common.delete')}
                        </Button>
                    </div>
                </div>

                <div className="grid gap-6 md:grid-cols-3">
                    <Card className="border-border bg-card md:col-span-2">
                        <CardHeader>
                            <CardTitle className="text-sm font-black tracking-widest text-muted-foreground uppercase">
                                {t('personal.projects.details')}
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-4">
                            <div className="flex flex-col gap-2">
                                <span className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                                    {t('personal.fields.progress')}
                                </span>
                                <Progress
                                    value={project.progress}
                                    className="h-2"
                                />
                                <span className="text-sm text-muted-foreground">
                                    {project.progress}% —{' '}
                                    {t('personal.common.taskCount', {
                                        count:
                                            project.tasks_count ??
                                            project.tasks?.length ??
                                            0,
                                    })}
                                </span>
                            </div>

                            {(project.start_date ||
                                project.end_date ||
                                project.deadline) && (
                                <div className="grid grid-cols-3 gap-4 text-sm">
                                    <div>
                                        <p className="text-xs font-black text-muted-foreground uppercase">
                                            {t('personal.fields.startDate')}
                                        </p>
                                        <p>
                                            {project.start_date
                                                ? new Date(
                                                      project.start_date,
                                                  ).toLocaleDateString(
                                                      dateLocale,
                                                  )
                                                : '—'}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-xs font-black text-muted-foreground uppercase">
                                            {t('personal.fields.endDate')}
                                        </p>
                                        <p>
                                            {project.end_date
                                                ? new Date(
                                                      project.end_date,
                                                  ).toLocaleDateString(
                                                      dateLocale,
                                                  )
                                                : '—'}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-xs font-black text-muted-foreground uppercase">
                                            {t('personal.fields.deadline')}
                                        </p>
                                        <p>
                                            {project.deadline
                                                ? new Date(
                                                      project.deadline,
                                                  ).toLocaleDateString(
                                                      dateLocale,
                                                  )
                                                : '—'}
                                        </p>
                                    </div>
                                </div>
                            )}

                            {project.budget && (
                                <div>
                                    <p className="text-xs font-black text-muted-foreground uppercase">
                                        {t('personal.fields.budget')}
                                    </p>
                                    <p className="text-lg font-bold">
                                        ${project.budget}
                                    </p>
                                </div>
                            )}

                            {project.tags && project.tags.length > 0 && (
                                <div>
                                    <p className="mb-2 text-xs font-black text-muted-foreground uppercase">
                                        {t('personal.fields.tags')}
                                    </p>
                                    <div className="flex flex-wrap gap-1">
                                        {project.tags.map((tag) => (
                                            <Badge
                                                key={tag}
                                                variant="secondary"
                                            >
                                                {tag}
                                            </Badge>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="flex gap-2 pt-2">
                                <Button asChild className="bg-primary">
                                    <Link
                                        href={`/personal/tasks?project_id=${project.id}`}
                                    >
                                        <CheckSquare className="mr-2 h-4 w-4" />
                                        {t('personal.projects.viewTasks')}
                                    </Link>
                                </Button>
                            </div>
                        </CardContent>
                    </Card>

                    <div className="flex flex-col gap-4">
                        <Card className="border-border bg-card">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-sm">
                                    <Target className="h-4 w-4" />{' '}
                                    {t('personal.projects.milestones')}
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                {project.milestones &&
                                project.milestones.length > 0 ? (
                                    <div className="flex flex-col gap-2">
                                        {project.milestones.map((m) => (
                                            <div
                                                key={m.id}
                                                className="rounded-lg border border-border p-3"
                                            >
                                                <p className="text-sm font-semibold">
                                                    {m.name}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    {m.status}{' '}
                                                    {m.due_date
                                                        ? `— ${new Date(m.due_date).toLocaleDateString(dateLocale)}`
                                                        : ''}
                                                </p>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-sm text-muted-foreground italic">
                                        {t('personal.projects.noMilestones')}
                                    </p>
                                )}
                            </CardContent>
                        </Card>

                        <Card className="border-border bg-card">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-sm">
                                    <Users className="h-4 w-4" />{' '}
                                    {t('personal.projects.members')}
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                {project.members &&
                                project.members.length > 0 ? (
                                    <div className="flex flex-col gap-2">
                                        {project.members.map((m) => (
                                            <div
                                                key={m.id}
                                                className="flex justify-between text-sm"
                                            >
                                                <span>
                                                    {m.user?.name ??
                                                        t(
                                                            'personal.projects.userFallback',
                                                            { id: m.user_id },
                                                        )}
                                                </span>
                                                <Badge
                                                    variant="outline"
                                                    className="text-[10px]"
                                                >
                                                    {m.role}
                                                </Badge>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-sm text-muted-foreground italic">
                                        {t('personal.projects.onlyYou')}
                                    </p>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </div>

                {project.tasks && project.tasks.length > 0 && (
                    <Card className="border-border bg-card">
                        <CardHeader>
                            <CardTitle>
                                {t('personal.projects.projectTasksTitle', {
                                    count: project.tasks.length,
                                })}
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-2">
                            {project.tasks.map((task: any) => (
                                <Link
                                    key={task.id}
                                    href={`/personal/tasks/${task.id}`}
                                    className="flex items-center justify-between rounded-lg border border-border p-3 transition-colors hover:bg-accent"
                                >
                                    <span className="font-medium">
                                        {task.title}
                                    </span>
                                    <Badge
                                        variant="outline"
                                        className="text-[10px] uppercase"
                                    >
                                        {enumLabel(
                                            t,
                                            TASK_STATUS_LABEL_KEYS,
                                            task.status,
                                        )}
                                    </Badge>
                                </Link>
                            ))}
                        </CardContent>
                    </Card>
                )}
            </div>
        </>
    );
}
