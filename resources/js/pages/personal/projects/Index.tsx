import { Head, Link, router } from '@inertiajs/react';
import {
    Plus,
    Search,
    FolderKanban,
    Calendar,
    Trash,
    Eye,
    Pencil,
    MoreHorizontal,
    ListFilter,
} from 'lucide-react';
import React, { useState } from 'react';
import {
    PRIORITY_OPTIONS,
    PRIORITY_LABEL_KEYS,
    PROJECT_STATUS_LABEL_KEYS,
    enumLabel,
} from '@/components/personal/labels';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useTranslation } from '@/lib/i18n';
import {
    PERSONAL_PROJECT_STATUSES,
    projectStatusBadgeClass,
} from '@/lib/project-status';
import type { PersonalProject } from '@/types/personal';

interface Props {
    projects: { data: PersonalProject[]; links: unknown; meta?: unknown };
    filters: { status?: string[]; search?: string };
}

export default function PersonalProjectsIndex({ projects, filters }: Props) {
    const { t, locale } = useTranslation();
    const dateLocale = locale === 'en' ? 'en-US' : 'es-ES';
    const [search, setSearch] = useState(filters.search || '');
    const [dialogOpen, setDialogOpen] = useState(false);
    const [form, setForm] = useState({
        name: '',
        status: 'pending',
        color: '#EF4444',
        priority: 'Normal',
    });

    const selected = filters.status ?? ['in_progress'];
    const showAll = selected.includes('all');
    const selectedLabels = PERSONAL_PROJECT_STATUSES.filter((status) =>
        selected.includes(status.value),
    );
    const statusSummary =
        showAll || selectedLabels.length === 0
            ? t('personal.common.all')
            : selectedLabels.length === 1
              ? enumLabel(
                    t,
                    PROJECT_STATUS_LABEL_KEYS,
                    selectedLabels[0].value,
                    selectedLabels[0].label,
                )
              : t('personal.projects.statusCount', {
                    count: selectedLabels.length,
                });

    const navigate = (nextStatuses: string[], searchValue: string = search) => {
        router.get(
            '/personal/projects',
            { search: searchValue || undefined, status: nextStatuses },
            { preserveState: true, replace: true },
        );
    };

    const toggleStatus = (value: string) => {
        const base = showAll ? [] : selected;
        const next = base.includes(value)
            ? base.filter((status) => status !== value)
            : [...base, value];

        navigate(next.length > 0 ? next : ['all']);
    };

    const handleSearch = (value: string) => {
        setSearch(value);
        navigate(selected, value);
    };

    const handleCreate = (e: React.FormEvent) => {
        e.preventDefault();
        router.post(
            '/personal/projects',
            { ...form, type: 'personal' },
            {
                onSuccess: () => setDialogOpen(false),
            },
        );
    };

    const handleDelete = (id: number) => {
        if (confirm(t('personal.projects.deleteConfirm'))) {
            router.delete(`/personal/projects/${id}`);
        }
    };

    return (
        <>
            <Head title={t('personal.projects.title')} />
            <div className="flex animate-in flex-col gap-6 p-4 duration-700 fade-in md:p-6">
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">
                            {t('personal.projects.title')}
                        </h1>
                        <p className="text-muted-foreground">
                            {t('personal.projects.subtitle')}
                        </p>
                    </div>
                    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                        <DialogTrigger asChild>
                            <Button className="bg-primary font-bold">
                                <Plus className="mr-2 h-4 w-4" />{' '}
                                {t('personal.projects.newTitle')}
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="border-border bg-card">
                            <DialogHeader>
                                <DialogTitle>
                                    {t('personal.projects.createTitle')}
                                </DialogTitle>
                            </DialogHeader>
                            <form
                                onSubmit={handleCreate}
                                className="flex flex-col gap-4"
                            >
                                <div className="flex flex-col gap-2">
                                    <Label>{t('personal.fields.name')}</Label>
                                    <Input
                                        value={form.name}
                                        onChange={(e) =>
                                            setForm({
                                                ...form,
                                                name: e.target.value,
                                            })
                                        }
                                        placeholder={t(
                                            'personal.projects.namePlaceholder',
                                        )}
                                        required
                                        className="border-border bg-background"
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="flex flex-col gap-2">
                                        <Label>
                                            {t('personal.fields.status')}
                                        </Label>
                                        <Select
                                            value={form.status}
                                            onValueChange={(v) =>
                                                setForm({ ...form, status: v })
                                            }
                                        >
                                            <SelectTrigger className="border-border bg-background">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {PERSONAL_PROJECT_STATUSES.map(
                                                    (status) => (
                                                        <SelectItem
                                                            key={status.value}
                                                            value={status.value}
                                                        >
                                                            {enumLabel(
                                                                t,
                                                                PROJECT_STATUS_LABEL_KEYS,
                                                                status.value,
                                                                status.label,
                                                            )}
                                                        </SelectItem>
                                                    ),
                                                )}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="flex flex-col gap-2">
                                        <Label>
                                            {t('personal.fields.color')}
                                        </Label>
                                        <Input
                                            type="color"
                                            value={form.color}
                                            onChange={(e) =>
                                                setForm({
                                                    ...form,
                                                    color: e.target.value,
                                                })
                                            }
                                            className="h-10 border-border bg-background p-1"
                                        />
                                    </div>
                                </div>
                                <div className="flex flex-col gap-2">
                                    <Label>
                                        {t('personal.fields.priority')}
                                    </Label>
                                    <Select
                                        value={form.priority}
                                        onValueChange={(v) =>
                                            setForm({ ...form, priority: v })
                                        }
                                    >
                                        <SelectTrigger className="border-border bg-background">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {PRIORITY_OPTIONS.map((option) => (
                                                <SelectItem
                                                    key={option.value}
                                                    value={option.value}
                                                >
                                                    {t(option.labelKey)}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <Button
                                    type="submit"
                                    className="bg-primary font-bold"
                                >
                                    {t('personal.common.create')}
                                </Button>
                            </form>
                        </DialogContent>
                    </Dialog>
                </div>

                <div className="flex flex-col gap-3 md:flex-row md:items-center">
                    <div className="relative max-w-sm flex-1">
                        <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder={t(
                                'personal.projects.searchPlaceholder',
                            )}
                            className="border-border bg-card pl-8"
                            value={search}
                            onChange={(e) => handleSearch(e.target.value)}
                        />
                    </div>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                variant="outline"
                                className="w-fit gap-2 border-border bg-card"
                            >
                                <ListFilter className="h-4 w-4" />
                                {t('personal.projects.statusFilter', {
                                    status: statusSummary,
                                })}
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                            align="start"
                            className="w-56 border-border bg-card"
                        >
                            <DropdownMenuLabel className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                {t('personal.projects.statusesMenu')}
                            </DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            {PERSONAL_PROJECT_STATUSES.map((status) => (
                                <DropdownMenuCheckboxItem
                                    key={status.value}
                                    checked={
                                        !showAll &&
                                        selected.includes(status.value)
                                    }
                                    onCheckedChange={() =>
                                        toggleStatus(status.value)
                                    }
                                    onSelect={(event) => event.preventDefault()}
                                >
                                    {enumLabel(
                                        t,
                                        PROJECT_STATUS_LABEL_KEYS,
                                        status.value,
                                        status.label,
                                    )}
                                </DropdownMenuCheckboxItem>
                            ))}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => navigate(['all'])}>
                                {t('personal.common.all')}
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>

                {projects.data.length === 0 ? (
                    <Card className="border-dashed border-border bg-card">
                        <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
                            <FolderKanban className="h-10 w-10 text-muted-foreground" />
                            <p className="text-muted-foreground">
                                {search
                                    ? t('personal.projects.emptySearch')
                                    : showAll
                                      ? t('personal.projects.emptyAll')
                                      : t('personal.projects.emptyFilter')}
                            </p>
                            {!showAll && (
                                <Button
                                    variant="outline"
                                    onClick={() => navigate(['all'])}
                                >
                                    {t('personal.projects.viewAll')}
                                </Button>
                            )}
                            <Button
                                onClick={() => setDialogOpen(true)}
                                className="bg-primary"
                            >
                                {t('personal.projects.createTitle')}
                            </Button>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {projects.data.map((project) => (
                            <Card
                                key={project.id}
                                className="overflow-hidden border-border bg-card transition-colors hover:border-primary/30"
                            >
                                <CardContent className="flex flex-col gap-4 p-5">
                                    <div className="flex items-start justify-between">
                                        <div className="flex gap-3">
                                            <div
                                                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-sm font-black text-foreground"
                                                style={{
                                                    backgroundColor:
                                                        project.color ||
                                                        '#EF4444',
                                                }}
                                            >
                                                {project.name
                                                    .slice(0, 2)
                                                    .toUpperCase()}
                                            </div>
                                            <div>
                                                <h3 className="leading-none font-bold">
                                                    {project.name}
                                                </h3>
                                                <p className="mt-1 text-xs text-muted-foreground">
                                                    {enumLabel(
                                                        t,
                                                        PROJECT_STATUS_LABEL_KEYS,
                                                        project.status,
                                                    )}
                                                </p>
                                            </div>
                                        </div>
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-8 w-8"
                                                >
                                                    <MoreHorizontal className="h-4 w-4" />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent
                                                align="end"
                                                className="border-border bg-card"
                                            >
                                                <DropdownMenuItem asChild>
                                                    <Link
                                                        href={`/personal/projects/${project.id}`}
                                                    >
                                                        <Eye className="mr-2 h-4 w-4" />
                                                        {t(
                                                            'personal.common.view',
                                                        )}
                                                    </Link>
                                                </DropdownMenuItem>
                                                <DropdownMenuItem asChild>
                                                    <Link
                                                        href={`/personal/projects/${project.id}/edit`}
                                                    >
                                                        <Pencil className="mr-2 h-4 w-4" />
                                                        {t('common.edit')}
                                                    </Link>
                                                </DropdownMenuItem>
                                                <DropdownMenuSeparator />
                                                <DropdownMenuItem
                                                    onClick={() =>
                                                        handleDelete(project.id)
                                                    }
                                                    className="text-destructive"
                                                >
                                                    <Trash className="mr-2 h-4 w-4" />
                                                    {t('common.delete')}
                                                </DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </div>

                                    <div className="flex flex-wrap gap-2">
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
                                            <Badge
                                                variant="secondary"
                                                className="text-[10px]"
                                            >
                                                {enumLabel(
                                                    t,
                                                    PRIORITY_LABEL_KEYS,
                                                    project.priority,
                                                )}
                                            </Badge>
                                        )}
                                        {project.budget && (
                                            <Badge
                                                variant="outline"
                                                className="text-[10px]"
                                            >
                                                ${project.budget}
                                            </Badge>
                                        )}
                                    </div>

                                    {project.tags &&
                                        project.tags.length > 0 && (
                                            <div className="flex flex-wrap gap-1">
                                                {project.tags.map((tag) => (
                                                    <Badge
                                                        key={tag}
                                                        variant="secondary"
                                                        className="text-[10px]"
                                                    >
                                                        {tag}
                                                    </Badge>
                                                ))}
                                            </div>
                                        )}

                                    <div className="flex flex-col gap-1">
                                        <div className="flex justify-between text-xs font-bold text-muted-foreground">
                                            <span>
                                                {t('personal.fields.progress')}
                                            </span>
                                            <span>{project.progress}%</span>
                                        </div>
                                        <Progress
                                            value={project.progress}
                                            className="h-1.5"
                                        />
                                        <span className="text-xs text-muted-foreground">
                                            {t('personal.common.taskCount', {
                                                count: project.tasks_count ?? 0,
                                            })}
                                        </span>
                                    </div>

                                    {(project.start_date ||
                                        project.end_date) && (
                                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                            <Calendar className="h-3 w-3" />
                                            <span>
                                                {project.start_date
                                                    ? new Date(
                                                          project.start_date,
                                                      ).toLocaleDateString(
                                                          dateLocale,
                                                      )
                                                    : '?'}{' '}
                                                —{' '}
                                                {project.end_date
                                                    ? new Date(
                                                          project.end_date,
                                                      ).toLocaleDateString(
                                                          dateLocale,
                                                      )
                                                    : '?'}
                                            </span>
                                        </div>
                                    )}

                                    <div className="flex gap-2 pt-2">
                                        <Button
                                            asChild
                                            variant="outline"
                                            size="sm"
                                            className="flex-1"
                                        >
                                            <Link
                                                href={`/personal/projects/${project.id}`}
                                            >
                                                {t('personal.common.view')}
                                            </Link>
                                        </Button>
                                        <Button
                                            asChild
                                            size="sm"
                                            className="flex-1 bg-primary"
                                        >
                                            <Link
                                                href={`/personal/tasks?project_id=${project.id}`}
                                            >
                                                {t('personal.common.tasks')}
                                            </Link>
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}
            </div>
        </>
    );
}
