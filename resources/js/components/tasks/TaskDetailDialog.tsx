import { Loader2, Sparkles, Trash2 } from 'lucide-react';
import { useState } from 'react';
import YooptaEditor from '@/components/freelance/YooptaEditor';
import { PRIORITY_OPTIONS } from '@/components/personal/labels';
import { yooptaToText } from '@/components/tasks/yoopta';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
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
import { Textarea } from '@/components/ui/textarea';
import { csrfHeaders } from '@/lib/csrf';
import { useTranslation } from '@/lib/i18n';
import type { BoardColumn, YooptaValue } from '@/types/personal';

export interface DetailTask {
    id: number;
    title: string;
    description?: YooptaValue;
    status: string;
    priority?: string | null;
    due_date?: string | null;
    start_date?: string | null;
    estimated_time?: number | null;
    tags?: string[] | null;
    responsible?: string | null;
    area?: string | null;
}

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    task: DetailTask | null;
    columns: BoardColumn[];
    variant: 'personal' | 'freelance';
    updateUrl: (taskId: number) => string;
    deleteUrl?: (taskId: number) => string;
    onSaved: (task: DetailTask) => void;
    onDeleted?: (taskId: number) => void;
    extraFields?: React.ReactNode;
}

function hasContent(description: YooptaValue): boolean {
    return yooptaToText(description).trim() !== '';
}

function toDateInput(value?: string | null): string {
    if (!value) {
        return '';
    }

    const match = String(value).match(/^\d{4}-\d{2}-\d{2}/);

    return match ? match[0] : '';
}

export default function TaskDetailDialog({
    open,
    onOpenChange,
    task,
    columns,
    variant,
    updateUrl,
    deleteUrl,
    onSaved,
    onDeleted,
    extraFields,
}: Props) {
    const { t } = useTranslation();

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto border-border bg-card text-foreground sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle className="text-foreground">
                        {t('personal.detail.title')}
                    </DialogTitle>
                    <DialogDescription className="sr-only">
                        {t('personal.detail.description')}
                    </DialogDescription>
                </DialogHeader>

                {task && (
                    <TaskDetailForm
                        key={task.id}
                        task={task}
                        columns={columns}
                        variant={variant}
                        updateUrl={updateUrl}
                        deleteUrl={deleteUrl}
                        onSaved={(updated) => {
                            onSaved(updated);
                            onOpenChange(false);
                        }}
                        onDeleted={onDeleted}
                        onCancel={() => onOpenChange(false)}
                        extraFields={extraFields}
                    />
                )}
            </DialogContent>
        </Dialog>
    );
}

