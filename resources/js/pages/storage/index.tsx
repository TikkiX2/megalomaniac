import { Head, router, usePage } from '@inertiajs/react';
import {
    Download,
    FolderPlus,
    Link2,
    Pencil,
    Trash2,
    Upload,
} from 'lucide-react';
import { useState } from 'react';
import Heading from '@/components/heading';
import EmptyState from '@/components/integrations/EmptyState';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useTranslation } from '@/lib/i18n';
import type { SharedData } from '@/types';
import type { FlashProps } from '@/types/integrations';

interface Entry {
    path: string;
    name: string;
    type: 'dir' | 'file';
    size: number | null;
    last_modified: number | null;
}

interface StorageIndexProps {
    disks: { id: number; name: string; kind: string }[];
    selectedDisk: number;
    path: string;
    entries: Entry[];
    flash: FlashProps;
}

function humanSize(size: number | null, locale: 'es' | 'en'): string {
    if (size === null) {
        return '—';
    }

    if (size < 1024) {
        return `${size} B`;
    }

    const formatter = new Intl.NumberFormat(
        locale === 'en' ? 'en-US' : 'es-AR',
        {
            minimumFractionDigits: 1,
            maximumFractionDigits: 1,
        },
    );

    if (size < 1024 * 1024) {
        return `${formatter.format(size / 1024)} KB`;
    }

    return `${formatter.format(size / 1024 / 1024)} MB`;
}

