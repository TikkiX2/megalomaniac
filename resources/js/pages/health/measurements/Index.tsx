import { Head, Link, router, useForm } from '@inertiajs/react';
import { Activity, MoreHorizontal, Pencil, Plus, Trash } from 'lucide-react';
import React, { useState } from 'react';
import { translateLabel } from '@/components/health/labels';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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

const TYPE_KEYS: Record<string, TranslationKey> = {
    weight: 'health.measurementType.weight',
    blood_pressure: 'health.measurementType.blood_pressure',
    heart_rate: 'health.measurementType.heart_rate',
    glucose: 'health.measurementType.glucose',
    temperature: 'health.measurementType.temperature',
    oxygen_saturation: 'health.measurementType.oxygen_saturation',
    waist: 'health.measurementType.waist',
};

interface ChartPoint {
    date: string;
    value: number;
}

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

function formatValue(measurement: any): string {
    const value = Number(measurement.value);
    if (
        measurement.type === 'blood_pressure' &&
        measurement.secondary_value != null
    ) {
        return `${value}/${Number(measurement.secondary_value)} ${measurement.unit}`;
    }
    return `${value} ${measurement.unit}`;
}

function EvolutionChart({
    points,
    label,
}: {
    points: ChartPoint[];
    label: string;
}) {
    const { t } = useTranslation();
    if (points.length === 0) {
        return (
            <div className="flex h-44 items-center justify-center text-sm text-muted-foreground italic">
                {t('health.measurements.noChartData', {
                    type: label.toLowerCase(),
                })}
            </div>
        );
    }

    const width = 600;
    const height = 180;
    const padding = 18;
    const values = points.map((point) => Number(point.value));
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    const innerHeight = height - padding * 2;
    const step =
        values.length > 1 ? (width - padding * 2) / (values.length - 1) : 0;
    const coords = values.map((value, index) => ({
        x: values.length > 1 ? padding + index * step : width / 2,
        y: height - padding - ((value - min) / span) * innerHeight,
    }));
    const polyline = coords
        .map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`)
        .join(' ');
    const last = points[points.length - 1];

    return (
        <div className="flex w-full flex-col gap-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>
                    {t('health.measurements.chartMax', {
                        value: max.toFixed(2),
                    })}
                </span>
                <span>
                    {points.length === 1
                        ? t('health.measurements.chartPointsOne', {
                              count: points.length,
                              date: last.date,
                          })
                        : t('health.measurements.chartPointsOther', {
                              count: points.length,
                              date: last.date,
                          })}
                </span>
                <span>
                    {t('health.measurements.chartMin', {
                        value: min.toFixed(2),
                    })}
                </span>
            </div>
            <svg
                viewBox={`0 0 ${width} ${height}`}
                className="h-44 w-full"
                preserveAspectRatio="none"
                role="img"
                aria-label={t('health.measurements.chartAria', { type: label })}
            >
                <line
                    x1={padding}
                    y1={padding}
                    x2={width - padding}
                    y2={padding}
                    className="stroke-border"
                    strokeDasharray="6 6"
                    strokeWidth="1"
                />
                <line
                    x1={padding}
                    y1={height - padding}
                    x2={width - padding}
                    y2={height - padding}
                    className="stroke-border"
                    strokeDasharray="6 6"
                    strokeWidth="1"
                />
                {values.length > 1 && (
                    <polyline
                        points={polyline}
                        fill="none"
                        className="stroke-primary"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        vectorEffect="non-scaling-stroke"
                    />
                )}
                {coords.map((point, index) => (
                    <circle
                        key={index}
                        cx={point.x}
                        cy={point.y}
                        r={values.length > 1 ? 3 : 5}
                        className="fill-primary"
                    />
                ))}
            </svg>
        </div>
    );
}

function blankForm() {
    return {
        type: 'weight',
        value: '',
        secondary_value: '',
        unit: 'kg',
        measured_at: localDateTimeInput(),
        person_id: '',
        notes: '',
    };
}

export default function MeasurementsIndex({
    measurements: paginator,
    chart,
    filters,
    typeOptions,
    unitSuggestions,
    people,
}: any) {
    const { t, locale } = useTranslation();
    const intlLocale = locale === 'en' ? 'en-US' : 'es-AR';
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editing, setEditing] = useState<any | null>(null);

    const currentType = typeOptions.includes(filters.type)
        ? filters.type
        : undefined;
    const selectedType = currentType || 'all';
    const chartType = currentType || 'weight';
    const chartLabel = translateLabel(TYPE_KEYS, chartType, t);

    const form = useForm(blankForm());

    const applyFilter = (type: string) => {
        router.get(
            health.measurements.index().url,
            { ...filters, type: type === 'all' ? '' : type },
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

    const openEdit = (measurement: any) => {
        setEditing(measurement);
        form.setData({
            type: measurement.type,
            value: String(Number(measurement.value)),
            secondary_value:
                measurement.secondary_value != null
                    ? String(Number(measurement.secondary_value))
                    : '',
            unit: measurement.unit ?? '',
            measured_at: localDateTimeInput(new Date(measurement.measured_at)),
            person_id: measurement.person_id ?? '',
            notes: measurement.notes ?? '',
        });
        form.clearErrors();
        setDialogOpen(true);
    };

    const changeType = (type: string) => {
        const suggestions = (unitSuggestions ?? {}) as Record<string, string>;
        const previousSuggestion = suggestions[form.data.type];
        const nextSuggestion = suggestions[type] ?? '';

        form.setData({
            ...form.data,
            type,
            unit:
                !form.data.unit || form.data.unit === previousSuggestion
                    ? nextSuggestion
                    : form.data.unit,
            secondary_value:
                type === 'blood_pressure' ? form.data.secondary_value : '',
        });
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
            measured_at: data.measured_at
                ? new Date(data.measured_at).toISOString()
                : data.measured_at,
        }));

        if (editing) {
            form.put(health.measurements.update(editing.id).url, options);
        } else {
            form.post(health.measurements.store().url, options);
        }
    };

    const remove = (id: number) => {
        if (confirm(t('health.measurements.deleteConfirm'))) {
            router.delete(health.measurements.destroy(id).url);
        }
    };

    return (
        <>
            <Head title={t('health.measurements.metaTitle')} />
            <div className="flex h-full animate-in flex-col gap-6 p-4 duration-700 fade-in md:p-6">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-foreground">
                            {t('health.measurements.title')}
                        </h1>
                        <p className="text-muted-foreground">
                            {t('health.measurements.description')}
                        </p>
                    </div>
                    <Button
                        className="bg-primary font-bold text-primary-foreground"
                        onClick={openCreate}
                    >
                        <Plus className="mr-2 h-4 w-4" />{' '}
                        {t('health.measurements.new')}
                    </Button>
                </div>

                <Card className="border-border bg-card">
                    <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                        <CardTitle className="flex items-center gap-2 text-foreground">
                            <Activity className="h-4 w-4 text-primary" />
                            {t('health.measurements.chartTitle', {
                                type: chartLabel,
                            })}
                        </CardTitle>
                        <Select
                            value={selectedType}
                            onValueChange={applyFilter}
                        >
                            <SelectTrigger className="border-border bg-background md:w-56">
                                <SelectValue
                                    placeholder={t('health.common.type')}
                                />
                            </SelectTrigger>
                            <SelectContent className="border-border bg-card text-foreground">
                                <SelectItem value="all">
                                    {t('health.measurements.allTypes')}
                                </SelectItem>
                                {typeOptions.map((value: string) => (
                                    <SelectItem key={value} value={value}>
                                        {translateLabel(TYPE_KEYS, value, t)}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </CardHeader>
                    <CardContent>
                        <EvolutionChart
                            points={chart ?? []}
                            label={chartLabel}
                        />
                    </CardContent>
                </Card>

                <div className="overflow-hidden rounded-xl border border-border bg-card">
                    <Table>
                        <TableHeader className="bg-background">
                            <TableRow className="border-border hover:bg-transparent">
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('health.common.date')}
                                </TableHead>
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('health.common.type')}
                                </TableHead>
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('health.measurements.colValue')}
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
                                        {t('health.measurements.empty')}
                                    </TableCell>
                                </TableRow>
                            ) : (
                                paginator.data.map((measurement: any) => (
                                    <TableRow
                                        key={measurement.id}
                                        className="border-border hover:bg-foreground/5"
                                    >
                                        <TableCell className="text-foreground/80">
                                            {formatDateTime(
                                                measurement.measured_at,
                                                intlLocale,
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            <Badge
                                                variant="outline"
                                                className="border-primary/30 text-[10px] font-black text-primary uppercase"
                                            >
                                                {translateLabel(
                                                    TYPE_KEYS,
                                                    measurement.type,
                                                    t,
                                                )}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="font-bold text-foreground">
                                            {formatValue(measurement)}
                                        </TableCell>
                                        <TableCell className="text-foreground/80">
                                            {fullName(measurement.person)}
                                        </TableCell>
                                        <TableCell className="max-w-[220px] truncate text-muted-foreground">
                                            {measurement.notes || '—'}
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
                                                            openEdit(
                                                                measurement,
                                                            )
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
                                                            remove(
                                                                measurement.id,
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
                                    ? t('health.measurements.editTitle')
                                    : t('health.measurements.newTitle')}
                            </DialogTitle>
                            <DialogDescription className="text-muted-foreground">
                                {editing &&
                                editing.type === 'weight' &&
                                editing.person_id == null
                                    ? t(
                                          'health.measurements.weightProfileDescription',
                                      )
                                    : t(
                                          'health.measurements.genericDescription',
                                      )}
                            </DialogDescription>
                        </DialogHeader>
                        <form onSubmit={submit} className="grid gap-4">
                            <div className="grid gap-2">
                                <Label>{t('health.common.type')}</Label>
                                <Select
                                    value={form.data.type}
                                    onValueChange={changeType}
                                >
                                    <SelectTrigger className="border-border bg-background">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="border-border bg-card text-foreground">
                                        {typeOptions.map((value: string) => (
                                            <SelectItem
                                                key={value}
                                                value={value}
                                            >
                                                {translateLabel(
                                                    TYPE_KEYS,
                                                    value,
                                                    t,
                                                )}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {form.errors.type && (
                                    <p className="text-xs text-destructive">
                                        {form.errors.type}
                                    </p>
                                )}
                            </div>
                            <div className="grid gap-4 md:grid-cols-2">
                                <div className="grid gap-2">
                                    <Label htmlFor="value">
                                        {t('health.measurements.valueLabel')}
                                    </Label>
                                    <Input
                                        id="value"
                                        type="number"
                                        step="0.01"
                                        value={form.data.value}
                                        onChange={(e) =>
                                            form.setData(
                                                'value',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="0.00"
                                        className="border-border bg-background"
                                    />
                                    {form.errors.value && (
                                        <p className="text-xs text-destructive">
                                            {form.errors.value}
                                        </p>
                                    )}
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="unit">
                                        {t('health.measurements.unitLabel')}
                                    </Label>
                                    <Input
                                        id="unit"
                                        value={form.data.unit}
                                        onChange={(e) =>
                                            form.setData('unit', e.target.value)
                                        }
                                        placeholder={
                                            unitSuggestions?.[form.data.type] ??
                                            ''
                                        }
                                        className="border-border bg-background"
                                    />
                                    {form.errors.unit && (
                                        <p className="text-xs text-destructive">
                                            {form.errors.unit}
                                        </p>
                                    )}
                                </div>
                            </div>
                            {form.data.type === 'blood_pressure' && (
                                <div className="grid gap-2">
                                    <Label htmlFor="secondary_value">
                                        {t(
                                            'health.measurements.diastolicLabel',
                                        )}
                                    </Label>
                                    <Input
                                        id="secondary_value"
                                        type="number"
                                        step="0.01"
                                        value={form.data.secondary_value}
                                        onChange={(e) =>
                                            form.setData(
                                                'secondary_value',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="76"
                                        className="border-border bg-background"
                                    />
                                    {form.errors.secondary_value && (
                                        <p className="text-xs text-destructive">
                                            {form.errors.secondary_value}
                                        </p>
                                    )}
                                </div>
                            )}
                            <div className="grid gap-4 md:grid-cols-2">
                                <div className="grid gap-2">
                                    <Label htmlFor="measured_at">
                                        {t('health.common.dateTime')}
                                    </Label>
                                    <Input
                                        id="measured_at"
                                        type="datetime-local"
                                        value={form.data.measured_at}
                                        onChange={(e) =>
                                            form.setData(
                                                'measured_at',
                                                e.target.value,
                                            )
                                        }
                                        className="border-border bg-background"
                                    />
                                    {form.errors.measured_at && (
                                        <p className="text-xs text-destructive">
                                            {form.errors.measured_at}
                                        </p>
                                    )}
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
                                          : t(
                                                'health.measurements.registerSubmit',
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
