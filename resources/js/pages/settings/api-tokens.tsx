import { Form, Head, router } from '@inertiajs/react';
import { useState } from 'react';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useTranslation } from '@/lib/i18n';

interface ApiToken {
    id: string;
    name: string;
    created_at: string;
}

export default function ApiTokensSettings({
    tokens,
    flash_token,
}: {
    tokens: ApiToken[];
    flash_token?: string;
}) {
    const { t, locale } = useTranslation();
    const [showToken, setShowToken] = useState(!!flash_token);
    const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
    const dateLocale = locale === 'en' ? 'en-US' : 'es-AR';

    const handleDelete = (tokenId: string) => {
        router.delete(`/settings/api-keys/${tokenId}`);
        setConfirmDelete(null);
    };

    return (
        <>
            <Head title={t('settings.apiKeys.metaTitle')} />

            <h1 className="sr-only">{t('settings.apiKeys.srTitle')}</h1>

            <div className="space-y-6">
                <Heading
                    variant="small"
                    title={t('settings.apiKeys.title')}
                    description={t('settings.apiKeys.description')}
                />

                {showToken && flash_token && (
                    <div className="space-y-3 rounded-xl border border-primary/30 bg-primary/10 p-4">
                        <h3 className="flex items-center gap-2 text-sm font-black tracking-widest text-primary uppercase">
                            <span className="material-symbols-outlined text-[18px]">
                                key
                            </span>
                            {t('settings.apiKeys.tokenCreated')}
                        </h3>
                        <div className="rounded-lg border border-border bg-background p-3 font-mono text-sm break-all text-foreground">
                            {flash_token}
                        </div>
                        <p className="text-xs text-muted-foreground">
                            {t('settings.apiKeys.copyNow')}
                        </p>
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                                navigator.clipboard.writeText(flash_token);
                            }}
                        >
                            {t('settings.apiKeys.copyToClipboard')}
                        </Button>
                        <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setShowToken(false)}
                        >
                            {t('settings.apiKeys.dismiss')}
                        </Button>
                    </div>
                )}

                <div className="space-y-4 rounded-xl border border-border bg-card p-4">
                    <h3 className="flex items-center gap-2 text-sm font-black tracking-widest text-foreground uppercase">
                        <span className="material-symbols-outlined text-[18px] text-primary">
                            add_circle
                        </span>
                        {t('settings.apiKeys.createTitle')}
                    </h3>

                    <Form
                        method="post"
                        action="/settings/api-keys"
                        options={{ preserveScroll: true }}
                        className="flex items-end gap-3"
                    >
                        {({ processing, errors }) => (
                            <>
                                <div className="grid flex-1 gap-2">
                                    <Label htmlFor="name">
                                        {t('settings.apiKeys.keyName')}
                                    </Label>
                                    <Input
                                        id="name"
                                        name="name"
                                        type="text"
                                        className="bg-background"
                                        placeholder={t(
                                            'settings.apiKeys.keyNamePlaceholder',
                                        )}
                                        required
                                    />
                                    <InputError
                                        className="mt-1"
                                        message={errors.name}
                                    />
                                </div>
                                <Button
                                    disabled={processing}
                                    data-test="create-token-button"
                                >
                                    {t('settings.apiKeys.generate')}
                                </Button>
                            </>
                        )}
                    </Form>
                </div>

                <div className="space-y-4 rounded-xl border border-border bg-card p-4">
                    <h3 className="flex items-center gap-2 text-sm font-black tracking-widest text-foreground uppercase">
                        <span className="material-symbols-outlined text-[18px] text-primary">
                            vpn_key
                        </span>
                        {t('settings.apiKeys.activeKeys')}
                    </h3>

                    {tokens.length === 0 ? (
                        <p className="py-4 text-center text-sm text-muted-foreground">
                            {t('settings.apiKeys.empty')}
                        </p>
                    ) : (
                        <div className="space-y-2">
                            {tokens.map((token) => (
                                <div
                                    key={token.id}
                                    className="flex items-center justify-between rounded-lg border border-border bg-background p-3"
                                >
                                    <div className="flex items-center gap-3">
                                        <span className="material-symbols-outlined text-[18px] text-primary">
                                            key
                                        </span>
                                        <div>
                                            <p className="text-sm font-medium text-foreground">
                                                {token.name}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {t('settings.apiKeys.created', {
                                                    date: new Date(
                                                        token.created_at,
                                                    ).toLocaleDateString(
                                                        dateLocale,
                                                    ),
                                                })}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {confirmDelete === token.id ? (
                                            <>
                                                <Button
                                                    size="sm"
                                                    variant="destructive"
                                                    onClick={() =>
                                                        handleDelete(token.id)
                                                    }
                                                    data-test="confirm-delete-token"
                                                >
                                                    {t('common.delete')}
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() =>
                                                        setConfirmDelete(null)
                                                    }
                                                >
                                                    {t('common.cancel')}
                                                </Button>
                                            </>
                                        ) : (
                                            <Button
                                                size="sm"
                                                variant="ghost"
                                                className="text-destructive hover:text-destructive"
                                                onClick={() =>
                                                    setConfirmDelete(token.id)
                                                }
                                                aria-label={t(
                                                    'settings.apiKeys.deleteToken',
                                                )}
                                                data-test="delete-token-button"
                                            >
                                                <span className="material-symbols-outlined text-[16px]">
                                                    delete
                                                </span>
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="space-y-3 rounded-xl border border-border bg-card p-4">
                    <h3 className="flex items-center gap-2 text-sm font-black tracking-widest text-foreground uppercase">
                        <span className="material-symbols-outlined text-[18px] text-primary">
                            info
                        </span>
                        {t('settings.apiKeys.usageTitle')}
                    </h3>
                    <div className="space-y-2 text-sm text-muted-foreground">
                        <p>
                            <strong className="text-foreground">
                                REST API:
                            </strong>{' '}
                            <code className="rounded bg-background px-1.5 py-0.5 text-xs">
                                Authorization: Bearer {'{token}'}
                            </code>
                        </p>
                        <p>
                            <strong className="text-foreground">
                                MCP Server:
                            </strong>{' '}
                            {t('settings.apiKeys.mcpUsage')}{' '}
                            <code className="rounded bg-background px-1.5 py-0.5 text-xs">
                                POST /mcp/megalomaniac
                            </code>
                        </p>
                    </div>
                </div>
            </div>
        </>
    );
}
