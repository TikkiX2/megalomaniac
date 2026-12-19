import { Head, Link, router } from '@inertiajs/react';
import {
    Plus,
    Search,
    MoreHorizontal,
    Eye,
    Pencil,
    Trash,
    ArrowRight,
} from 'lucide-react';
import React, { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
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

export default function ProjectsIndex({ projects, filters }: any) {
    const { t, locale } = useTranslation();
    const dateLocale = locale === 'en' ? 'en-US' : 'es-ES';
    const [search, setSearch] = useState(filters.search || '');
    const [status, setStatus] = useState(filters.status || '');

    const handleSearch = (value: string) => {
        setSearch(value);
        router.get(
            freelance.projects.index().url,
            { search: value, status },
            { preserveState: true, replace: true },
        );
    };

    const handleDelete = (id: number) => {
        if (confirm(t('freelance.projects.deleteConfirm'))) {
            router.delete(freelance.projects.destroy(id).url);
        }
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
            <Head title={t('freelance.projects.title')} />

            <div className="flex h-full animate-in flex-col gap-6 p-4 duration-700 fade-in md:p-6">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-foreground">
                            {t('freelance.projects.title')}
                        </h1>
                        <p className="text-muted-foreground">
                            {t('freelance.projects.subtitle')}
                        </p>
                    </div>
                    <Button
                        asChild
                        className="bg-primary font-bold text-primary-foreground"
                    >
                        <Link href={freelance.projects.create().url}>
                            <Plus className="mr-2 h-4 w-4" />{' '}
                            {t('freelance.projects.new')}
                        </Link>
                    </Button>
                </div>

                <div className="flex flex-col items-center gap-4 md:flex-row">
                    <div className="relative flex-1 md:max-w-sm">
                        <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder={t(
                                'freelance.projects.searchPlaceholder',
                            )}
                            className="border-border bg-card pl-8"
                            value={search}
                            onChange={(e) => handleSearch(e.target.value)}
                        />
                    </div>
                </div>

                <div className="overflow-hidden rounded-xl border border-border bg-card">
                    <Table>
                        <TableHeader className="bg-background">
                            <TableRow className="border-border hover:bg-transparent">
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('freelance.projects.table.project')}
                                </TableHead>
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('freelance.projects.table.client')}
                                </TableHead>
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('freelance.projects.table.status')}
                                </TableHead>
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('freelance.projects.table.budget')}
                                </TableHead>
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('freelance.projects.table.deadline')}
                                </TableHead>
                                <TableHead className="w-[80px]"></TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {projects.data.length === 0 ? (
                                <TableRow className="border-border hover:bg-transparent">
                                    <TableCell
                                        colSpan={6}
                                        className="h-24 text-center text-muted-foreground italic"
                                    >
                                        {t('freelance.projects.empty')}
                                    </TableCell>
                                </TableRow>
                            ) : (
                                projects.data.map((project: any) => (
                                    <TableRow
                                        key={project.id}
                                        className="border-border hover:bg-foreground/5"
                                    >
                                        <TableCell>
                                            <div className="flex flex-col">
                                                <span className="font-bold text-foreground">
                                                    {project.name}
                                                </span>
                                                <span className="text-[10px] text-muted-foreground uppercase">
                                                    {project.area} /{' '}
                                                    {project.module}
                                                </span>
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-foreground/80">
                                            {project.client?.name}
                                        </TableCell>
                                        <TableCell>
                                            {getStatusBadge(project.status)}
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex w-32 flex-col gap-1">
                                                <div className="flex justify-between text-[10px] font-bold">
                                                    <span className="text-muted-foreground">
                                                        {
                                                            project.currency
                                                                ?.symbol
                                                        }
                                                        {Number(
                                                            project.paid_amount,
                                                        ).toLocaleString(
                                                            dateLocale,
                                                        )}
                                                    </span>
                                                    <span className="text-foreground/60">
                                                        /{' '}
                                                        {
                                                            project.currency
                                                                ?.symbol
                                                        }
                                                        {Number(
                                                            project.total_amount,
                                                        ).toLocaleString(
                                                            dateLocale,
                                                        )}
                                                    </span>
                                                </div>
                                                <Progress
                                                    value={
                                                        (project.paid_amount /
                                                            project.total_amount) *
                                                        100
                                                    }
                                                    className="h-1"
                                                />
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-sm text-foreground/80">
                                            {project.deadline
                                                ? new Date(
                                                      project.deadline,
                                                  ).toLocaleDateString(
                                                      dateLocale,
                                                  )
                                                : '-'}
                                        </TableCell>
                                        <TableCell>
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button
                                                        variant="ghost"
                                                        className="h-8 w-8 p-0 text-foreground hover:bg-foreground/10"
                                                    >
                                                        <MoreHorizontal className="h-4 w-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent
                                                    align="end"
                                                    className="border-border bg-card text-foreground"
                                                >
                                                    <DropdownMenuItem
                                                        asChild
                                                        className="focus:bg-muted focus:text-foreground"
                                                    >
                                                        <Link
                                                            href={
                                                                freelance.projects.show(
                                                                    project.id,
                                                                ).url
                                                            }
                                                        >
                                                            <Eye className="mr-2 h-4 w-4" />{' '}
                                                            {t(
                                                                'freelance.projects.viewDetails',
                                                            )}
                                                        </Link>
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        asChild
                                                        className="focus:bg-muted focus:text-foreground"
                                                    >
                                                        <Link
                                                            href={
                                                                freelance.projects.edit(
                                                                    project.id,
                                                                ).url
                                                            }
                                                        >
                                                            <Pencil className="mr-2 h-4 w-4" />{' '}
                                                            {t('common.edit')}
                                                        </Link>
                                                    </DropdownMenuItem>
                                                    <DropdownMenuSeparator className="bg-muted" />
                                                    <DropdownMenuItem
                                                        className="text-rose-400 focus:bg-rose-500/20 focus:text-rose-400"
                                                        onClick={() =>
                                                            handleDelete(
                                                                project.id,
                                                            )
                                                        }
                                                    >
                                                        <Trash className="mr-2 h-4 w-4" />{' '}
                                                        {t('common.delete')}
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>
            </div>
        </>
    );
}
