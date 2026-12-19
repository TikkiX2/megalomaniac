import { Head, Link, router, useForm } from '@inertiajs/react';
import { MoreHorizontal, Pencil, Plus, Search, Trash } from 'lucide-react';
import React, { useState } from 'react';
import { translateLabel } from '@/components/health/labels';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { Textarea } from '@/components/ui/textarea';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import health from '@/routes/health';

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

function formatDateTime(
    value: string | null | undefined,
    intlLocale: string,
): string {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleString(intlLocale, {
        dateStyle: 'short',
        timeStyle: 'short',
    });
}

function localDateTimeInput(date: Date = new Date()): string {
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16);
}

function blankForm() {
    return {
        symptom: '',
        severity: 'mild',
        occurred_at: localDateTimeInput(),
        person_id: '',
        notes: '',
    };
}

export default function SymptomsIndex({
    symptoms: paginator,
    filters,
    severityOptions,
    people,
}: any) {
    const { t, locale } = useTranslation();
    const intlLocale = locale === 'en' ? 'en-US' : 'es-AR';
    const [search, setSearch] = useState(filters.search || '');
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editing, setEditing] = useState<any | null>(null);

    const form = useForm(blankForm());

    const applyFilter = (patch: Record<string, string>) => {
        router.get(
            health.symptoms.index().url,
            { ...filters, search, ...patch },
            {
                preserveState: true,
                replace: true,
            },
        );
    };

    const openCreate = () => {
        setEditing(null);
        form.setData(blankForm());
        form.clearErrors();
        setDialogOpen(true);
    };

    const openEdit = (symptom: any) => {
        setEditing(symptom);
        form.setData({
            symptom: symptom.symptom ?? '',
            severity: symptom.severity ?? 'mild',
            occurred_at: localDateTimeInput(new Date(symptom.occurred_at)),
            person_id: symptom.person_id ?? '',
            notes: symptom.notes ?? '',
        });
        form.clearErrors();
        setDialogOpen(true);
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        const options = {
            preserveScroll: true,
            onSuccess: () => {
                setDialogOpen(false);
                setEditing(null);
            },
        };

        form.transform((data) => ({
            ...data,
            occurred_at: data.occurred_at
                ? new Date(data.occurred_at).toISOString()
                : data.occurred_at,
        }));

        if (editing) {
            form.put(health.symptoms.update(editing.id).url, options);
        } else {
            form.post(health.symptoms.store().url, options);
        }
    };

    const remove = (id: number) => {
        if (confirm(t('health.symptoms.deleteConfirm'))) {
            router.delete(health.symptoms.destroy(id).url);
        }
    };

    return (
        <>
            <Head title={t('health.symptoms.metaTitle')} />
            <div className="flex h-full animate-in flex-col gap-6 p-4 duration-700 fade-in md:p-6">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-foreground">
                            {t('health.symptoms.title')}
                        </h1>
                        <p className="text-muted-foreground">
                            {t('health.symptoms.description')}
                        </p>
                    </div>
                    <Button
                        className="bg-primary font-bold text-primary-foreground"
                        onClick={openCreate}
                    >
                        <Plus className="mr-2 h-4 w-4" />{' '}
                        {t('health.symptoms.new')}
                    </Button>
                </div>

                <div className="flex flex-col gap-2 md:flex-row md:items-center">
                    <div className="relative flex-1 md:max-w-sm">
                        <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder={t('health.symptoms.searchPlaceholder')}
                            className="border-border bg-card pl-8"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            onKeyDown={(e) =>
                                e.key === 'Enter' && applyFilter({})
                            }
                        />
                    </div>
                    <Select
                        value={filters.severity || 'all'}
                        onValueChange={(value) =>
                            applyFilter({
                                severity: value === 'all' ? '' : value,
                            })
                        }
                    >
                        <SelectTrigger className="border-border bg-card md:w-44">
                            <SelectValue
                                placeholder={t('health.common.severity')}
                            />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">
                                {t('health.common.allSeverity')}
                            </SelectItem>
                            {severityOptions.map((value: string) => (
                                <SelectItem key={value} value={value}>
                                    {translateLabel(SEVERITY_KEYS, value, t)}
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
                                    {t('health.common.date')}
                                </TableHead>
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('health.symptoms.colSymptom')}
                                </TableHead>
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('health.common.severity')}
                                </TableHead>
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('health.common.person')}
                                </TableHead>
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('health.common.notes')}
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
                                        {t('health.symptoms.empty')}
                                    </TableCell>
                                </TableRow>
                            ) : (
                                paginator.data.map((symptom: any) => (
                                    <TableRow
                                        key={symptom.id}
                                        className="border-border hover:bg-foreground/5"
                                    >
                                        <TableCell className="text-foreground/80">
                                            {formatDateTime(
                                                symptom.occurred_at,
                                                intlLocale,
                                            )}
                                        </TableCell>
                                        <TableCell className="font-bold text-foreground">
                                            {symptom.symptom}
                                        </TableCell>
                                        <TableCell>
                                            <Badge
                                                variant="outline"
                                                className={`text-[10px] font-black uppercase ${SEVERITY_CLASSES[symptom.severity] ?? 'border-border text-muted-foreground'}`}
                                            >
                                                {translateLabel(
                                                    SEVERITY_KEYS,
                                                    symptom.severity,
                                                    t,
                                                )}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-foreground/80">
                                            {fullName(symptom.person)}
                                        </TableCell>
                                        <TableCell className="max-w-[220px] truncate text-muted-foreground">
                                            {symptom.notes || '—'}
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
                                                        className="focus:bg-secondary focus:text-foreground"
                                                        onClick={() =>
                                                            openEdit(symptom)
                                                        }
                                                    >
                                                        <Pencil className="mr-2 h-4 w-4" />{' '}
                                                        {t(
                                                            'health.common.edit',
                                                        )}
                                                    </DropdownMenuItem>
                                                    <DropdownMenuSeparator className="bg-border" />
                                                    <DropdownMenuItem
                                                        className="text-destructive focus:bg-destructive/20"
                                                        onClick={() =>
                                                            remove(symptom.id)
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

                <Dialog
                    open={dialogOpen}
                    onOpenChange={(open) => {
                        setDialogOpen(open);
                        if (!open) setEditing(null);
                    }}
                >
                    <DialogContent className="border-border bg-card text-foreground sm:max-w-lg">
                        <DialogHeader>
                            <DialogTitle>
                                {editing
                                    ? t('health.symptoms.editTitle')
                                    : t('health.symptoms.newTitle')}
                            </DialogTitle>
                            <DialogDescription className="text-muted-foreground">
                                {editing
                                    ? t('health.symptoms.editDescription')
                                    : t('health.symptoms.newDescription')}
                            </DialogDescription>
                        </DialogHeader>
                        <form onSubmit={submit} className="grid gap-4">
                            <div className="grid gap-2">
                                <Label htmlFor="symptom">
                                    {t('health.symptoms.symptomLabel')}
                                </Label>
                                <Input
                                    id="symptom"
                                    value={form.data.symptom}
                                    onChange={(e) =>
                                        form.setData('symptom', e.target.value)
                                    }
                                    placeholder={t(
                                        'health.symptoms.symptomPlaceholder',
                                    )}
                                    className="border-border bg-background"
                                />
                                {form.errors.symptom && (
                                    <p className="text-xs text-destructive">
                                        {form.errors.symptom}
                                    </p>
                                )}
                            </div>
                            <div className="grid gap-4 md:grid-cols-2">
                                <div className="grid gap-2">
                                    <Label>{t('health.common.severity')}</Label>
                                    <Select
                                        value={form.data.severity}
                                        onValueChange={(value) =>
                                            form.setData('severity', value)
                                        }
                                    >
                                        <SelectTrigger className="border-border bg-background">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent className="border-border bg-card text-foreground">
                                            {severityOptions.map(
                                                (value: string) => (
                                                    <SelectItem
                                                        key={value}
                                                        value={value}
                                                    >
                                                        {translateLabel(
                                                            SEVERITY_KEYS,
                                                            value,
                                                            t,
                                                        )}
                                                    </SelectItem>
                                                ),
                                            )}
                                        </SelectContent>
                                    </Select>
                                    {form.errors.severity && (
                                        <p className="text-xs text-destructive">
                                            {form.errors.severity}
                                        </p>
                                    )}
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="occurred_at">
                                        {t('health.common.dateTime')}
                                    </Label>
                                    <Input
                                        id="occurred_at"
                                        type="datetime-local"
                                        value={form.data.occurred_at}
                                        onChange={(e) =>
                                            form.setData(
                                                'occurred_at',
                                                e.target.value,
                                            )
                                        }
                                        className="border-border bg-background"
                                    />
                                    {form.errors.occurred_at && (
                                        <p className="text-xs text-destructive">
                                            {form.errors.occurred_at}
                                        </p>
                                    )}
                                </div>
                            </div>
                            <div className="grid gap-2">
                                <Label>{t('health.common.person')}</Label>
                                <Select
                                    value={
                                        form.data.person_id === ''
                                            ? 'none'
                                            : String(form.data.person_id)
                                    }
                                    onValueChange={(value) =>
                                        form.setData(
                                            'person_id',
                                            value === 'none' ? '' : value,
                                        )
                                    }
                                >
                                    <SelectTrigger className="border-border bg-background">
                                        <SelectValue
                                            placeholder={t(
                                                'health.common.forMe',
                                            )}
                                        />
                                    </SelectTrigger>
                                    <SelectContent className="border-border bg-card text-foreground">
                                        <SelectItem value="none">
                                            {t('health.common.forMe')}
                                        </SelectItem>
                                        {people.map((person: any) => (
                                            <SelectItem
                                                key={person.id}
                                                value={String(person.id)}
                                            >
                                                {`${person.first_name ?? ''} ${person.last_name ?? ''}`.trim()}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {form.errors.person_id && (
                                    <p className="text-xs text-destructive">
                                        {form.errors.person_id}
                                    </p>
                                )}
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="notes">
                                    {t('health.common.notes')}
                                </Label>
                                <Textarea
                                    id="notes"
                                    value={form.data.notes}
                                    onChange={(e) =>
                                        form.setData('notes', e.target.value)
                                    }
                                    className="border-border bg-background"
                                />
                                {form.errors.notes && (
                                    <p className="text-xs text-destructive">
                                        {form.errors.notes}
                                    </p>
                                )}
                            </div>
                            <DialogFooter>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setDialogOpen(false)}
                                >
                                    {t('health.common.cancel')}
                                </Button>
                                <Button
                                    type="submit"
                                    disabled={form.processing}
                                    className="bg-primary font-bold text-primary-foreground"
                                >
                                    {form.processing
                                        ? t('health.common.saving')
                                        : editing
                                          ? t('health.common.saveChanges')
                                          : t('health.symptoms.registerSubmit')}
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>
            </div>
        </>
    );
}
