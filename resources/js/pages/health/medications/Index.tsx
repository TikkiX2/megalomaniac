import { Head, Link, router } from '@inertiajs/react';
import {
    MoreHorizontal,
    Pencil,
    Pill,
    Plus,
    Search,
    Trash,
} from 'lucide-react';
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
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import health from '@/routes/health';

const INTAKE_STATUS_KEYS: Record<string, TranslationKey> = {
    taken: 'health.intakeStatus.taken',
    skipped: 'health.intakeStatus.skipped',
};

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

function localDateTimeInput(date: Date): string {
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16);
}

function doseLabel(medication: any): string {
    return (
        [medication.dose_amount, medication.dose_unit]
            .filter(Boolean)
            .join(' ') || '—'
    );
}

export default function MedicationsIndex({
    medications: paginator,
    filters,
    statusOptions,
}: any) {
    const { t, locale } = useTranslation();
    const intlLocale = locale === 'en' ? 'en-US' : 'es-AR';
    const [search, setSearch] = useState(filters.search || '');
    const [intakeMedication, setIntakeMedication] = useState<any | null>(null);
    const [intakeDate, setIntakeDate] = useState('');
    const [intakeStatus, setIntakeStatus] = useState('taken');
    const [processingIntake, setProcessingIntake] = useState(false);

    const applyFilter = (patch: Record<string, string>) => {
        router.get(
            health.medications.index().url,
            { ...filters, search, ...patch },
            {
                preserveState: true,
                replace: true,
            },
        );
    };

    const remove = (id: number) => {
        if (confirm(t('health.medications.deleteConfirm'))) {
            router.delete(health.medications.destroy(id).url);
        }
    };

    const removeIntake = (medication: any) => {
        if (!medication.last_intake_id) return;
        if (
            confirm(
                t('health.medications.deleteLastIntakeConfirm', {
                    name: medication.name,
                }),
            )
        ) {
            router.delete(
                health.medications.intakes.destroy({
                    medication: medication.id,
                    intake: medication.last_intake_id,
                }).url,
            );
        }
    };

    const openIntakeDialog = (medication: any) => {
        setIntakeMedication(medication);
        setIntakeStatus('taken');
        setIntakeDate(localDateTimeInput(new Date()));
    };

    const submitIntake = (e: React.FormEvent) => {
        e.preventDefault();
        if (!intakeMedication) return;

        router.post(
            health.medications.intakes.store(intakeMedication.id).url,
            {
                taken_at: intakeDate
                    ? new Date(intakeDate).toISOString()
                    : intakeDate,
                status: intakeStatus,
            },
            {
                preserveScroll: true,
                onStart: () => setProcessingIntake(true),
                onFinish: () => setProcessingIntake(false),
                onSuccess: () => setIntakeMedication(null),
            },
        );
    };

    return (
        <>
            <Head title={t('health.medications.metaTitle')} />
            <div className="flex h-full animate-in flex-col gap-6 p-4 duration-700 fade-in md:p-6">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-foreground">
                            {t('health.medications.title')}
                        </h1>
                        <p className="text-muted-foreground">
                            {t('health.medications.description')}
                        </p>
                    </div>
                    <Button
                        asChild
                        className="bg-primary font-bold text-primary-foreground"
                    >
                        <Link href={health.medications.create().url}>
                            <Plus className="mr-2 h-4 w-4" />{' '}
                            {t('health.medications.new')}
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
                        value={filters.active || 'all'}
                        onValueChange={(value) =>
                            applyFilter({
                                active: value === 'all' ? '' : value,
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
                            <SelectItem value="1">
                                {t('health.medications.statusActive')}
                            </SelectItem>
                            <SelectItem value="0">
                                {t('health.medications.statusInactive')}
                            </SelectItem>
                        </SelectContent>
                    </Select>
                </div>

                <div className="overflow-hidden rounded-xl border border-border bg-card">
                    <Table>
                        <TableHeader className="bg-background">
                            <TableRow className="border-border hover:bg-transparent">
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('health.medications.colMedication')}
                                </TableHead>
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('health.medications.colDose')}
                                </TableHead>
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('health.common.condition')}
                                </TableHead>
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('health.medications.colIntakes')}
                                </TableHead>
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('health.medications.colLastIntake')}
                                </TableHead>
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('health.common.status')}
                                </TableHead>
                                <TableHead className="w-[80px]" />
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {paginator.data.length === 0 ? (
                                <TableRow className="border-border hover:bg-transparent">
                                    <TableCell
                                        colSpan={7}
                                        className="h-24 text-center text-muted-foreground italic"
                                    >
                                        {t('health.medications.empty')}
                                    </TableCell>
                                </TableRow>
                            ) : (
                                paginator.data.map((medication: any) => (
                                    <TableRow
                                        key={medication.id}
                                        className="border-border hover:bg-foreground/5"
                                    >
                                        <TableCell>
                                            <span className="font-bold text-foreground">
                                                {medication.name}
                                            </span>
                                            {medication.frequency_text && (
                                                <span className="block text-xs text-muted-foreground">
                                                    {medication.frequency_text}
                                                </span>
                                            )}
                                        </TableCell>
                                        <TableCell className="text-foreground/80">
                                            {doseLabel(medication)}
                                        </TableCell>
                                        <TableCell className="text-foreground/80">
                                            {medication.condition?.name ?? '—'}
                                        </TableCell>
                                        <TableCell className="text-foreground/80">
                                            {medication.intakes_count}
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex items-center gap-1">
                                                <span className="text-foreground/80">
                                                    {formatDateTime(
                                                        medication.intakes_max_taken_at,
                                                        intlLocale,
                                                    )}
                                                </span>
                                                {medication.last_intake_id && (
                                                    <Button
                                                        variant="ghost"
                                                        className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive"
                                                        title={t(
                                                            'health.medications.deleteLastIntakeTitle',
                                                        )}
                                                        onClick={() =>
                                                            removeIntake(
                                                                medication,
                                                            )
                                                        }
                                                    >
                                                        <Trash className="h-3 w-3" />
                                                    </Button>
                                                )}
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <Badge
                                                variant="outline"
                                                className={`text-[10px] font-black uppercase ${medication.is_active ? 'border-primary/40 text-primary' : 'border-border text-muted-foreground'}`}
                                            >
                                                {medication.is_active
                                                    ? t('health.common.active')
                                                    : t(
                                                          'health.common.inactive',
                                                      )}
                                            </Badge>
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
                                                            openIntakeDialog(
                                                                medication,
                                                            )
                                                        }
                                                    >
                                                        <Pill className="mr-2 h-4 w-4" />{' '}
                                                        {t(
                                                            'health.medications.registerIntake',
                                                        )}
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        asChild
                                                        className="focus:bg-secondary focus:text-foreground"
                                                    >
                                                        <Link
                                                            href={
                                                                health.medications.edit(
                                                                    medication.id,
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
                                                            remove(
                                                                medication.id,
                                                            )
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
                    open={!!intakeMedication}
                    onOpenChange={(open) => !open && setIntakeMedication(null)}
                >
                    <DialogContent className="border-border bg-card text-foreground sm:max-w-md">
                        <DialogHeader>
                            <DialogTitle>
                                {t('health.medications.registerIntake')}
                            </DialogTitle>
                            <DialogDescription className="text-muted-foreground">
                                {intakeMedication
                                    ? t(
                                          'health.medications.intakeDialogDescription',
                                          { name: intakeMedication.name },
                                      )
                                    : ''}
                            </DialogDescription>
                        </DialogHeader>
                        <form onSubmit={submitIntake} className="grid gap-4">
                            <div className="grid gap-2">
                                <Label htmlFor="taken_at">
                                    {t('health.common.dateTime')}
                                </Label>
                                <Input
                                    id="taken_at"
                                    type="datetime-local"
                                    value={intakeDate}
                                    onChange={(e) =>
                                        setIntakeDate(e.target.value)
                                    }
                                    required
                                    className="border-border bg-background"
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label>{t('health.common.status')}</Label>
                                <Select
                                    value={intakeStatus}
                                    onValueChange={setIntakeStatus}
                                >
                                    <SelectTrigger className="border-border bg-background">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="border-border bg-card text-foreground">
                                        {statusOptions.map((value: string) => (
                                            <SelectItem
                                                key={value}
                                                value={value}
                                            >
                                                {translateLabel(
                                                    INTAKE_STATUS_KEYS,
                                                    value,
                                                    t,
                                                )}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <DialogFooter>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setIntakeMedication(null)}
                                >
                                    {t('health.common.cancel')}
                                </Button>
                                <Button
                                    type="submit"
                                    disabled={processingIntake}
                                    className="bg-primary font-bold text-primary-foreground"
                                >
                                    {processingIntake
                                        ? t('health.common.saving')
                                        : t(
                                              'health.medications.registerIntake',
                                          )}
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>
            </div>
        </>
    );
}
