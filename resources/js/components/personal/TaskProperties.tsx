import { router } from '@inertiajs/react';
import { Plus, Trash } from 'lucide-react';
import { useState } from 'react';
import {
    PRIORITY_LABEL_KEYS,
    TASK_STATUS_LABEL_KEYS,
    enumLabel,
} from '@/components/personal/labels';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import type { PersonalTask, TaskProperty } from '@/types/personal';

interface Props {
    task: PersonalTask;
}

const typeOptions: { value: string; labelKey: TranslationKey }[] = [
    { value: 'text', labelKey: 'personal.properties.types.text' },
    { value: 'number', labelKey: 'personal.properties.types.number' },
    { value: 'date', labelKey: 'personal.properties.types.date' },
    { value: 'select', labelKey: 'personal.properties.types.select' },
    {
        value: 'multi_select',
        labelKey: 'personal.properties.types.multiSelect',
    },
    { value: 'checkbox', labelKey: 'personal.properties.types.checkbox' },
    { value: 'url', labelKey: 'personal.properties.types.url' },
    { value: 'person', labelKey: 'personal.properties.types.person' },
];

export default function TaskProperties({ task }: Props) {
    const { t, locale } = useTranslation();
    const [dialogOpen, setDialogOpen] = useState(false);
    const [newProp, setNewProp] = useState({
        key: '',
        type: 'text' as TaskProperty['type'],
        value: '',
    });

    const handleAdd = (e: React.FormEvent) => {
        e.preventDefault();
        router.post(
            `/personal/tasks/${task.id}/properties`,
            {
                key: newProp.key,
                type: newProp.type,
                value_text:
                    newProp.type === 'text' ||
                    newProp.type === 'url' ||
                    newProp.type === 'person'
                        ? newProp.value
                        : null,
                value_number: newProp.type === 'number' ? newProp.value : null,
                value_date: newProp.type === 'date' ? newProp.value : null,
                value_json:
                    newProp.type === 'select' ||
                    newProp.type === 'multi_select' ||
                    newProp.type === 'checkbox'
                        ? { value: newProp.value }
                        : null,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setDialogOpen(false);
                    setNewProp({ key: '', type: 'text', value: '' });
                },
            },
        );
    };

    const handleDelete = (prop: TaskProperty) => {
        if (confirm(t('personal.properties.deleteConfirm'))) {
            router.delete(`/personal/task-properties/${prop.id}`, {
                preserveScroll: true,
            });
        }
    };

    const handleInlineUpdate = (prop: TaskProperty, value: string) => {
        const payload: any = {};
        if (
            prop.type === 'text' ||
            prop.type === 'url' ||
            prop.type === 'person'
        )
            payload.value_text = value;
        else if (prop.type === 'number') payload.value_number = value;
        else if (prop.type === 'date') payload.value_date = value;
        else payload.value_json = { value };

        router.patch(`/personal/task-properties/${prop.id}`, payload, {
            preserveScroll: true,
        });
    };

    return (
        <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
                <h4 className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                    {t('personal.properties.title')}
                </h4>
                <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                    <DialogTrigger asChild>
                        <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs"
                        >
                            <Plus className="mr-1 h-3 w-3" />
                            {t('personal.properties.add')}
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="border-border bg-card">
                        <DialogHeader>
                            <DialogTitle>
                                {t('personal.properties.newTitle')}
                            </DialogTitle>
                        </DialogHeader>
                        <form
                            onSubmit={handleAdd}
                            className="flex flex-col gap-4"
                        >
                            <div className="flex flex-col gap-2">
                                <Label>{t('personal.fields.name')}</Label>
                                <Input
                                    value={newProp.key}
                                    onChange={(e) =>
                                        setNewProp({
                                            ...newProp,
                                            key: e.target.value,
                                        })
                                    }
                                    placeholder={t(
                                        'personal.properties.namePlaceholder',
                                    )}
                                    required
                                    className="border-border bg-background"
                                />
                            </div>
                            <div className="flex flex-col gap-2">
                                <Label>{t('personal.fields.type')}</Label>
                                <Select
                                    value={newProp.type}
                                    onValueChange={(v) =>
                                        setNewProp({
                                            ...newProp,
                                            type: v as TaskProperty['type'],
                                        })
                                    }
                                >
                                    <SelectTrigger className="border-border bg-background">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {typeOptions.map((o) => (
                                            <SelectItem
                                                key={o.value}
                                                value={o.value}
                                            >
                                                {t(o.labelKey)}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="flex flex-col gap-2">
                                <Label>
                                    {t('personal.properties.initialValue')}
                                </Label>
                                <Input
                                    value={newProp.value}
                                    onChange={(e) =>
                                        setNewProp({
                                            ...newProp,
                                            value: e.target.value,
                                        })
                                    }
                                    placeholder={t(
                                        'personal.properties.valuePlaceholder',
                                    )}
                                    className="border-border bg-background"
                                />
                            </div>
                            <Button type="submit" className="bg-primary">
                                {t('personal.common.create')}
                            </Button>
                        </form>
                    </DialogContent>
                </Dialog>
            </div>

            {!task.properties || task.properties.length === 0 ? (
                <p className="text-xs text-muted-foreground italic">
                    {t('personal.properties.empty')}
                </p>
            ) : (
                <div className="flex flex-col gap-2">
                    {task.properties.map((prop) => (
                        <div
                            key={prop.id}
                            className="flex items-center gap-2 rounded-lg border border-border bg-muted/20 p-2"
                        >
                            <div className="min-w-0 flex-1">
                                <p className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {prop.key}{' '}
                                    <span className="font-normal normal-case">
                                        · {prop.type}
                                    </span>
                                </p>
                                {prop.type === 'text' || prop.type === 'url' ? (
                                    <Input
                                        defaultValue={prop.value_text || ''}
                                        onBlur={(e) =>
                                            handleInlineUpdate(
                                                prop,
                                                e.target.value,
                                            )
                                        }
                                        className="mt-1 h-7 border-border bg-background text-xs"
                                        placeholder="—"
                                    />
                                ) : prop.type === 'number' ? (
                                    <Input
                                        type="number"
                                        defaultValue={prop.value_number || ''}
                                        onBlur={(e) =>
                                            handleInlineUpdate(
                                                prop,
                                                e.target.value,
                                            )
                                        }
                                        className="mt-1 h-7 border-border bg-background text-xs"
                                    />
                                ) : prop.type === 'date' ? (
                                    <Input
                                        type="date"
                                        defaultValue={
                                            prop.value_date
                                                ? String(prop.value_date).slice(
                                                      0,
                                                      10,
                                                  )
                                                : ''
                                        }
                                        onBlur={(e) =>
                                            handleInlineUpdate(
                                                prop,
                                                e.target.value,
                                            )
                                        }
                                        className="mt-1 h-7 border-border bg-background text-xs"
                                    />
                                ) : (
                                    <Input
                                        defaultValue={
                                            typeof prop.value_json ===
                                                'object' && prop.value_json
                                                ? ((prop.value_json as any)
                                                      .value ??
                                                  JSON.stringify(
                                                      prop.value_json,
                                                  ))
                                                : String(prop.value_json ?? '')
                                        }
                                        onBlur={(e) =>
                                            handleInlineUpdate(
                                                prop,
                                                e.target.value,
                                            )
                                        }
                                        className="mt-1 h-7 border-border bg-background text-xs"
                                    />
                                )}
                            </div>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 shrink-0"
                                onClick={() => handleDelete(prop)}
                            >
                                <Trash className="h-3 w-3 text-destructive" />
                            </Button>
                        </div>
                    ))}
                </div>
            )}

            {/* Built-in properties preview */}
            <div className="grid grid-cols-2 gap-2 border-t border-border pt-2 text-xs">
                <div>
                    <span className="text-muted-foreground">
                        {t('personal.properties.priorityLabel')}
                    </span>{' '}
                    <Badge variant="outline" className="ml-1 text-[10px]">
                        {enumLabel(t, PRIORITY_LABEL_KEYS, task.priority, '—')}
                    </Badge>
                </div>
                <div>
                    <span className="text-muted-foreground">
                        {t('personal.properties.statusLabel')}
                    </span>{' '}
                    <Badge variant="outline" className="ml-1 text-[10px]">
                        {enumLabel(t, TASK_STATUS_LABEL_KEYS, task.status)}
                    </Badge>
                </div>
                <div>
                    <span className="text-muted-foreground">
                        {t('personal.properties.dueLabel')}
                    </span>{' '}
                    {task.due_date
                        ? new Date(task.due_date).toLocaleDateString(
                              locale === 'en' ? 'en-US' : 'es-ES',
                          )
                        : '—'}
                </div>
                <div>
                    <span className="text-muted-foreground">
                        {t('personal.properties.estimatedLabel')}
                    </span>{' '}
                    {task.estimated_time ? `${task.estimated_time}m` : '—'}
                </div>
            </div>
        </div>
    );
}
