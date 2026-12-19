import { Head, router } from '@inertiajs/react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { csrfHeaders } from '@/lib/csrf';
import { useTranslation } from '@/lib/i18n';

export default function BulkArchive() {
    const { t } = useTranslation();
    const [filter, setFilter] = useState('older_than');
    const [days, setDays] = useState(30);
    const [projectId, setProjectId] = useState('');
    const [preview, setPreview] = useState<{
        total: number;
        primeros: string[];
    } | null>(null);
    const [confirmed, setConfirmed] = useState(false);
    const [done, setDone] = useState(false);

    const payload = () => ({
        filter,
        days: filter === 'older_than' ? days : undefined,
        project_id:
            filter === 'project' && projectId ? Number(projectId) : undefined,
    });

    const ver = async () => {
        setDone(false);
        setConfirmed(false);
        const r = await fetch('/today/bulk-archive/preview', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                ...csrfHeaders(),
            },
            body: JSON.stringify(payload()),
        });
        if (r.ok) setPreview(await r.json());
    };

    const ejecutar = () => {
        router.post(
            '/today/bulk-archive/run',
            { ...payload(), confirmed: true },
            {
                onSuccess: () => {
                    setDone(true);
                    setPreview(null);
                    setConfirmed(false);
                },
            },
        );
    };

    return (
        <>
            <Head title={t('today.bulkArchive.title')} />
            <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4">
                <h2 className="text-xl font-black text-foreground">
                    {t('today.bulkArchive.title')}
                </h2>
                <Select value={filter} onValueChange={setFilter}>
                    <SelectTrigger className="border-border bg-card">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="nunca">
                            {t('today.bulkArchive.filter.nunca')}
                        </SelectItem>
                        <SelectItem value="older_than">
                            {t('today.bulkArchive.filter.olderThan')}
                        </SelectItem>
                        <SelectItem value="project">
                            {t('today.bulkArchive.filter.project')}
                        </SelectItem>
                        <SelectItem value="all">
                            {t('today.bulkArchive.filter.all')}
                        </SelectItem>
                    </SelectContent>
                </Select>

                {filter === 'older_than' && (
                    <label className="flex items-center gap-2 text-sm text-muted-foreground">
                        {t('today.bulkArchive.days')}
                        <Input
                            type="number"
                            min={1}
                            value={days}
                            onChange={(e) => setDays(Number(e.target.value))}
                            className="w-24 border-border bg-card"
                        />
                    </label>
                )}
                {filter === 'project' && (
                    <label className="flex items-center gap-2 text-sm text-muted-foreground">
                        {t('today.bulkArchive.projectId')}
                        <Input
                            type="number"
                            min={1}
                            value={projectId}
                            onChange={(e) => setProjectId(e.target.value)}
                            className="w-32 border-border bg-card"
                        />
                    </label>
                )}

                <Button variant="outline" onClick={ver}>
                    {t('today.bulkArchive.preview')}
                </Button>

                {preview && (
                    <div className="rounded-xl border border-border bg-card p-4">
                        <p className="text-sm font-bold text-foreground">
                            {t('today.bulkArchive.previewTotal', {
                                count: preview.total,
                            })}
                        </p>
                        {preview.primeros.map((title) => (
                            <p
                                key={title}
                                className="text-xs text-muted-foreground"
                            >
                                {title}
                            </p>
                        ))}
                        <label className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                            <input
                                type="checkbox"
                                checked={confirmed}
                                onChange={(e) => setConfirmed(e.target.checked)}
                            />
                            {t('today.bulkArchive.confirm')}
                        </label>
                        <Button
                            disabled={!confirmed || preview.total === 0}
                            onClick={ejecutar}
                            className="mt-3 bg-primary font-black"
                        >
                            {t('today.bulkArchive.run', {
                                count: preview.total,
                            })}
                        </Button>
                    </div>
                )}

                {done && (
                    <div className="flex items-center justify-between rounded-xl border border-border bg-card p-4">
                        <p className="text-sm text-foreground">
                            {t('today.bulkArchive.done')}
                        </p>
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() => router.post('/today/archived/undo')}
                        >
                            {t('today.archived.undo')}
                        </Button>
                    </div>
                )}
            </div>
        </>
    );
}
