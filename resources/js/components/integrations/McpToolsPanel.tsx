import { useCallback, useEffect, useState } from 'react';
import { csrfHeaders } from '@/lib/csrf';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';

interface McpTool {
    name: string;
    title: string | null;
    description: string | null;
    access: 'read' | 'write' | 'destructive';
    enabled: boolean;
}

interface DiscoverResponse {
    ok: boolean;
    authorization_required?: boolean;
    connect_url?: string;
    error?: string;
    tools?: McpTool[];
    resources?: { uri: string; name: string; mime_type: string | null }[];
    prompts?: { name: string; description: string | null }[];
}

const accessStyles: Record<McpTool['access'], string> = {
    read: 'border-border text-muted-foreground',
    write: 'border-amber-500/40 text-amber-500',
    destructive: 'border-destructive/40 text-destructive',
};

const accessLabels: Record<McpTool['access'], TranslationKey> = {
    read: 'settings.connections.access.read',
    write: 'settings.connections.access.write',
    destructive: 'settings.connections.access.destructive',
};

export default function McpToolsPanel({
    connectionId,
}: {
    connectionId: number;
}) {
    const { t } = useTranslation();
    const [data, setData] = useState<DiscoverResponse | null>(null);
    const [loading, setLoading] = useState(true);

    const fetchData = useCallback(async (): Promise<DiscoverResponse> => {
        try {
            const response = await fetch(
                `/settings/connections/${connectionId}/discover`,
                {
                    headers: {
                        'X-Requested-With': 'XMLHttpRequest',
                        Accept: 'application/json',
                    },
                },
            );

            return (await response.json()) as DiscoverResponse;
        } catch {
            return {
                ok: false,
                error: t('settings.connections.mcp.error'),
            };
        }
    }, [connectionId, t]);

    useEffect(() => {
        let cancelled = false;

        void fetchData().then((result) => {
            if (!cancelled) {
                setData(result);
                setLoading(false);
            }
        });

        return () => {
            cancelled = true;
        };
    }, [fetchData]);

    const refresh = async () => {
        setLoading(true);
        setData(await fetchData());
        setLoading(false);
    };

    const toggle = async (name: string) => {
        if (!data?.tools) {
            return;
        }

        const enabled = data.tools
            .filter((tool) =>
                tool.name === name ? !tool.enabled : tool.enabled,
            )
            .map((tool) => tool.name);

        setData({
            ...data,
            tools: data.tools.map((tool) =>
                tool.name === name ? { ...tool, enabled: !tool.enabled } : tool,
            ),
        });

        await fetch(`/settings/connections/${connectionId}/tools`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
                ...csrfHeaders(),
            },
            body: JSON.stringify({ enabled_tools: enabled }),
        });
    };

    return (
        <div className="space-y-3 rounded-lg border border-border bg-background/50 p-3">
            <div className="flex items-center justify-between">
                <p className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                    {t('settings.connections.mcp.title')}
                </p>
                <button
                    type="button"
                    onClick={() => void refresh()}
                    className="text-xs text-primary hover:underline"
                    disabled={loading}
                >
                    {loading
                        ? t('settings.connections.mcp.discovering')
                        : t('settings.connections.mcp.rediscover')}
                </button>
            </div>

            {!data && loading && (
                <p className="text-xs text-muted-foreground">
                    {t('settings.connections.mcp.connecting')}
                </p>
            )}

            {data?.authorization_required && (
                <div className="space-y-2 rounded-lg border border-primary/30 bg-primary/10 p-3 text-xs text-primary">
                    <p>{t('settings.connections.mcp.authRequired')}</p>
                    <a href={data.connect_url} className="font-bold underline">
                        {t('settings.connections.mcp.connectNow')}
                    </a>
                </div>
            )}

            {data?.error && (
                <p className="text-xs text-destructive">{data.error}</p>
            )}

            {data?.ok && (data.tools?.length ?? 0) === 0 && (
                <p className="text-xs text-muted-foreground">
                    {t('settings.connections.mcp.noTools')}
                </p>
            )}

            {data?.ok &&
                data.tools?.map((tool) => (
                    <label
                        key={tool.name}
                        className="flex items-start gap-2 rounded-md border border-border bg-card p-2 text-xs"
                    >
                        <input
                            type="checkbox"
                            checked={tool.enabled}
                            onChange={() => void toggle(tool.name)}
                            className="mt-0.5"
                        />
                        <span className="flex-1">
                            <span className="flex items-center gap-2">
                                <span className="font-bold text-foreground">
                                    {tool.title ?? tool.name}
                                </span>
                                <span
                                    className={`rounded-full border px-1.5 text-[10px] font-bold uppercase ${accessStyles[tool.access]}`}
                                >
                                    {t(accessLabels[tool.access])}
                                </span>
                            </span>
                            {tool.description && (
                                <span className="mt-0.5 block text-muted-foreground">
                                    {tool.description}
                                </span>
                            )}
                        </span>
                    </label>
                ))}

            {data?.ok && (data.resources?.length ?? 0) > 0 && (
                <div className="space-y-1 text-xs text-muted-foreground">
                    <p className="font-bold tracking-widest uppercase">
                        {t('settings.connections.mcp.resources')}
                    </p>
                    {data.resources?.map((resource) => (
                        <p key={resource.uri}>
                            {resource.name} ·{' '}
                            <span className="font-mono">{resource.uri}</span>
                        </p>
                    ))}
                </div>
            )}

            {data?.ok && (data.prompts?.length ?? 0) > 0 && (
                <div className="space-y-1 text-xs text-muted-foreground">
                    <p className="font-bold tracking-widest uppercase">
                        {t('settings.connections.mcp.prompts')}
                    </p>
                    {data.prompts?.map((prompt) => (
                        <p key={prompt.name}>
                            {prompt.name}
                            {prompt.description
                                ? ` · ${prompt.description}`
                                : ''}
                        </p>
                    ))}
                </div>
            )}
        </div>
    );
}
