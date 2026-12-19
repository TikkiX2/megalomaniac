import { router } from '@inertiajs/react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { TranslationKey, TranslationReplacements } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import type { ApprovalRow } from '@/types/integrations';

const accessLabels: Record<ApprovalRow['access'], TranslationKey> = {
    read: 'integrations.access.read',
    write: 'integrations.access.write',
    destructive: 'integrations.access.destructive',
};

const statusLabels: Record<ApprovalRow['status'], TranslationKey> = {
    pending: 'integrations.approval.status.pending',
    approved: 'integrations.approval.status.approved',
    rejected: 'integrations.approval.status.rejected',
    expired: 'integrations.approval.status.expired',
    executed: 'integrations.approval.status.executed',
    failed: 'integrations.approval.status.failed',
};

const accessStyles: Record<ApprovalRow['access'], string> = {
    read: 'border-border text-muted-foreground',
    write: 'border-amber-500/40 text-amber-500',
    destructive: 'border-destructive/40 text-destructive',
};

function relative(
    value: string | null,
    t: (key: TranslationKey, replacements?: TranslationReplacements) => string,
): string {
    if (!value) {
        return '';
    }

    const diffMinutes = Math.round(
        (new Date(value).getTime() - Date.now()) / 60000,
    );
    const future = diffMinutes >= 0;
    const minutes = Math.abs(diffMinutes);

    if (minutes < 1) {
        return t('integrations.approval.relative.justNow');
    }

    if (minutes < 60) {
        return t(
            future
                ? 'integrations.approval.relative.minutesFuture'
                : 'integrations.approval.relative.minutesPast',
            { count: minutes },
        );
    }

    if (minutes < 1440) {
        return t(
            future
                ? 'integrations.approval.relative.hoursFuture'
                : 'integrations.approval.relative.hoursPast',
            { count: Math.round(minutes / 60) },
        );
    }

    return t(
        future
            ? 'integrations.approval.relative.daysFuture'
            : 'integrations.approval.relative.daysPast',
        { count: Math.round(minutes / 1440) },
    );
}

export default function ApprovalCard({
    approval,
    pending = true,
}: {
    approval: ApprovalRow;
    pending?: boolean;
}) {
    const { t } = useTranslation();
    const [note, setNote] = useState('');
    const [processing, setProcessing] = useState(false);

    const decide = (decision: 'approve' | 'reject') => {
        setProcessing(true);
        router.post(
            `/integrations/approvals/${approval.id}/${decision}`,
            { note: note || null },
            { preserveScroll: true, onFinish: () => setProcessing(false) },
        );
    };

    return (
        <div className="space-y-3 rounded-xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                    <p className="text-sm font-bold text-foreground">
                        {approval.summary}
                    </p>
                    <p className="text-xs text-muted-foreground">
                        {approval.connection_name} · {approval.action_key}
                    </p>
                </div>
                <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-widest uppercase ${accessStyles[approval.access]}`}
                >
                    {t(accessLabels[approval.access])}
                </span>
            </div>

            {approval.rationale && (
                <p className="rounded-lg bg-background/60 p-2 text-xs text-muted-foreground italic">
                    “{approval.rationale}”
                </p>
            )}

            <div className="overflow-hidden rounded-lg border border-border">
                <table className="w-full text-left text-xs">
                    <tbody>
                        {Object.entries(approval.params).map(([key, value]) => (
                            <tr
                                key={key}
                                className="border-b border-border last:border-0"
                            >
                                <td className="w-1/3 bg-background/40 px-2 py-1 font-mono text-muted-foreground">
                                    {key}
                                </td>
                                <td className="px-2 py-1 font-mono break-all text-foreground">
                                    {typeof value === 'string'
                                        ? value === '[redacted]'
                                            ? '•••'
                                            : value
                                        : JSON.stringify(value)}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {pending ? (
                <div className="flex flex-wrap items-center gap-2">
                    <Input
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder={t('integrations.approval.notePlaceholder')}
                        className="h-8 max-w-xs border-border bg-background text-xs"
                    />
                    <Button
                        size="sm"
                        className="bg-primary font-bold"
                        disabled={processing}
                        onClick={() => decide('approve')}
                    >
                        {t('integrations.approval.approve')}
                    </Button>
                    <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive"
                        disabled={processing}
                        onClick={() => decide('reject')}
                    >
                        {t('integrations.approval.reject')}
                    </Button>
                    {approval.expires_at && (
                        <span className="text-[11px] text-muted-foreground">
                            {t('integrations.approval.expires', {
                                time: relative(approval.expires_at, t),
                            })}
                        </span>
                    )}
                </div>
            ) : (
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span className="font-bold tracking-widest uppercase">
                        {t(statusLabels[approval.status])}
                    </span>
                    {approval.decision_note && (
                        <span>· {approval.decision_note}</span>
                    )}
                    {approval.decided_at && (
                        <span>· {relative(approval.decided_at, t)}</span>
                    )}
                </div>
            )}
        </div>
    );
}
