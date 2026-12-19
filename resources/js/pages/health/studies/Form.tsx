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

const TYPE_KEYS: Record<string, TranslationKey> = {
    lab: 'health.studyType.lab',
    imaging: 'health.studyType.imaging',
    report: 'health.studyType.report',
    other: 'health.studyType.other',
};

export default function StudyForm({
    study: studyProp,
    people,
    providers,
    conditions,
    typeOptions,
}: any) {
    const { t } = useTranslation();
    const study = studyProp ?? {};
    const isEditing = !!studyProp;

    const { data, setData, post, put, processing, errors } = useForm({
        title: study.title || '',
        type: study.type || 'lab',
        performed_at: study.performed_at
            ? String(study.performed_at).slice(0, 10)
            : '',
        person_id: study.person_id ?? '',
        provider_id: study.provider_id ?? '',
        condition_id: study.condition_id ?? '',
        notes: study.notes || '',
        attachments: [] as File[],
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        const options = { forceFormData: true as const };
        if (isEditing) put(health.studies.update(study.id).url, options);
        else post(health.studies.store().url, options);
    };

    return (
        <>
            <Head
                title={
                    isEditing
                        ? t('health.studies.editMetaTitle', {
                              title: study.title,
                          })
                        : t('health.studies.newMetaTitle')
                }
            />
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 md:p-6">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="icon" asChild>
                        <Link href={health.studies.index().url}>
                            <ArrowLeft className="h-4 w-4" />
                        </Link>
                    </Button>
                    <h1 className="text-2xl font-bold tracking-tight text-foreground">
                        {isEditing
                            ? t('health.studies.editHeading')
                            : t('health.studies.newHeading')}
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
                                <Label htmlFor="title">
                                    {t('health.common.titleRequired')}
                                </Label>
                                <Input
                                    id="title"
                                    value={data.title}
                                    onChange={(e) =>
                                        setData('title', e.target.value)
                                    }
                                />
                                {errors.title && (
                                    <p className="text-xs text-destructive">
                                        {errors.title}
                                    </p>
                                )}
                            </div>
                            <div className="grid gap-2">
                                <Label>{t('health.common.typeRequired')}</Label>
                                <Select
                                    value={data.type}
                                    onValueChange={(value) =>
                                        setData('type', value)
                                    }
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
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
                                {errors.type && (
                                    <p className="text-xs text-destructive">
                                        {errors.type}
                                    </p>
                                )}
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="performed_at">
                                    {t('health.studies.fieldPerformedAt')}
                                </Label>
                                <Input
                                    id="performed_at"
                                    type="date"
                                    value={data.performed_at}
                                    onChange={(e) =>
                                        setData('performed_at', e.target.value)
                                    }
                                />
                                {errors.performed_at && (
                                    <p className="text-xs text-destructive">
                                        {errors.performed_at}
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
                            <div className="grid gap-2">
                                <Label>{t('health.common.condition')}</Label>
                                <Select
                                    value={
                                        data.condition_id === ''
                                            ? 'none'
                                            : String(data.condition_id)
                                    }
                                    onValueChange={(value) =>
                                        setData(
                                            'condition_id',
                                            value === 'none' ? '' : value,
                                        )
                                    }
                                >
                                    <SelectTrigger>
                                        <SelectValue
                                            placeholder={t(
                                                'health.common.noCondition',
                                            )}
                                        />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">
                                            {t('health.common.noCondition')}
                                        </SelectItem>
                                        {conditions.map((condition: any) => (
                                            <SelectItem
                                                key={condition.id}
                                                value={String(condition.id)}
                                            >
                                                {condition.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {errors.condition_id && (
                                    <p className="text-xs text-destructive">
                                        {errors.condition_id}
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

                    <Card className="border-border bg-card">
                        <CardHeader>
                            <CardTitle className="text-sm font-black tracking-widest text-muted-foreground uppercase">
                                {t('health.common.files')}
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Input
                                id="attachments"
                                type="file"
                                multiple
                                onChange={(e) =>
                                    setData(
                                        'attachments',
                                        Array.from(e.target.files ?? []),
                                    )
                                }
                            />
                            {data.attachments.length > 0 && (
                                <p className="mt-2 text-xs text-muted-foreground">
                                    {t('health.common.selectedFiles', {
                                        count: data.attachments.length,
                                    })}
                                </p>
                            )}
                            {errors.attachments && (
                                <p className="text-xs text-destructive">
                                    {errors.attachments}
                                </p>
                            )}
                        </CardContent>
                    </Card>

                    <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" asChild>
                            <Link href={health.studies.index().url}>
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
                                : t('health.studies.createSubmit')}
                        </Button>
                    </div>
                </form>
            </div>
        </>
    );
}
