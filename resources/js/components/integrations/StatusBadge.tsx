import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { ConnectionStatusValue } from '@/types/integrations';

const styles: Record<ConnectionStatusValue, string> = {
    ok: 'bg-primary',
    error: 'bg-destructive',
    expired: 'bg-amber-500',
    unknown: 'bg-muted-foreground',
};

const labels: Record<ConnectionStatusValue, TranslationKey> = {
    ok: 'settings.connections.status.connected',
    error: 'settings.connections.status.error',
    expired: 'settings.connections.status.expired',
    unknown: 'settings.connections.status.untested',
};

export default function StatusBadge({
    status,
    message,
}: {
    status: ConnectionStatusValue;
    message?: string | null;
}) {
    const { t } = useTranslation();

    return (
        <span
            title={message ?? undefined}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-2 py-0.5 text-[11px] font-bold tracking-wider text-muted-foreground uppercase"
        >
            <span className={cn('h-1.5 w-1.5 rounded-full', styles[status])} />
            {t(labels[status])}
        </span>
    );
}
