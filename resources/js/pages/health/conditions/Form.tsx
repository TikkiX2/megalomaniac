import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import React from 'react';
import { translateLabel } from '@/components/health/labels';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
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

export default function ConditionForm({
    condition: conditionProp,
    kindOptions,
    statusOptions,
    severityOptions,
    people,
    providers,
}: any) {
    const { t } = useTranslation();
    const condition = conditionProp ?? {};
    const isEditing = !!conditionProp;

    const { data, setData, post, put, processing, errors } = useForm({
        kind: condition.kind || 'condition',
        name: condition.name || '',
        status: condition.status || 'active',
        severity: condition.severity || '',
        diagnosed_at: condition.diagnosed_at
            ? String(condition.diagnosed_at).slice(0, 10)
            : '',
        person_id: condition.person_id ?? '',
        provider_id: condition.provider_id ?? '',
        notes: condition.notes || '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (isEditing) put(health.conditions.update(condition.id).url);
        else post(health.conditions.store().url);
    };

    return (
        <>
            <Head
                title={
                    isEditing
                        ? t('health.conditions.editMetaTitle', {
                              title: condition.name,
                          })
                        : t('health.conditions.newMetaTitle')
                }
            />
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 md:p-6">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="icon" asChild>
                        <Link href={health.conditions.index().url}>
                            <ArrowLeft className="h-4 w-4" />
                        </Link>
                    </Button>
                    <h1 className="text-2xl font-bold tracking-tight text-foreground">
                        {isEditing
                            ? t('health.conditions.editHeading')
                            : t('health.conditions.newHeading')}
                    </h1>
                </div>

                <form onSubmit={submit} className="flex flex-col gap-4">
                    <Card className="border-border bg-card">
                        <CardHeader>
                            <CardTitle className="text-sm font-black tracking-widest text-muted-foreground uppercase">
                                {t('health.common.data')}
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="grid gap-4 md:grid-cols-2">
                            <div className="grid gap-2 md:col-span-2">
                                <Label htmlFor="name">
                                    {t('health.common.nameRequired')}
                                </Label>
                                <Input
                                    id="name"
                                    value={data.name}
                                    onChange={(e) =>
                                        setData('name', e.target.value)
                                    }
                                />
                                {errors.name && (
                                    <p className="text-xs text-destructive">
                                        {errors.name}
                                    </p>
                                )}
                            </div>
                            <div className="grid gap-2">
                                <Label>{t('health.common.typeRequired')}</Label>
                                <Select
                                    value={data.kind}
                                    onValueChange={(value) =>
                                        setData('kind', value)
                                    }
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {kindOptions.map((value: string) => (
                                            <SelectItem
                                                key={value}
                                                value={value}
                                            >
                                                {translateLabel(
                                                    KIND_KEYS,
                                                    value,
                                                    t,
                                                )}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {errors.kind && (
                                    <p className="text-xs text-destructive">
                                        {errors.kind}
                                    </p>
                                )}
                            </div>
                            <div className="grid gap-2">
                                <Label>
                                    {t('health.common.statusRequired')}
                                </Label>
                                <Select
                                    value={data.status}
                                    onValueChange={(value) =>
                                        setData('status', value)
                                    }
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {statusOptions.map((value: string) => (
                                            <SelectItem
                                                key={value}
                                                value={value}
                                            >
                                                {translateLabel(
                                                    STATUS_KEYS,
                                                    value,
                                                    t,
                                                )}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {errors.status && (
                                    <p className="text-xs text-destructive">
                                        {errors.status}
                                    </p>
                                )}
                            </div>
                            <div className="grid gap-2">
                                <Label>{t('health.common.severity')}</Label>
                                <Select
                                    value={data.severity || 'none'}
                                    onValueChange={(value) =>
                                        setData(
                                            'severity',
                                            value === 'none' ? '' : value,
                                        )
                                    }
                                >
                                    <SelectTrigger>
                                        <SelectValue
                                            placeholder={t(
                                                'health.common.noSeverity',
                                            )}
                                        />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">
                                            {t('health.common.noSeverity')}
                                        </SelectItem>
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
                                {errors.severity && (
                                    <p className="text-xs text-destructive">
                                        {errors.severity}
                                    </p>
                                )}
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="diagnosed_at">
                                    {t('health.conditions.fieldDiagnosedAt')}
                                </Label>
                                <Input
                                    id="diagnosed_at"
                                    type="date"
                                    value={data.diagnosed_at}
                                    onChange={(e) =>
                                        setData('diagnosed_at', e.target.value)
                                    }
                                />
                                {errors.diagnosed_at && (
                                    <p className="text-xs text-destructive">
                                        {errors.diagnosed_at}
                                    </p>
                                )}
                            </div>
                            <div className="grid gap-2">
                                <Label>{t('health.common.person')}</Label>
                                <Select
                                    value={
                                        data.person_id === ''
                                            ? 'none'
                                            : String(data.person_id)
                                    }
                                    onValueChange={(value) =>
                                        setData(
                                            'person_id',
                                            value === 'none' ? '' : value,
                                        )
                                    }
                                >
                                    <SelectTrigger>
                                        <SelectValue
                                            placeholder={t(
                                                'health.common.unlinked',
                                            )}
                                        />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">
                                            {t('health.common.unlinked')}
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
                                {errors.person_id && (
                                    <p className="text-xs text-destructive">
                                        {errors.person_id}
                                    </p>
                                )}
                            </div>
                            <div className="grid gap-2">
                                <Label>{t('health.common.professional')}</Label>
                                <Select
                                    value={
                                        data.provider_id === ''
                                            ? 'none'
                                            : String(data.provider_id)
                                    }
                                    onValueChange={(value) =>
                                        setData(
                                            'provider_id',
                                            value === 'none' ? '' : value,
                                        )
                                    }
                                >
                                    <SelectTrigger>
                                        <SelectValue
                                            placeholder={t(
                                                'health.common.noProfessional',
                                            )}
                                        />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">
                                            {t('health.common.noProfessional')}
                                        </SelectItem>
                                        {providers.map((provider: any) => (
                                            <SelectItem
                                                key={provider.id}
                                                value={String(provider.id)}
                                            >
                                                {provider.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {errors.provider_id && (
                                    <p className="text-xs text-destructive">
                                        {errors.provider_id}
                                    </p>
                                )}
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="border-border bg-card">
                        <CardHeader>
                            <CardTitle className="text-sm font-black tracking-widest text-muted-foreground uppercase">
                                {t('health.common.notes')}
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Textarea
                                id="notes"
                                value={data.notes}
                                onChange={(e) =>
                                    setData('notes', e.target.value)
                                }
                            />
                            {errors.notes && (
                                <p className="text-xs text-destructive">
                                    {errors.notes}
                                </p>
                            )}
                        </CardContent>
                    </Card>

                    <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" asChild>
                            <Link href={health.conditions.index().url}>
                                {t('health.common.cancel')}
                            </Link>
                        </Button>
                        <Button
                            type="submit"
                            disabled={processing}
                            className="bg-primary font-bold text-primary-foreground"
                        >
                            {isEditing
                                ? t('health.common.saveChanges')
                                : t('health.conditions.createSubmit')}
                        </Button>
                    </div>
                </form>
            </div>
        </>
    );
}
