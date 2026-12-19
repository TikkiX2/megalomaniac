import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import {
    PRIORITY_OPTIONS,
    PROJECT_STATUS_LABEL_KEYS,
    enumLabel,
} from '@/components/personal/labels';
import { Button } from '@/components/ui/button';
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
import { useTranslation } from '@/lib/i18n';
import { PERSONAL_PROJECT_STATUSES } from '@/lib/project-status';
import type { PersonalProject } from '@/types/personal';

interface Props {
    project?: PersonalProject;
    clients?: { id: number; name: string }[];
}

export default function PersonalProjectForm({ project, clients = [] }: Props) {
    const { t } = useTranslation();
    const isEdit = !!project;
    const { data, setData, post, put, processing, errors } = useForm({
        name: project?.name ?? '',
        type: project?.type ?? 'personal',
        client_id: project?.client_id ? String(project.client_id) : '',
        status: project?.status ?? 'pending',
        color: project?.color ?? '#EF4444',
        icon: project?.icon ?? '',
        priority: project?.priority ?? 'Normal',
        start_date: project?.start_date ? project.start_date.slice(0, 10) : '',
        end_date: project?.end_date ? project.end_date.slice(0, 10) : '',
        deadline: project?.deadline
            ? (project.deadline as string).slice(0, 10)
            : '',
        budget: project?.budget ?? '',
        tags: project?.tags?.join(', ') ?? '',
        area: (project as any)?.area ?? '',
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const payload: any = {
            ...data,
            tags: data.tags
                ? data.tags
                      .split(',')
                      .map((t: string) => t.trim())
                      .filter(Boolean)
                : [],
            budget: data.budget === '' ? null : data.budget,
            start_date: data.start_date || null,
            end_date: data.end_date || null,
            deadline: data.deadline || null,
            client_id: data.client_id === '' ? null : data.client_id,
        };
        if (isEdit) {
            put(`/personal/projects/${project!.id}`, { ...payload });
        } else {
            post('/personal/projects', payload);
        }
    };

    return (
        <>
            <Head
                title={
                    isEdit
                        ? t('personal.projects.editTitle', {
                              name: project?.name ?? '',
                          })
                        : t('personal.projects.newTitle')
                }
            />
            <div className="mx-auto flex max-w-2xl flex-col gap-6 p-4 md:p-6">
                <Button variant="ghost" asChild className="w-fit">
                    <Link href="/personal/projects">
                        <ArrowLeft className="mr-2 h-4 w-4" />
                        {t('common.back')}
                    </Link>
                </Button>
                <h1 className="text-2xl font-bold tracking-tight">
                    {isEdit
                        ? t('personal.projects.editHeading')
                        : t('personal.projects.newTitle')}
                </h1>

                <form
                    onSubmit={handleSubmit}
                    className="flex flex-col gap-4 rounded-xl border border-border bg-card p-6"
                >
                    <div className="flex flex-col gap-2">
                        <Label>{t('personal.fields.nameRequired')}</Label>
                        <Input
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            className="border-border bg-background"
                            required
                        />
                        {errors.name && (
                            <p className="text-xs text-destructive">
                                {errors.name}
                            </p>
                        )}
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="flex flex-col gap-2">
                            <Label>{t('personal.fields.status')}</Label>
                            <Select
                                value={data.status}
                                onValueChange={(v) => setData('status', v)}
                            >
                                <SelectTrigger className="border-border bg-background">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {PERSONAL_PROJECT_STATUSES.map((status) => (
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
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="flex flex-col gap-2">
                            <Label>{t('personal.fields.priority')}</Label>
                            <Select
                                value={data.priority}
                                onValueChange={(v) => setData('priority', v)}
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
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="flex flex-col gap-2">
                            <Label>{t('personal.fields.module')}</Label>
                            <Select
                                value={data.type}
                                onValueChange={(v) =>
                                    setData(
                                        'type',
                                        v as 'personal' | 'freelance',
                                    )
                                }
                            >
                                <SelectTrigger className="border-border bg-background">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="personal">
                                        {t('personal.modules.personal')}
                                    </SelectItem>
                                    <SelectItem value="freelance">
                                        {t('personal.modules.freelance')}
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                            <p className="text-xs text-muted-foreground">
                                {t('personal.projects.moduleHint')}
                            </p>
                        </div>
                        {data.type === 'freelance' && (
                            <div className="flex flex-col gap-2">
                                <Label>
                                    {t('personal.fields.clientRequired')}
                                </Label>
                                <Select
                                    value={data.client_id}
                                    onValueChange={(v) =>
                                        setData('client_id', v)
                                    }
                                >
                                    <SelectTrigger className="border-border bg-background">
                                        <SelectValue
                                            placeholder={t(
                                                'personal.common.selectClient',
                                            )}
                                        />
                                    </SelectTrigger>
                                    <SelectContent>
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
                                    <p className="text-xs text-destructive">
                                        {errors.client_id}
                                    </p>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="flex flex-col gap-2">
                            <Label>{t('personal.fields.color')}</Label>
                            <Input
                                type="color"
                                value={data.color}
                                onChange={(e) =>
                                    setData('color', e.target.value)
                                }
                                className="h-10 border-border bg-background p-1"
                            />
                        </div>
                        <div className="flex flex-col gap-2">
                            <Label>{t('personal.fields.icon')}</Label>
                            <Input
                                value={data.icon}
                                onChange={(e) =>
                                    setData('icon', e.target.value)
                                }
                                placeholder={t(
                                    'personal.projects.iconPlaceholder',
                                )}
                                className="border-border bg-background"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-3 gap-4">
                        <div className="flex flex-col gap-2">
                            <Label>{t('personal.fields.startDate')}</Label>
                            <Input
                                type="date"
                                value={data.start_date}
                                onChange={(e) =>
                                    setData('start_date', e.target.value)
                                }
                                className="border-border bg-background"
                            />
                        </div>
                        <div className="flex flex-col gap-2">
                            <Label>{t('personal.fields.endDate')}</Label>
                            <Input
                                type="date"
                                value={data.end_date}
                                onChange={(e) =>
                                    setData('end_date', e.target.value)
                                }
                                className="border-border bg-background"
                            />
                        </div>
                        <div className="flex flex-col gap-2">
                            <Label>{t('personal.fields.deadline')}</Label>
                            <Input
                                type="date"
                                value={data.deadline}
                                onChange={(e) =>
                                    setData('deadline', e.target.value)
                                }
                                className="border-border bg-background"
                            />
                        </div>
                    </div>

                    <div className="flex flex-col gap-2">
                        <Label>{t('personal.fields.budget')}</Label>
                        <Input
                            type="number"
                            step="0.01"
                            value={data.budget}
                            onChange={(e) => setData('budget', e.target.value)}
                            placeholder="0.00"
                            className="border-border bg-background"
                        />
                    </div>

                    <div className="flex flex-col gap-2">
                        <Label>{t('personal.projects.tagsLabel')}</Label>
                        <Input
                            value={data.tags}
                            onChange={(e) => setData('tags', e.target.value)}
                            placeholder={t('personal.projects.tagsPlaceholder')}
                            className="border-border bg-background"
                        />
                    </div>

                    <div className="flex gap-2 pt-2">
                        <Button
                            type="submit"
                            disabled={processing}
                            className="flex-1 bg-primary font-bold"
                        >
                            {isEdit
                                ? t('common.save')
                                : t('personal.common.create')}
                        </Button>
                        <Button type="button" variant="outline" asChild>
                            <Link href="/personal/projects">
                                {t('common.cancel')}
                            </Link>
                        </Button>
                    </div>
                </form>
            </div>
        </>
    );
}
