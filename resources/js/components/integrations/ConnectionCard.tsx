import { router } from '@inertiajs/react';
import StatusBadge from '@/components/integrations/StatusBadge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import type { TranslationKey, TranslationReplacements } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import type {
    ConnectionCatalogItem,
    ConnectionRow,
} from '@/types/integrations';

function relative(
    value: string | null,
    t: (key: TranslationKey, replacements?: TranslationReplacements) => string,
): string {
    if (!value) {
        return t('settings.connections.relative.never');
    }

    const date = new Date(value);
    const diffMinutes = Math.round((Date.now() - date.getTime()) / 60000);

    if (diffMinutes < 1) {
        return t('settings.connections.relative.justNow');
    }

    if (diffMinutes < 60) {
        return t('settings.connections.relative.minutes', {
            count: diffMinutes,
        });
    }

    const diffHours = Math.round(diffMinutes / 60);

    if (diffHours < 24) {
        return t('settings.connections.relative.hours', { count: diffHours });
    }

    return t('settings.connections.relative.days', {
        count: Math.round(diffHours / 24),
    });
}

export default function ConnectionCard({
    connection,
    catalogItem,
    onEdit,
}: {
    connection: ConnectionRow;
    catalogItem?: ConnectionCatalogItem;
    onEdit: (connection: ConnectionRow) => void;
}) {
    const { t } = useTranslation();

    const toggle = () => {
        router.patch(
            `/settings/connections/${connection.id}`,
            { enabled: !connection.enabled },
            { preserveScroll: true },
        );
    };

    const test = () => {
        router.post(
            '/settings/connections/test',
            { connection_id: connection.id },
            { preserveScroll: true },
        );
    };

    const remove = () => {
        if (
            !window.confirm(
                t('settings.connections.card.confirmDelete', {
                    name: connection.name,
                }),
            )
        ) {
            return;
        }

        router.delete(`/settings/connections/${connection.id}`, {
            preserveScroll: true,
        });
    };

    return (
        <Card className="border-border bg-card">
            <CardHeader className="gap-1">
                <div className="flex items-start justify-between gap-2">
                    <div>
                        <CardTitle className="text-base font-bold">
                            {connection.name}
                        </CardTitle>
                        <CardDescription className="text-xs">
                            {catalogItem?.label ?? connection.kind} ·{' '}
                            {connection.transport}
                        </CardDescription>
                    </div>
                    <StatusBadge
                        status={connection.status}
                        message={connection.status_message}
                    />
                </div>
            </CardHeader>
            <CardContent className="space-y-3">
                <dl className="grid grid-cols-2 gap-1 text-[11px] text-muted-foreground">
                    <dt>{t('settings.connections.card.lastTested')}</dt>
                    <dd>{relative(connection.last_tested_at, t)}</dd>
                    <dt>{t('settings.connections.card.lastUsed')}</dt>
                    <dd>{relative(connection.last_used_at, t)}</dd>
                </dl>

                {!connection.enabled && (
                    <p className="text-xs text-amber-500">
                        {t('settings.connections.card.disabled')}
                    </p>
                )}

                <div className="flex flex-wrap gap-2">
                    {(connection.auth_type === 'oauth2' ||
                        connection.kind === 'mcp') && (
                        <Button
                            size="sm"
                            variant="outline"
                            asChild
                            className="border-primary/40 text-primary"
                        >
                            <a
                                href={
                                    connection.kind === 'mcp'
                                        ? `/integrations/mcp/${connection.id}/connect`
                                        : `/integrations/oauth/${connection.id}/redirect`
                                }
                            >
                                {t('settings.connections.card.connect')}
                            </a>
                        </Button>
                    )}
                    <Button size="sm" variant="outline" onClick={test}>
                        {t('settings.connections.card.test')}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={toggle}>
                        {connection.enabled
                            ? t('settings.connections.card.disable')
                            : t('settings.connections.card.enable')}
                    </Button>
                    <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onEdit(connection)}
                    >
                        {t('settings.connections.card.edit')}
                    </Button>
                    <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive"
                        onClick={remove}
                    >
                        {t('settings.connections.card.delete')}
                    </Button>
                </div>
            </CardContent>
        </Card>
    );
}
