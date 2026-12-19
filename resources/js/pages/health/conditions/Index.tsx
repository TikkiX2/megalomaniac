import { Head, Link, router } from '@inertiajs/react';
import { MoreHorizontal, Pencil, Plus, Search, Trash } from 'lucide-react';
import React, { useState } from 'react';
import { translateLabel } from '@/components/health/labels';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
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
import health from '@/routes/health';

const KIND_KEYS: Record<string, TranslationKey> = {
    condition: 'health.conditionKind.condition',
    diagnosis: 'health.conditionKind.diagnosis',
    allergy: 'health.conditionKind.allergy',
    surgery: 'health.conditionKind.surgery',
    family_history: 'health.conditionKind.family_history',
};

const STATUS_KEYS: Record<string, TranslationKey> = {
    suspected: 'health.conditionStatus.suspected',
    active: 'health.conditionStatus.active',
    resolved: 'health.conditionStatus.resolved',
    in_remission: 'health.conditionStatus.in_remission',
};

const SEVERITY_KEYS: Record<string, TranslationKey> = {
    mild: 'health.severity.mild',
    moderate: 'health.severity.moderate',
    severe: 'health.severity.severe',
};

const SEVERITY_CLASSES: Record<string, string> = {
    mild: 'border-border text-muted-foreground',
    moderate: 'border-primary/40 text-primary',
    severe: 'border-destructive/50 text-destructive',
};

function fullName(
    person: { first_name?: string; last_name?: string } | null,
): string {
    if (!person) return '—';
    return `${person.first_name ?? ''} ${person.last_name ?? ''}`.trim() || '—';
}