function TaskDetailForm({
    task,
    columns,
    variant,
    updateUrl,
    deleteUrl,
    onSaved,
    onDeleted,
    onCancel,
    extraFields,
}: {
    task: DetailTask;
    columns: BoardColumn[];
    variant: 'personal' | 'freelance';
    updateUrl: (taskId: number) => string;
    deleteUrl?: (taskId: number) => string;
    onSaved: (task: DetailTask) => void;
    onDeleted?: (taskId: number) => void;
    onCancel: () => void;
    extraFields?: React.ReactNode;
}) {
    const { t } = useTranslation();
    const isPersonal = variant === 'personal';

    const [title, setTitle] = useState(task.title);
    const [status, setStatus] = useState(task.status);
    const [priority, setPriority] = useState(task.priority ?? 'Normal');
    const [dueDate, setDueDate] = useState(toDateInput(task.due_date));
    const [startDate, setStartDate] = useState(toDateInput(task.start_date));
    const [estimatedTime, setEstimatedTime] = useState(
        task.estimated_time === null || task.estimated_time === undefined
            ? ''
            : String(task.estimated_time),
    );
    const [tags, setTags] = useState((task.tags ?? []).join(', '));
    const [responsible, setResponsible] = useState(task.responsible ?? '');
    const [area, setArea] = useState(task.area ?? '');

    const [description, setDescription] = useState<YooptaValue>(
        task.description ?? null,
    );
    const [editorKey, setEditorKey] = useState(0);

    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);

    const [aiPrompt, setAiPrompt] = useState('');
    const [aiLoading, setAiLoading] = useState(false);
    const [aiError, setAiError] = useState<string | null>(null);
    const [aiConfigured, setAiConfigured] = useState(true);

    const columnOptions = columns.some((column) => column.key === status)
        ? columns
        : [
              ...columns,
              {
                  id: -1,
                  user_id: 0,
                  project_id: null,
                  key: status,
                  label: status,
                  color: 'slate',
                  sort_order: 999,
                  is_done: false,
              },
          ];

    const handleGenerate = async () => {
        if (!aiPrompt.trim()) {
            return;
        }

        if (
            hasContent(description) &&
            !confirm(t('personal.detail.aiReplaceConfirm'))
        ) {
            return;
        }

        setAiLoading(true);
        setAiError(null);

        try {
            const response = await fetch('/ai/generate-task-description', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    ...csrfHeaders(),
                },
                body: JSON.stringify({ prompt: aiPrompt, title }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || t('personal.detail.aiGenerateError'),
                );
            }

            if (!data.description) {
                if (data.message === 'AI not configured.') {
                    setAiConfigured(false);
                }
                setAiError(
                    data.message || t('personal.detail.aiGenerateError'),
                );
                return;
            }

            setDescription(data.description);
            setEditorKey((key) => key + 1);
        } catch {
            setAiError(t('personal.detail.aiGenerateRetry'));
        } finally {
            setAiLoading(false);
        }
    };

    const handleSave = async () => {
        setSaving(true);
        setSaveError(null);

        const payload: Record<string, unknown> = {
            title: title.trim(),
            description,
            priority,
            due_date: dueDate || null,
        };

        if (columns.some((column) => column.key === status)) {
            payload.status = status;
        }

        if (isPersonal) {
            payload.start_date = startDate || null;
            payload.estimated_time =
                estimatedTime === '' ? null : Number(estimatedTime);
            payload.tags = tags
                .split(',')
                .map((tag) => tag.trim())
                .filter(Boolean);
        } else {
            payload.responsible = responsible || null;
            payload.area = area || null;
        }

        try {
            const response = await fetch(updateUrl(task.id), {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    ...csrfHeaders(),
                },
                body: JSON.stringify(payload),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || t('personal.detail.saveErrorShort'),
                );
            }

            onSaved({
                ...task,
                ...payload,
                ...(data.task ?? {}),
            } as unknown as DetailTask);
        } catch {
            setSaveError(t('personal.detail.saveError'));
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!deleteUrl || !onDeleted) {
            return;
        }

        if (!confirm(t('personal.detail.deleteConfirm'))) {
            return;
        }

        setSaving(true);
        setSaveError(null);

        try {
            const response = await fetch(deleteUrl(task.id), {
                method: 'DELETE',
                headers: {
                    Accept: 'application/json',
                    ...csrfHeaders(),
                },
            });

            if (!response.ok) {
                throw new Error('delete failed');
            }

            onDeleted(task.id);
            onCancel();
        } catch {
            setSaveError(t('personal.detail.deleteError'));
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
                <Label htmlFor="detail-title" className="text-muted-foreground">
                    {t('personal.fields.title')}
                </Label>
                <Input
                    id="detail-title"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    className="border-border bg-background"
                />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="flex flex-col gap-2">
                    <Label className="text-muted-foreground">
                        {t('personal.fields.column')}
                    </Label>
                    <Select value={status} onValueChange={setStatus}>
                        <SelectTrigger className="border-border bg-background">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {columnOptions.map((column) => (
                                <SelectItem key={column.key} value={column.key}>
                                    {column.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>

                <div className="flex flex-col gap-2">
                    <Label className="text-muted-foreground">
                        {t('personal.fields.priority')}
                    </Label>
                    <Select value={priority} onValueChange={setPriority}>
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

                <div className="flex flex-col gap-2">
                    <Label
                        htmlFor="detail-due-date"
                        className="text-muted-foreground"
                    >
                        {t('personal.fields.dueDate')}
                    </Label>
                    <Input
                        id="detail-due-date"
                        type="date"
                        value={dueDate}
                        onChange={(event) => setDueDate(event.target.value)}
                        className="border-border bg-background"
                    />
                </div>
            </div>

            {isPersonal ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="flex flex-col gap-2">
                        <Label
                            htmlFor="detail-start-date"
                            className="text-muted-foreground"
                        >
                            {t('personal.fields.startDate')}
                        </Label>
                        <Input
                            id="detail-start-date"
                            type="date"
                            value={startDate}
                            onChange={(event) =>
                                setStartDate(event.target.value)
                            }
                            className="border-border bg-background"
                        />
                    </div>
                    <div className="flex flex-col gap-2">
                        <Label
                            htmlFor="detail-estimated"
                            className="text-muted-foreground"
                        >
                            {t('personal.fields.estimatedTime')}
                        </Label>
                        <Input
                            id="detail-estimated"
                            type="number"
                            min={0}
                            value={estimatedTime}
                            onChange={(event) =>
                                setEstimatedTime(event.target.value)
                            }
                            className="border-border bg-background"
                        />
                    </div>
                    <div className="flex flex-col gap-2">
                        <Label
                            htmlFor="detail-tags"
                            className="text-muted-foreground"
                        >
                            {t('personal.fields.tags')}
                        </Label>
                        <Input
                            id="detail-tags"
                            value={tags}
                            onChange={(event) => setTags(event.target.value)}
                            placeholder={t('personal.tasks.tagsPlaceholder')}
                            className="border-border bg-background"
                        />
                    </div>
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="flex flex-col gap-2">
                        <Label
                            htmlFor="detail-responsible"
                            className="text-muted-foreground"
                        >
                            {t('personal.fields.responsible')}
                        </Label>
                        <Input
                            id="detail-responsible"
                            value={responsible}
                            onChange={(event) =>
                                setResponsible(event.target.value)
                            }
                            className="border-border bg-background"
                        />
                    </div>
                    <div className="flex flex-col gap-2">
                        <Label
                            htmlFor="detail-area"
                            className="text-muted-foreground"
                        >
                            {t('personal.fields.area')}
                        </Label>
                        <Input
                            id="detail-area"
                            value={area}
                            onChange={(event) => setArea(event.target.value)}
                            className="border-border bg-background"
                        />
                    </div>
                </div>
            )}

            <div className="flex flex-col gap-2">
                <Label className="text-muted-foreground">
                    {t('personal.fields.description')}
                </Label>
                <YooptaEditor
                    key={editorKey}
                    value={description}
                    onChange={setDescription}
                    className="min-h-[160px]"
                />
            </div>

            <div className="flex flex-col gap-3 rounded-lg border border-border bg-muted/20 p-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <Sparkles className="h-4 w-4 text-primary" />{' '}
                    {t('personal.detail.aiTitle')}
                </div>

                {aiConfigured ? (
                    <>
                        <Textarea
                            value={aiPrompt}
                            onChange={(event) =>
                                setAiPrompt(event.target.value)
                            }
                            placeholder={t(
                                'personal.detail.aiPromptPlaceholder',
                            )}
                            rows={2}
                            className="border-border bg-background"
                        />
                        <div className="flex items-center gap-3">
                            <Button
                                type="button"
                                size="sm"
                                onClick={handleGenerate}
                                disabled={aiLoading || !aiPrompt.trim()}
                                className="bg-primary font-bold text-primary-foreground"
                            >
                                {aiLoading ? (
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                ) : (
                                    <Sparkles className="mr-2 h-4 w-4" />
                                )}
                                {aiLoading
                                    ? t('personal.detail.aiGenerating')
                                    : t('personal.detail.aiGenerate')}
                            </Button>
                            {aiError && (
                                <p className="text-xs text-destructive">
                                    {aiError}
                                </p>
                            )}
                        </div>
                    </>
                ) : (
                    <p className="text-xs text-muted-foreground">
                        {t('personal.detail.aiNotConfigured')}{' '}
                        <a
                            href="/settings/ai"
                            className="text-primary underline"
                        >
                            {t('personal.detail.aiConfigureProvider')}
                        </a>{' '}
                        {t('personal.detail.aiUseFeature')}
                    </p>
                )}
            </div>

            {extraFields}

            {saveError && (
                <p className="text-sm text-destructive">{saveError}</p>
            )}

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
                {deleteUrl && onDeleted ? (
                    <Button
                        type="button"
                        variant="ghost"
                        onClick={handleDelete}
                        disabled={saving}
                        className="font-bold text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                        <Trash2 className="mr-2 h-4 w-4" /> {t('common.delete')}
                    </Button>
                ) : (
                    <span />
                )}

                <div className="flex gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onCancel}
                        disabled={saving}
                        className="border-border"
                    >
                        {t('common.cancel')}
                    </Button>
                    <Button
                        type="button"
                        onClick={handleSave}
                        disabled={saving || !title.trim()}
                        className="bg-primary font-black text-primary-foreground"
                    >
                        {saving ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : null}
                        {saving
                            ? t('personal.detail.saving')
                            : t('common.save')}
                    </Button>
                </div>
            </div>
        </div>
    );
}
