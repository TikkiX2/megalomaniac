import { Head, router, useForm, usePage } from '@inertiajs/react';
import { useState, type FormEvent } from 'react';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useTranslation } from '@/lib/i18n';
import { destroy, importMethod, store, toggle, update } from '@/routes/skills';
import type { SharedData } from '@/types';

export interface SkillRow {
    id: string;
    key: string;
    name: string;
    description: string | null;
    instructions: string;
    enabled: boolean;
    source: string;
}

interface SkillsPageProps {
    skills: SkillRow[];
    limits: { max: number };
    flash?: { success?: string | null };
}

function SkillForm({
    skill,
    onDone,
}: {
    skill?: SkillRow;
    onDone: () => void;
}) {
    const { t } = useTranslation();
    const form = useForm({
        name: skill?.name ?? '',
        description: skill?.description ?? '',
        instructions: skill?.instructions ?? '',
        enabled: skill?.enabled ?? true,
    });

    const submit = (event: FormEvent) => {
        event.preventDefault();

        const options = { preserveScroll: true, onSuccess: () => onDone() };

        if (skill) {
            form.patch(update.url(skill.id), options);
        } else {
            form.post(store.url(), options);
        }
    };

    return (
        <form onSubmit={submit} className="space-y-3">
            <div className="grid gap-2">
                <Label htmlFor="skill-name">{t('settings.skills.name')}</Label>
                <Input
                    id="skill-name"
                    value={form.data.name}
                    onChange={(event) =>
                        form.setData('name', event.target.value)
                    }
                    placeholder={t('settings.skills.namePlaceholder')}
                    className="bg-background"
                />
                <InputError message={form.errors.name} />
            </div>

            <div className="grid gap-2">
                <Label htmlFor="skill-description">
                    {t('settings.skills.descriptionLabel')}
                </Label>
                <Input
                    id="skill-description"
                    value={form.data.description}
                    onChange={(event) =>
                        form.setData('description', event.target.value)
                    }
                    placeholder={t('settings.skills.descriptionPlaceholder')}
                    className="bg-background"
                />
                <InputError message={form.errors.description} />
            </div>

            <div className="grid gap-2">
                <Label htmlFor="skill-instructions">
                    {t('settings.skills.instructions')}
                </Label>
                <Textarea
                    id="skill-instructions"
                    value={form.data.instructions}
                    onChange={(event) =>
                        form.setData('instructions', event.target.value)
                    }
                    rows={10}
                    placeholder={t('settings.skills.instructionsPlaceholder')}
                    className="bg-background font-mono text-xs"
                />
                <InputError message={form.errors.instructions} />
            </div>

            <label className="flex items-center gap-2 text-sm text-foreground">
                <Checkbox
                    checked={form.data.enabled}
                    onCheckedChange={(checked) =>
                        form.setData('enabled', checked === true)
                    }
                />
                {t('settings.skills.active')}
            </label>

            <div className="flex items-center gap-2">
                <Button
                    type="submit"
                    disabled={form.processing}
                    className="bg-primary font-bold"
                >
                    {skill
                        ? t('settings.skills.save')
                        : t('settings.skills.create')}
                </Button>
                <Button
                    type="button"
                    variant="ghost"
                    onClick={onDone}
                    disabled={form.processing}
                >
                    {t('common.cancel')}
                </Button>
            </div>
        </form>
    );
}

export default function SkillsSettings() {
    const { t } = useTranslation();
    const { skills, limits, flash } = usePage<SharedData & SkillsPageProps>()
        .props;

    const [creating, setCreating] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);

    const toggleSkill = (skill: SkillRow) => {
        router.patch(
            toggle.url(skill.id),
            { enabled: !skill.enabled },
            { preserveScroll: true },
        );
    };

    const remove = (skill: SkillRow) => {
        if (
            !window.confirm(
                t('settings.skills.deleteConfirm', { name: skill.name }),
            )
        ) {
            return;
        }

        router.delete(destroy.url(skill.id), { preserveScroll: true });
    };

    const importFile = (file: File | null) => {
        if (file === null) return;

        router.post(
            importMethod.url(),
            { file },
            { forceFormData: true, preserveScroll: true },
        );
    };

    return (
        <>
            <Head title={t('settings.skills.metaTitle')} />

            <h1 className="sr-only">{t('settings.skills.srTitle')}</h1>

            <div className="space-y-6">
                <Heading
                    variant="small"
                    title={t('settings.skills.title')}
                    description={t('settings.skills.description')}
                />

                {flash?.success && (
                    <div className="rounded-xl border border-primary/30 bg-primary/10 p-3 text-sm text-primary">
                        {flash.success}
                    </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        onClick={() => setCreating((open) => !open)}
                        className="bg-primary font-bold"
                    >
                        {t('settings.skills.newTitle')}
                    </Button>

                    <label className="inline-flex cursor-pointer items-center rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground hover:bg-muted">
                        {t('settings.skills.import')}
                        <input
                            type="file"
                            accept=".md,.markdown,.txt"
                            className="hidden"
                            onChange={(event) => {
                                importFile(event.target.files?.[0] ?? null);
                                event.target.value = '';
                            }}
                        />
                    </label>

                    <span className="text-xs text-muted-foreground">
                        {skills.length}/{limits.max}
                    </span>
                </div>

                {creating && (
                    <Card className="border-border bg-card">
                        <CardHeader>
                            <CardTitle className="text-base font-bold">
                                {t('settings.skills.newTitle')}
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <SkillForm onDone={() => setCreating(false)} />
                        </CardContent>
                    </Card>
                )}

                {skills.length === 0 ? (
                    <Card className="border-border bg-card">
                        <CardContent className="py-8 text-center text-sm text-muted-foreground">
                            {t('settings.skills.empty')}
                        </CardContent>
                    </Card>
                ) : (
                    <div className="space-y-3">
                        {skills.map((skill) => (
                            <Card
                                key={skill.id}
                                className="border-border bg-card"
                            >
                                <CardHeader className="gap-1">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <CardTitle className="flex items-center gap-2 text-base font-bold">
                                                {skill.name}
                                                <Badge
                                                    variant="outline"
                                                    className="border-border text-[10px] text-muted-foreground"
                                                >
                                                    {skill.key}
                                                </Badge>
                                                {skill.source === 'import' && (
                                                    <Badge
                                                        variant="outline"
                                                        className="border-border text-[10px] text-muted-foreground"
                                                    >
                                                        {t(
                                                            'settings.skills.imported',
                                                        )}
                                                    </Badge>
                                                )}
                                            </CardTitle>
                                            {skill.description && (
                                                <CardDescription className="text-xs">
                                                    {skill.description}
                                                </CardDescription>
                                            )}
                                        </div>

                                        <label className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                                            <Checkbox
                                                checked={skill.enabled}
                                                onCheckedChange={() =>
                                                    toggleSkill(skill)
                                                }
                                            />
                                            {skill.enabled
                                                ? t('settings.skills.active')
                                                : t('settings.skills.inactive')}
                                        </label>
                                    </div>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    {editingId === skill.id ? (
                                        <SkillForm
                                            skill={skill}
                                            onDone={() => setEditingId(null)}
                                        />
                                    ) : (
                                        <div className="flex items-center gap-2">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                className="border-border bg-transparent"
                                                onClick={() =>
                                                    setEditingId(skill.id)
                                                }
                                            >
                                                {t('common.edit')}
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                className="text-destructive hover:text-destructive"
                                                onClick={() => remove(skill)}
                                            >
                                                {t('common.delete')}
                                            </Button>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}
            </div>
        </>
    );
}