export default function ConditionsIndex({
    conditions: paginator,
    filters,
    statusOptions,
    kindOptions,
}: any) {
    const { t } = useTranslation();
    const [search, setSearch] = useState(filters.search || '');

    const applyFilter = (patch: Record<string, string>) => {
        router.get(
            health.conditions.index().url,
            { ...filters, search, ...patch },
            {
                preserveState: true,
                replace: true,
            },
        );
    };

    const remove = (id: number) => {
        if (confirm(t('health.conditions.deleteConfirm'))) {
            router.delete(health.conditions.destroy(id).url);
        }
    };

    return (
        <>
            <Head title={t('health.conditions.metaTitle')} />
            <div className="flex h-full animate-in flex-col gap-6 p-4 duration-700 fade-in md:p-6">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-foreground">
                            {t('health.conditions.title')}
                        </h1>
                        <p className="text-muted-foreground">
                            {t('health.conditions.description')}
                        </p>
                    </div>
                    <Button
                        asChild
                        className="bg-primary font-bold text-primary-foreground"
                    >
                        <Link href={health.conditions.create().url}>
                            <Plus className="mr-2 h-4 w-4" />{' '}
                            {t('health.conditions.new')}
                        </Link>
                    </Button>
                </div>

                <div className="flex flex-col gap-2 md:flex-row md:items-center">
                    <div className="relative flex-1 md:max-w-sm">
                        <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder={t('health.common.searchByName')}
                            className="border-border bg-card pl-8"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            onKeyDown={(e) =>
                                e.key === 'Enter' && applyFilter({})
                            }
                        />
                    </div>
                    <Select
                        value={filters.status || 'all'}
                        onValueChange={(value) =>
                            applyFilter({
                                status: value === 'all' ? '' : value,
                            })
                        }
                    >
                        <SelectTrigger className="border-border bg-card md:w-44">
                            <SelectValue
                                placeholder={t('health.common.status')}
                            />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">
                                {t('health.common.allStatuses')}
                            </SelectItem>
                            {statusOptions.map((value: string) => (
                                <SelectItem key={value} value={value}>
                                    {translateLabel(STATUS_KEYS, value, t)}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <Select
                        value={filters.kind || 'all'}
                        onValueChange={(value) =>
                            applyFilter({ kind: value === 'all' ? '' : value })
                        }
                    >
                        <SelectTrigger className="border-border bg-card md:w-48">
                            <SelectValue
                                placeholder={t('health.common.type')}
                            />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">
                                {t('health.common.allTypes')}
                            </SelectItem>
                            {kindOptions.map((value: string) => (
                                <SelectItem key={value} value={value}>
                                    {translateLabel(KIND_KEYS, value, t)}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>

                <div className="overflow-hidden rounded-xl border border-border bg-card">
                    <Table>
                        <TableHeader className="bg-background">
                            <TableRow className="border-border hover:bg-transparent">
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('health.common.name')}
                                </TableHead>
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('health.common.type')}
                                </TableHead>
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('health.common.status')}
                                </TableHead>
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('health.common.person')}
                                </TableHead>
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('health.common.professional')}
                                </TableHead>
                                <TableHead className="w-[80px]" />
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {paginator.data.length === 0 ? (
                                <TableRow className="border-border hover:bg-transparent">
                                    <TableCell
                                        colSpan={6}
                                        className="h-24 text-center text-muted-foreground italic"
                                    >
                                        {t('health.conditions.empty')}
                                    </TableCell>
                                </TableRow>
                            ) : (
                                paginator.data.map((condition: any) => (
                                    <TableRow
                                        key={condition.id}
                                        className="border-border hover:bg-foreground/5"
                                    >
                                        <TableCell>
                                            <span className="font-bold text-foreground">
                                                {condition.name}
                                            </span>
                                            {condition.severity && (
                                                <Badge
                                                    variant="outline"
                                                    className={`ml-2 text-[10px] font-black uppercase ${SEVERITY_CLASSES[condition.severity] ?? 'border-border text-muted-foreground'}`}
                                                >
                                                    {translateLabel(
                                                        SEVERITY_KEYS,
                                                        condition.severity,
                                                        t,
                                                    )}
                                                </Badge>
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            <Badge
                                                variant="outline"
                                                className="border-primary/30 text-[10px] font-black text-primary uppercase"
                                            >
                                                {translateLabel(
                                                    KIND_KEYS,
                                                    condition.kind,
                                                    t,
                                                )}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-foreground/80">
                                            {translateLabel(
                                                STATUS_KEYS,
                                                condition.status,
                                                t,
                                            )}
                                        </TableCell>
                                        <TableCell className="text-foreground/80">
                                            {fullName(condition.person)}
                                        </TableCell>
                                        <TableCell className="text-foreground/80">
                                            {condition.provider?.name ?? '—'}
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
                                                    <DropdownMenuLabel className="text-[10px] font-black text-muted-foreground uppercase">
                                                        {t(
                                                            'health.common.actions',
                                                        )}
                                                    </DropdownMenuLabel>
                                                    <DropdownMenuItem
                                                        asChild
                                                        className="focus:bg-secondary focus:text-foreground"
                                                    >
                                                        <Link
                                                            href={
                                                                health.conditions.edit(
                                                                    condition.id,
                                                                ).url
                                                            }
                                                        >
                                                            <Pencil className="mr-2 h-4 w-4" />{' '}
                                                            {t(
                                                                'health.common.edit',
                                                            )}
                                                        </Link>
                                                    </DropdownMenuItem>
                                                    <DropdownMenuSeparator className="bg-border" />
                                                    <DropdownMenuItem
                                                        className="text-destructive focus:bg-destructive/20"
                                                        onClick={() =>
                                                            remove(condition.id)
                                                        }
                                                    >
                                                        <Trash className="mr-2 h-4 w-4" />{' '}
                                                        {t(
                                                            'health.common.delete',
                                                        )}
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

                {(paginator.prev_page_url || paginator.next_page_url) && (
                    <div className="flex items-center justify-end gap-2">
                        <Button
                            variant="outline"
                            disabled={!paginator.prev_page_url}
                            asChild={!!paginator.prev_page_url}
                        >
                            {paginator.prev_page_url ? (
                                <Link href={paginator.prev_page_url}>
                                    {t('health.common.previous')}
                                </Link>
                            ) : (
                                <span>{t('health.common.previous')}</span>
                            )}
                        </Button>
                        <span className="text-xs text-muted-foreground">
                            {t('health.common.pageOf', {
                                current: paginator.current_page,
                                total: paginator.last_page,
                            })}
                        </span>
                        <Button
                            variant="outline"
                            disabled={!paginator.next_page_url}
                            asChild={!!paginator.next_page_url}
                        >
                            {paginator.next_page_url ? (
                                <Link href={paginator.next_page_url}>
                                    {t('health.common.next')}
                                </Link>
                            ) : (
                                <span>{t('health.common.next')}</span>
                            )}
                        </Button>
                    </div>
                )}
            </div>
        </>
    );
}
