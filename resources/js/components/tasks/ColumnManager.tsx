import {
    ArrowLeft,
    ArrowRight,
    Check,
    MoreHorizontal,
    Pencil,
    Plus,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';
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
import { csrfHeaders } from '@/lib/csrf';
import { useTranslation } from '@/lib/i18n';
import type { BoardColumn } from '@/types/personal';

export const COLUMN_COLORS = [
    'amber',
    'primary',
    'emerald',
    'sky',
    'violet',
    'rose',
    'slate',
] as const;

const DOT_CLASSES: Record<string, string> = {
    amber: 'bg-amber-500',
    primary: 'bg-primary',
    emerald: 'bg-emerald-500',
    sky: 'bg-sky-500',
    violet: 'bg-violet-500',
    rose: 'bg-rose-500',
    slate: 'bg-slate-500',
};

const ACCENT_CLASSES: Record<string, string> = {
    amber: 'border-amber-500/20',
    primary: 'border-primary/30',
    emerald: 'border-emerald-500/20',
    sky: 'border-sky-500/20',
    violet: 'border-violet-500/20',
    rose: 'border-rose-500/20',
    slate: 'border-slate-500/20',
};

export function columnDotClass(color: string): string {
    return DOT_CLASSES[color] ?? DOT_CLASSES.slate;
}

export function columnAccentClass(color: string): string {
    return ACCENT_CLASSES[color] ?? ACCENT_CLASSES.slate;
}

async function send(
    url: string,
    method: string,
    body?: unknown,
): Promise<Response> {
    return fetch(url, {
        method,
        headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...csrfHeaders(),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
}

export function AddColumnButton({
    projectId,
    onCreated,
}: {
    projectId: number | null;
    onCreated: (column: BoardColumn) => void;
}) {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const [label, setLabel] = useState('');
    const [color, setColor] = useState<string>('slate');
    const [isDone, setIsDone] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleCreate = async () => {
        setSaving(true);
        setError(null);

        try {
            const response = await send('/task-board-columns', 'POST', {
                label: label.trim(),
                color,
                is_done: isDone,
                project_id: projectId,
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || t('personal.columns.createError'),
                );
            }

            onCreated(data.column);
            setOpen(false);
            setLabel('');
            setColor('slate');
            setIsDone(false);
        } catch {
            setError(t('personal.columns.createError'));
        } finally {
            setSaving(false);
        }
    };

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                className="flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-card/40 text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
            >
                <Plus className="h-5 w-5" />
                <span className="text-xs font-bold tracking-widest uppercase">
                    {t('personal.columns.add')}
                </span>
            </button>

            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="border-border bg-card text-foreground sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            {t('personal.columns.newTitle')}
                        </DialogTitle>
                        <DialogDescription className="text-muted-foreground">
                            {t('personal.columns.newDescription')}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="flex flex-col gap-4">
                        <div className="flex flex-col gap-2">
                            <Label
                                htmlFor="new-column-label"
                                className="text-muted-foreground"
                            >
                                {t('personal.fields.name')}
                            </Label>
                            <Input
                                id="new-column-label"
                                value={label}
                                onChange={(event) =>
                                    setLabel(event.target.value)
                                }
                                placeholder={t(
                                    'personal.columns.namePlaceholder',
                                )}
                                className="border-border bg-background"
                            />
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label className="text-muted-foreground">
                                {t('personal.fields.color')}
                            </Label>
                            <div className="flex gap-2">
                                {COLUMN_COLORS.map((option) => (
                                    <button
                                        key={option}
                                        type="button"
                                        aria-label={t(
                                            'personal.columns.colorAria',
                                            { color: option },
                                        )}
                                        onClick={() => setColor(option)}
                                        className={`h-7 w-7 rounded-full ${columnDotClass(option)} ring-offset-2 ring-offset-card ${
                                            color === option
                                                ? 'ring-2 ring-primary'
                                                : ''
                                        }`}
                                    />
                                ))}
                            </div>
                        </div>

                        <label className="flex items-center gap-2 text-sm text-foreground">
                            <input
                                type="checkbox"
                                checked={isDone}
                                onChange={(event) =>
                                    setIsDone(event.target.checked)
                                }
                                className="h-4 w-4 accent-primary"
                            />
                            {t('personal.columns.countsAsDone')}
                        </label>

                        {error && (
                            <p className="text-sm text-destructive">{error}</p>
                        )}
                    </div>

                    <DialogFooter className="gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setOpen(false)}
                            className="border-border"
                        >
                            {t('common.cancel')}
                        </Button>
                        <Button
                            type="button"
                            onClick={handleCreate}
                            disabled={saving || !label.trim()}
                            className="bg-primary font-bold text-primary-foreground"
                        >
                            {saving
                                ? t('personal.columns.creating')
                                : t('personal.columns.create')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

export function ColumnMenu({
    column,
    columns,
    taskCount,
    onUpdated,
    onDeleted,
    onReordered,
}: {
    column: BoardColumn;
    columns: BoardColumn[];
    taskCount: number;
    onUpdated: (column: BoardColumn) => void;
    onDeleted: (columnId: number, destinationKey: string | null) => void;
    onReordered: (orderedIds: number[]) => void;
}) {
    const { t } = useTranslation();
    const [renameOpen, setRenameOpen] = useState(false);
    const [label, setLabel] = useState(column.label);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [destination, setDestination] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const index = columns.findIndex((item) => item.id === column.id);
    const canMoveLeft = index > 0;
    const canMoveRight = index >= 0 && index < columns.length - 1;

    const patch = async (payload: Record<string, unknown>) => {
        setBusy(true);
        setError(null);

        try {
            const response = await send(
                `/task-board-columns/${column.id}`,
                'PATCH',
                payload,
            );
            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || t('personal.columns.updateError'),
                );
            }

            onUpdated(data.column);
        } catch {
            setError(t('personal.columns.updateError'));
        } finally {
            setBusy(false);
        }
    };

    const move = async (direction: -1 | 1) => {
        const target = index + direction;
        if (target < 0 || target >= columns.length) {
            return;
        }

        const ordered = columns.map((item) => item.id);
        [ordered[index], ordered[target]] = [ordered[target], ordered[index]];

        setBusy(true);

        try {
            const response = await send(
                '/task-board-columns/reorder',
                'PATCH',
                { ordered_ids: ordered },
            );

            if (!response.ok) {
                throw new Error('reorder failed');
            }

            onReordered(ordered);
        } catch {
            setError(t('personal.columns.reorderError'));
        } finally {
            setBusy(false);
        }
    };

    const handleDelete = async () => {
        setBusy(true);
        setError(null);

        try {
            const response = await send(
                `/task-board-columns/${column.id}`,
                'DELETE',
                destination ? { move_to: destination } : {},
            );

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(
                    data.message || t('personal.columns.deleteError'),
                );
            }

            onDeleted(column.id, destination || null);
            setDeleteOpen(false);
        } catch {
            setError(t('personal.columns.deleteError'));
        } finally {
            setBusy(false);
        }
    };

    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label={t('personal.columns.menuAria', {
                            column: column.label,
                        })}
                        disabled={busy}
                        className="h-6 w-6 text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
                    >
                        <MoreHorizontal className="h-3.5 w-3.5" />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                    <DropdownMenuLabel className="text-xs text-muted-foreground">
                        {column.label}
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                        onClick={() => {
                            setLabel(column.label);
                            setRenameOpen(true);
                        }}
                    >
                        <Pencil className="mr-2 h-3.5 w-3.5" />{' '}
                        {t('personal.columns.rename')}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                        onClick={() => patch({ is_done: !column.is_done })}
                    >
                        <Check className="mr-2 h-3.5 w-3.5" />
                        {column.is_done
                            ? t('personal.columns.notCountsAsDone')
                            : t('personal.columns.countsAsDone')}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                        disabled={!canMoveLeft}
                        onClick={() => move(-1)}
                    >
                        <ArrowLeft className="mr-2 h-3.5 w-3.5" />{' '}
                        {t('personal.columns.moveLeft')}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                        disabled={!canMoveRight}
                        onClick={() => move(1)}
                    >
                        <ArrowRight className="mr-2 h-3.5 w-3.5" />{' '}
                        {t('personal.columns.moveRight')}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                        className="text-destructive focus:text-destructive"
                        onClick={() => {
                            setDestination('');
                            setDeleteOpen(true);
                        }}
                    >
                        <Trash2 className="mr-2 h-3.5 w-3.5" />{' '}
                        {t('common.delete')}
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>

            <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
                <DialogContent className="border-border bg-card text-foreground sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            {t('personal.columns.renameTitle')}
                        </DialogTitle>
                    </DialogHeader>
                    <Input
                        value={label}
                        onChange={(event) => setLabel(event.target.value)}
                        className="border-border bg-background"
                    />
                    {error && (
                        <p className="text-sm text-destructive">{error}</p>
                    )}
                    <DialogFooter className="gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setRenameOpen(false)}
                            className="border-border"
                        >
                            {t('common.cancel')}
                        </Button>
                        <Button
                            type="button"
                            disabled={busy || !label.trim()}
                            onClick={async () => {
                                await patch({ label: label.trim() });
                                setRenameOpen(false);
                            }}
                            className="bg-primary font-bold text-primary-foreground"
                        >
                            {t('common.save')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
                <DialogContent className="border-border bg-card text-foreground sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            {t('personal.columns.deleteTitle', {
                                column: column.label,
                            })}
                        </DialogTitle>
                        <DialogDescription className="text-muted-foreground">
                            {taskCount > 0
                                ? t('personal.columns.deleteWithTasks', {
                                      count: taskCount,
                                  })
                                : t('personal.columns.deleteNoTasks')}
                        </DialogDescription>
                    </DialogHeader>

                    {taskCount > 0 && (
                        <div className="flex flex-col gap-2">
                            <Label className="text-muted-foreground">
                                {t('personal.columns.destinationLabel')}
                            </Label>
                            <Select
                                value={destination}
                                onValueChange={setDestination}
                            >
                                <SelectTrigger className="border-border bg-background">
                                    <SelectValue
                                        placeholder={t(
                                            'personal.columns.destinationPlaceholder',
                                        )}
                                    />
                                </SelectTrigger>
                                <SelectContent>
                                    {columns
                                        .filter((item) => item.id !== column.id)
                                        .map((item) => (
                                            <SelectItem
                                                key={item.id}
                                                value={item.key}
                                            >
                                                {item.label}
                                            </SelectItem>
                                        ))}
                                </SelectContent>
                            </Select>
                        </div>
                    )}

                    {error && (
                        <p className="text-sm text-destructive">{error}</p>
                    )}

                    <DialogFooter className="gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setDeleteOpen(false)}
                            className="border-border"
                        >
                            {t('common.cancel')}
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            disabled={busy}
                            onClick={handleDelete}
                            className="bg-destructive font-bold text-destructive-foreground"
                        >
                            {t('personal.columns.deleteButton')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
