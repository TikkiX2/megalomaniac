import { Head, useForm, Link } from '@inertiajs/react';
import { ArrowLeft, Save } from 'lucide-react';
import React from 'react';
import RichTextEditor from '@/components/freelance/YooptaEditor';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    CardFooter,
} from '@/components/ui/card';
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
import { FREELANCE_PROJECT_STATUSES } from '@/lib/project-status';
import freelance from '@/routes/freelance';

const STATUS_KEYS: Record<string, TranslationKey> = {
    pending: 'freelance.status.pending',
    in_progress: 'freelance.status.in_progress',
    completed: 'freelance.status.completed',
    cancelled: 'freelance.status.cancelled',
    maintenance: 'freelance.status.maintenance',
    postponed: 'freelance.status.postponed',
};

interface ProjectFormProps {
    project?: any;
    clients: any[];
    currencies: any[];
}

export default function ProjectForm({
    project,
    clients,
    currencies,
}: ProjectFormProps) {
    const { t } = useTranslation();
    const isEditing = !!project;

    const { data, setData, post, put, processing, errors } = useForm({
        type: project?.type || 'freelance',
        client_id: project?.client_id || '',
        name: project?.name || '',
        description: project?.description || null, // Yoopta JSON
        status: project?.status || 'pending',
        start_date: project?.start_date || '',
        end_date: project?.end_date || '',
        deadline: project?.deadline || '',
        currency_id:
            project?.currency_id ||
            (currencies.length > 0 ? currencies[0].id : ''),
        hourly_rate: project?.hourly_rate || '',
        estimated_hours: project?.estimated_hours || '',
        total_amount: project?.total_amount || '',
        area: project?.area || '',
        module: project?.module || '',
        priority: project?.priority || 'Normal',
        urgency: project?.urgency || 'Normal',
        importance: project?.importance || 'Normal',
        notes: project?.notes || '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (isEditing) {
            put(freelance.projects.update(project.id).url);
        } else {
            post(freelance.projects.store().url);
        }
    };

    return (
        <>
            <Head
                title={
                    isEditing
                        ? t('freelance.projects.form.editTitle')
                        : t('freelance.projects.new')
                }
            />

            <div className="mx-auto flex h-full w-full max-w-4xl animate-in flex-col gap-6 p-4 pb-20 duration-700 fade-in md:p-6">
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
                        <h1 className="text-2xl font-bold tracking-tight text-foreground">
                            {isEditing
                                ? t('freelance.projects.form.editHeading', {
                                      name: project.name,
                                  })
                                : t('freelance.projects.form.createHeading')}
                        </h1>
                    </div>
                </div>

                <form onSubmit={submit} className="space-y-6">
                    <Card className="border-border bg-card text-foreground">
                        <CardHeader>
                            <CardTitle className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                                {t('freelance.projects.form.generalInfo')}
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                <div className="space-y-2">
                                    <Label className="text-foreground/80">
                                        {t('freelance.projects.form.module')}
                                    </Label>
                                    <Select
                                        value={data.type}
                                        onValueChange={(val) =>
                                            setData('type', val)
                                        }
                                    >
                                        <SelectTrigger className="border-border bg-background">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent className="border-border bg-card text-foreground">
                                            <SelectItem value="freelance">
                                                {t(
                                                    'freelance.projects.form.typeFreelance',
                                                )}
                                            </SelectItem>
                                            <SelectItem value="personal">
                                                {t(
                                                    'freelance.projects.form.typePersonal',
                                                )}
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <p className="text-xs text-foreground/40">
                                        {t(
                                            'freelance.projects.form.moduleHint',
                                        )}
                                    </p>
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-foreground/80">
                                        {data.type === 'freelance'
                                            ? t(
                                                  'freelance.projects.form.clientRequired',
                                              )
                                            : t(
                                                  'freelance.projects.form.clientOptional',
                                              )}
                                    </Label>
                                    <Select
                                        value={String(data.client_id)}
                                        onValueChange={(val) =>
                                            setData('client_id', val)
                                        }
                                    >
                                        <SelectTrigger className="border-border bg-background">
                                            <SelectValue
                                                placeholder={t(
                                                    'freelance.projects.form.selectClient',
                                                )}
                                            />
                                        </SelectTrigger>
                                        <SelectContent className="border-border bg-card text-foreground">
                                            {clients.map((client) => (
                                                <SelectItem
                                                    key={client.id}
                                                    value={String(client.id)}
                                                >
                                                    {client.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    {errors.client_id && (
                                        <p className="text-xs text-rose-400">
                                            {errors.client_id}
                                        </p>
                                    )}
                                </div>
                            </div>
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                <div className="space-y-2">
                                    <Label className="text-foreground/80">
                                        {t('freelance.projects.form.nameLabel')}
                                    </Label>
                                    <Input
                                        value={data.name}
                                        onChange={(e) =>
                                            setData('name', e.target.value)
                                        }
                                        className="border-border bg-background"
                                        required
                                    />
                                    {errors.name && (
                                        <p className="text-xs text-rose-400">
                                            {errors.name}
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div className="space-y-2">
                                <Label className="text-foreground/80">
                                    {t('freelance.projects.form.description')}
                                </Label>
                                <RichTextEditor
                                    value={data.description}
                                    onChange={(val) =>
                                        setData('description', val)
                                    }
                                    className="min-h-[200px] rounded-md border-border bg-background/50"
                                />
                                {errors.description && (
                                    <p className="text-xs text-rose-400">
                                        {errors.description}
                                    </p>
                                )}
                            </div>
                        </CardContent>
                    </Card>

                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                        <Card className="border-border bg-card text-foreground">
                            <CardHeader>
                                <CardTitle className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                                    {t(
                                        'freelance.projects.form.statusAndDates',
                                    )}
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="space-y-2">
                                    <Label className="text-foreground/80">
                                        {t(
                                            'freelance.projects.form.statusLabel',
                                        )}
                                    </Label>
                                    <Select
                                        value={data.status}
                                        onValueChange={(val) =>
                                            setData('status', val)
                                        }
                                    >
                                        <SelectTrigger className="border-border bg-background">
                                            <SelectValue
                                                placeholder={t(
                                                    'freelance.projects.form.selectStatus',
                                                )}
                                            />
                                        </SelectTrigger>
                                        <SelectContent className="border-border bg-card text-foreground">
                                            {FREELANCE_PROJECT_STATUSES.map(
                                                (status) => (
                                                    <SelectItem
                                                        key={status.value}
                                                        value={status.value}
                                                    >
                                                        {t(
                                                            STATUS_KEYS[
                                                                status.value
                                                            ] ??
                                                                'freelance.status.pending',
                                                        )}
                                                    </SelectItem>
                                                ),
                                            )}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label className="text-foreground/80">
                                            {t(
                                                'freelance.projects.form.startDate',
                                            )}
                                        </Label>
                                        <Input
                                            type="date"
                                            value={data.start_date}
                                            onChange={(e) =>
                                                setData(
                                                    'start_date',
                                                    e.target.value,
                                                )
                                            }
                                            className="border-border bg-background"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-foreground/80">
                                            {t(
                                                'freelance.projects.form.deadline',
                                            )}
                                        </Label>
                                        <Input
                                            type="date"
                                            value={data.deadline}
                                            onChange={(e) =>
                                                setData(
                                                    'deadline',
                                                    e.target.value,
                                                )
                                            }
                                            className="border-border bg-background"
                                        />
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        <Card className="border-border bg-card text-foreground">
                            <CardHeader>
                                <CardTitle className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                                    {t('freelance.projects.form.budget')}
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="flex gap-4">
                                    <div className="flex-1 space-y-2">
                                        <Label className="text-foreground/80">
                                            {t(
                                                'freelance.projects.form.currencyLabel',
                                            )}
                                        </Label>
                                        <Select
                                            value={String(data.currency_id)}
                                            onValueChange={(val) =>
                                                setData('currency_id', val)
                                            }
                                        >
                                            <SelectTrigger className="border-border bg-background">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent className="border-border bg-card text-foreground">
                                                {currencies.map((c) => (
                                                    <SelectItem
                                                        key={c.id}
                                                        value={String(c.id)}
                                                    >
                                                        {c.code} ({c.symbol})
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="flex-1 space-y-2">
                                        <Label className="text-foreground/80">
                                            {t(
                                                'freelance.projects.form.totalAmount',
                                            )}
                                        </Label>
                                        <Input
                                            type="number"
                                            step="0.01"
                                            value={data.total_amount}
                                            onChange={(e) =>
                                                setData(
                                                    'total_amount',
                                                    e.target.value,
                                                )
                                            }
                                            className="border-border bg-background"
                                        />
                                    </div>
                                </div>
                                <div className="flex gap-4">
                                    <div className="flex-1 space-y-2">
                                        <Label className="text-foreground/80">
                                            {t(
                                                'freelance.projects.form.hourlyRate',
                                            )}
                                        </Label>
                                        <Input
                                            type="number"
                                            step="0.01"
                                            value={data.hourly_rate}
                                            onChange={(e) =>
                                                setData(
                                                    'hourly_rate',
                                                    e.target.value,
                                                )
                                            }
                                            className="border-border bg-background"
                                        />
                                    </div>
                                    <div className="flex-1 space-y-2">
                                        <Label className="text-foreground/80">
                                            {t(
                                                'freelance.projects.form.estimatedHours',
                                            )}
                                        </Label>
                                        <Input
                                            type="number"
                                            step="0.1"
                                            value={data.estimated_hours}
                                            onChange={(e) =>
                                                setData(
                                                    'estimated_hours',
                                                    e.target.value,
                                                )
                                            }
                                            className="border-border bg-background"
                                        />
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    <Card className="border-border bg-card text-foreground">
                        <CardHeader>
                            <CardTitle className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                                {t('freelance.projects.form.notionProperties')}
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                                <div className="space-y-2">
                                    <Label className="text-foreground/80">
                                        {t('freelance.projects.form.area')}
                                    </Label>
                                    <Input
                                        value={data.area}
                                        onChange={(e) =>
                                            setData('area', e.target.value)
                                        }
                                        className="border-border bg-background"
                                        placeholder={t(
                                            'freelance.projects.form.areaPlaceholder',
                                        )}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-foreground/80">
                                        {t('freelance.projects.form.submodule')}
                                    </Label>
                                    <Input
                                        value={data.module}
                                        onChange={(e) =>
                                            setData('module', e.target.value)
                                        }
                                        className="border-border bg-background"
                                        placeholder={t(
                                            'freelance.projects.form.submodulePlaceholder',
                                        )}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-foreground/80">
                                        {t('freelance.projects.form.priority')}
                                    </Label>
                                    <Select
                                        value={data.priority}
                                        onValueChange={(val) =>
                                            setData('priority', val)
                                        }
                                    >
                                        <SelectTrigger className="border-border bg-background">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent className="border-border bg-card text-foreground">
                                            <SelectItem value="Low">
                                                {t('freelance.priority.low')}
                                            </SelectItem>
                                            <SelectItem value="Normal">
                                                {t('freelance.priority.normal')}
                                            </SelectItem>
                                            <SelectItem value="High">
                                                {t('freelance.priority.high')}
                                            </SelectItem>
                                            <SelectItem value="Urgent">
                                                {t('freelance.priority.urgent')}
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-foreground/80">
                                        {t(
                                            'freelance.projects.form.importance',
                                        )}
                                    </Label>
                                    <Select
                                        value={data.importance}
                                        onValueChange={(val) =>
                                            setData('importance', val)
                                        }
                                    >
                                        <SelectTrigger className="border-border bg-background">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent className="border-border bg-card text-foreground">
                                            <SelectItem value="Low">
                                                {t('freelance.priority.low')}
                                            </SelectItem>
                                            <SelectItem value="Normal">
                                                {t('freelance.priority.normal')}
                                            </SelectItem>
                                            <SelectItem value="High">
                                                {t('freelance.priority.high')}
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                        </CardContent>
                        <CardFooter className="flex justify-end gap-2 border-t border-border pt-4">
                            <Button
                                variant="ghost"
                                type="button"
                                asChild
                                className="text-foreground hover:bg-foreground/5"
                            >
                                <Link href={freelance.projects.index().url}>
                                    {t('common.cancel')}
                                </Link>
                            </Button>
                            <Button
                                type="submit"
                                disabled={processing}
                                className="bg-primary font-bold text-primary-foreground"
                            >
                                <Save className="mr-2 h-4 w-4" />
                                {isEditing
                                    ? t('freelance.projects.form.update')
                                    : t('freelance.projects.form.save')}
                            </Button>
                        </CardFooter>
                    </Card>
                </form>
            </div>
        </>
    );
}