export default function StorageIndex() {
    const { t, locale } = useTranslation();
    const { disks, selectedDisk, path, entries, flash } = usePage<
        SharedData & StorageIndexProps
    >().props;
    const [uploading, setUploading] = useState(false);
    const [folderName, setFolderName] = useState('');

    const go = (nextPath: string, disk = selectedDisk) => {
        router.get(
            '/storage',
            { disk, path: nextPath },
            { preserveState: false },
        );
    };

    const upload = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];

        if (!file || !selectedDisk) {
            return;
        }

        setUploading(true);
        router.post(
            '/storage/upload',
            { disk_id: selectedDisk, path, file },
            {
                forceFormData: true,
                preserveScroll: true,
                onFinish: () => setUploading(false),
            },
        );
    };

    const mkdir = () => {
        if (!folderName) {
            return;
        }

        router.post(
            '/storage/mkdir',
            {
                disk_id: selectedDisk,
                path: `${path.replace(/\/$/, '')}/${folderName}`,
            },
            {
                preserveScroll: true,
                onSuccess: () => setFolderName(''),
            },
        );
    };

    const rename = (entry: Entry) => {
        const target = window.prompt(t('storage.prompt.rename'), entry.path);

        if (!target || target === entry.path) {
            return;
        }

        router.post(
            '/storage/move',
            { disk_id: selectedDisk, from: entry.path, to: target },
            { preserveScroll: true },
        );
    };

    const remove = (entry: Entry) => {
        if (!window.confirm(t('storage.confirmDelete', { name: entry.name }))) {
            return;
        }

        router.delete('/storage/file', {
            data: {
                disk_id: selectedDisk,
                path: entry.path,
                recursive: entry.type === 'dir',
            },
            preserveScroll: true,
        });
    };

    const share = async (entry: Entry) => {
        const response = await fetch('/storage/share', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
                'X-CSRF-TOKEN': decodeURIComponent(
                    document.cookie.match(/XSRF-TOKEN=([^;]+)/)?.[1] ?? '',
                ),
            },
            body: JSON.stringify({ disk_id: selectedDisk, path: entry.path }),
        });

        const payload = await response.json();

        window.alert(
            payload.ok
                ? payload.url
                : (payload.error ?? t('storage.shareError')),
        );
    };

    const segments = path.split('/').filter(Boolean);

    return (
        <>
            <Head title={t('storage.metaTitle')} />

            <div className="mx-auto max-w-4xl space-y-5 px-4 py-6">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <Heading
                        title={t('storage.title')}
                        description={t('storage.description')}
                    />
                    {disks.length > 0 && (
                        <Select
                            value={String(selectedDisk)}
                            onValueChange={(value) => go('/', Number(value))}
                        >
                            <SelectTrigger className="w-56 border-border bg-card">
                                <SelectValue
                                    placeholder={t('storage.diskPlaceholder')}
                                />
                            </SelectTrigger>
                            <SelectContent>
                                {disks.map((disk) => (
                                    <SelectItem
                                        key={disk.id}
                                        value={String(disk.id)}
                                    >
                                        {disk.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    )}
                </div>

                {flash?.success && (
                    <div className="rounded-xl border border-primary/30 bg-primary/10 p-3 text-sm text-primary">
                        {flash.success}
                    </div>
                )}
                {flash?.error && (
                    <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                        {flash.error}
                    </div>
                )}

                {disks.length === 0 ? (
                    <EmptyState
                        title={t('storage.emptyDisksTitle')}
                        description={t('storage.emptyDisksDesc')}
                        action={
                            <Button asChild className="bg-primary font-bold">
                                <a href="/settings/connections">
                                    {t('storage.goConnections')}
                                </a>
                            </Button>
                        }
                    />
                ) : (
                    <>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            <button
                                type="button"
                                className="hover:text-primary"
                                onClick={() => go('/')}
                            >
                                {t('storage.root')}
                            </button>
                            {segments.map((segment, index) => (
                                <span
                                    key={segment + index}
                                    className="flex items-center gap-2"
                                >
                                    /
                                    <button
                                        type="button"
                                        className="hover:text-primary"
                                        onClick={() =>
                                            go(
                                                '/' +
                                                    segments
                                                        .slice(0, index + 1)
                                                        .join('/'),
                                            )
                                        }
                                    >
                                        {segment}
                                    </button>
                                </span>
                            ))}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-xs text-muted-foreground hover:bg-accent">
                                <Upload className="h-4 w-4" />
                                {uploading
                                    ? t('storage.uploading')
                                    : t('storage.uploadFile')}
                                <input
                                    type="file"
                                    className="hidden"
                                    onChange={upload}
                                    disabled={uploading}
                                />
                            </label>
                            <div className="flex items-center gap-1">
                                <Input
                                    value={folderName}
                                    onChange={(e) =>
                                        setFolderName(e.target.value)
                                    }
                                    placeholder={t(
                                        'storage.newFolderPlaceholder',
                                    )}
                                    className="h-8 w-40 border-border bg-card text-xs"
                                />
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={mkdir}
                                >
                                    <FolderPlus className="h-4 w-4" />
                                </Button>
                            </div>
                        </div>

                        {entries.length === 0 ? (
                            <EmptyState
                                title={t('storage.emptyFolderTitle')}
                                description={t('storage.emptyFolderDesc')}
                            />
                        ) : (
                            <Card className="border-border bg-card">
                                <CardContent className="pt-4">
                                    <table className="w-full text-left text-sm">
                                        <thead>
                                            <tr className="border-b border-border text-[10px] tracking-widest text-muted-foreground uppercase">
                                                <th className="pb-2">
                                                    {t('storage.table.name')}
                                                </th>
                                                <th className="pb-2">
                                                    {t('storage.table.size')}
                                                </th>
                                                <th className="pb-2 text-right">
                                                    {t('storage.table.actions')}
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {entries.map((entry) => (
                                                <tr
                                                    key={entry.path}
                                                    className="border-b border-border last:border-0"
                                                >
                                                    <td className="py-2">
                                                        {entry.type ===
                                                        'dir' ? (
                                                            <button
                                                                type="button"
                                                                className="font-bold text-foreground hover:text-primary"
                                                                onClick={() =>
                                                                    go(
                                                                        entry.path,
                                                                    )
                                                                }
                                                            >
                                                                📁 {entry.name}
                                                            </button>
                                                        ) : (
                                                            <span className="text-foreground">
                                                                {entry.name}
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="py-2 text-xs text-muted-foreground">
                                                        {humanSize(
                                                            entry.size,
                                                            locale,
                                                        )}
                                                    </td>
                                                    <td className="py-2">
                                                        <div className="flex justify-end gap-1">
                                                            {entry.type ===
                                                                'file' && (
                                                                <Button
                                                                    size="sm"
                                                                    variant="ghost"
                                                                    asChild
                                                                    aria-label={t(
                                                                        'storage.action.download',
                                                                    )}
                                                                >
                                                                    <a
                                                                        href={`/storage/download?disk_id=${selectedDisk}&path=${encodeURIComponent(entry.path)}`}
                                                                    >
                                                                        <Download className="h-4 w-4" />
                                                                    </a>
                                                                </Button>
                                                            )}
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                onClick={() =>
                                                                    share(entry)
                                                                }
                                                                aria-label={t(
                                                                    'storage.action.share',
                                                                )}
                                                            >
                                                                <Link2 className="h-4 w-4" />
                                                            </Button>
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                onClick={() =>
                                                                    rename(
                                                                        entry,
                                                                    )
                                                                }
                                                                aria-label={t(
                                                                    'storage.action.rename',
                                                                )}
                                                            >
                                                                <Pencil className="h-4 w-4" />
                                                            </Button>
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                className="text-destructive"
                                                                onClick={() =>
                                                                    remove(
                                                                        entry,
                                                                    )
                                                                }
                                                                aria-label={t(
                                                                    'common.delete',
                                                                )}
                                                            >
                                                                <Trash2 className="h-4 w-4" />
                                                            </Button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </CardContent>
                            </Card>
                        )}
                    </>
                )}
            </div>
        </>
    );
}
