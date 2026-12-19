import { Head, router } from '@inertiajs/react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/lib/i18n';

interface ArchivedItem {
    id: number;
    title: string;
    archived_at: string | null;
}

export default function Archived({
    items,
    undoable = 0,
}: {
    items: ArchivedItem[];
    undoable?: number;
}) {
    const { t } = useTranslation();
    const [sel, setSel] = useState<number[]>([]);
    const toggle = (id: number) =>
        setSel((s) =>
            s.includes(id) ? s.filter((x) => x !== id) : [...s, id],
        );

    return (
        <>
            <Head title={t('today.archived.title')} />
            <div className="mx-auto flex w-full max-w-2xl flex-col gap-3 p-4">
                <h2 className="text-xl font-black text-foreground">
                    {t('today.archived.title')}
                </h2>
                {undoable > 0 && (
                    <div className="flex items-center justify-between rounded-xl border border-border bg-card p-4">
                        <p className="text-sm text-foreground">
                            {t('today.archived.undoable', { count: undoable })}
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
                {items.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                        {t('today.archived.empty')}
                    </p>
                )}
                {items.map((t) => (
                    <label
                        key={t.id}
                        className="flex items-center gap-3 rounded-lg border border-border bg-card px-3 py-2"
                    >
                        <input
                            type="checkbox"
                            checked={sel.includes(t.id)}
                            onChange={() => toggle(t.id)}
                        />
                        <span className="flex-1 text-sm text-foreground">
                            {t.title}
                        </span>
                        {t.archived_at && (
                            <span className="text-xs text-muted-foreground">
                                {String(t.archived_at).slice(0, 10)}
                            </span>
                        )}
                    </label>
                ))}
                <Button
                    disabled={sel.length === 0}
                    onClick={() =>
                        router.post('/today/archived/restore', { ids: sel })
                    }
                    className="bg-primary font-bold"
                >
                    {sel.length > 0
                        ? t('today.archived.restoreCount', {
                              count: sel.length,
                          })
                        : t('today.archived.restore')}
                </Button>
            </div>
        </>
    );
}
