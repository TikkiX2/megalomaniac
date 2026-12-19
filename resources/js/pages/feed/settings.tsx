import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import Heading from '@/components/heading';
import EmptyState from '@/components/integrations/EmptyState';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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

interface SourceRow {
    id: number;
    kind: string;
    name: string;
    config: Record<string, unknown>;
    enabled: boolean;
    connection_id: number | null;
    fetch_error: string | null;
    last_fetched_at: string | null;
}

interface SettingsProps {
    sources: SourceRow[];
    connections: { id: number; name: string; kind: string }[];
    digestHour: number;
    flash: FlashProps;
}

interface SourceForm {
    kind: 'rss' | 'hackernews' | 'reddit' | 'youtube';
    name: string;
    url: string;
    subreddit: string;
    sort: string;
    channel_ids: string;
    connection_id: string;
}

function blankForm(): SourceForm {
    return {
        kind: 'rss',
        name: '',
        url: '',
        subreddit: '',
        sort: 'hot',
        channel_ids: '',
        connection_id: '',
    };
}

export default function FeedSettings() {
    const { t } = useTranslation();
    const { sources, connections, digestHour, flash } = usePage<
        SharedData & SettingsProps
    >().props;
    const form = useForm<SourceForm>(blankForm());
    const [processing, setProcessing] = useState(false);

    const submit = () => {
        const config =
            form.data.kind === 'rss'
                ? { url: form.data.url }
                : form.data.kind === 'hackernews'
                  ? { url: 'https://news.ycombinator.com/rss' }
                  : form.data.kind === 'reddit'
                    ? { subreddit: form.data.subreddit, sort: form.data.sort }
                    : {
                          channel_ids: form.data.channel_ids
                              .split(',')
                              .map((id) => id.trim())
                              .filter(Boolean),
                      };

        setProcessing(true);
        router.post(
            '/feed/sources',
            {
                kind: form.data.kind,
                name: form.data.name,
                config,
                connection_id: form.data.connection_id || null,
                enabled: true,
            },
            {
                preserveScroll: true,
                onSuccess: () => form.setData(blankForm()),
                onFinish: () => setProcessing(false),
            },
        );
    };

    const toggle = (source: SourceRow) => {
        router.patch(
            `/feed/sources/${source.id}`,
            { enabled: !source.enabled },
            { preserveScroll: true },
        );
    };

    const remove = (source: SourceRow) => {
        if (
            !window.confirm(
                t('feed.settings.confirmDelete', { name: source.name }),
            )
        ) {
            return;
        }

        router.delete(`/feed/sources/${source.id}`, { preserveScroll: true });
    };

    const needsConnection =
        form.data.kind === 'reddit' || form.data.kind === 'youtube';

    return (
        <>
            <Head title={t('feed.settings.metaTitle')} />

            <div className="mx-auto max-w-3xl space-y-6 px-4 py-6">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <Heading
                        title={t('feed.settings.title')}
                        description={t('feed.settings.description', {
                            hour: digestHour,
                        })}
                    />
                    <Button variant="outline" asChild>
                        <Link href="/feed">{t('feed.settings.back')}</Link>
                    </Button>
                </div>

                {flash?.success && (
                    <div className="rounded-xl border border-primary/30 bg-primary/10 p-3 text-sm text-primary">
                        {flash.success}
                    </div>
                )}

                <Card className="border-border bg-card">
                    <CardContent className="space-y-4 pt-4">
                        <p className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                            {t('feed.settings.newSource')}
                        </p>
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1">
                                <Label>{t('feed.settings.type')}</Label>
                                <Select
                                    value={form.data.kind}
                                    onValueChange={(value) =>
                                        form.setData(
                                            'kind',
                                            value as SourceForm['kind'],
                                        )
                                    }
                                >
                                    <SelectTrigger className="border-border bg-background">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="rss">
                                            RSS / Atom
                                        </SelectItem>
                                        <SelectItem value="hackernews">
                                            Hacker News
                                        </SelectItem>
                                        <SelectItem value="reddit">
                                            Reddit
                                        </SelectItem>
                                        <SelectItem value="youtube">
                                            YouTube
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="source-name">
                                    {t('feed.settings.name')}
                                </Label>
                                <Input
                                    id="source-name"
                                    value={form.data.name}
                                    onChange={(e) =>
                                        form.setData('name', e.target.value)
                                    }
                                    className="border-border bg-background"
                                />
                                {form.errors.name && (
                                    <p className="text-xs text-destructive">
                                        {form.errors.name}
                                    </p>
                                )}
                            </div>

                            {form.data.kind === 'rss' && (
                                <div className="space-y-1 sm:col-span-2">
                                    <Label htmlFor="source-url">
                                        {t('feed.settings.feedUrl')}
                                    </Label>
                                    <Input
                                        id="source-url"
                                        value={form.data.url}
                                        onChange={(e) =>
                                            form.setData('url', e.target.value)
                                        }
                                        placeholder="https://blog.example/feed.xml"
                                        className="border-border bg-background"
                                    />
                                </div>
                            )}

                            {form.data.kind === 'reddit' && (
                                <>
                                    <div className="space-y-1">
                                        <Label htmlFor="source-subreddit">
                                            {t('feed.settings.subreddit')}
                                        </Label>
                                        <Input
                                            id="source-subreddit"
                                            value={form.data.subreddit}
                                            onChange={(e) =>
                                                form.setData(
                                                    'subreddit',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="laravel"
                                            className="border-border bg-background"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <Label>{t('feed.settings.sort')}</Label>
                                        <Select
                                            value={form.data.sort}
                                            onValueChange={(value) =>
                                                form.setData('sort', value)
                                            }
                                        >
                                            <SelectTrigger className="border-border bg-background">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="hot">
                                                    {t('feed.settings.sortHot')}
                                                </SelectItem>
                                                <SelectItem value="new">
                                                    {t('feed.settings.sortNew')}
                                                </SelectItem>
                                                <SelectItem value="top">
                                                    {t('feed.settings.sortTop')}
                                                </SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </>
                            )}

                            {form.data.kind === 'youtube' && (
                                <div className="space-y-1 sm:col-span-2">
                                    <Label htmlFor="source-channels">
                                        {t('feed.settings.channelIds')}
                                    </Label>
                                    <Input
                                        id="source-channels"
                                        value={form.data.channel_ids}
                                        onChange={(e) =>
                                            form.setData(
                                                'channel_ids',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="UC1, UC2"
                                        className="border-border bg-background"
                                    />
                                </div>
                            )}

                            {needsConnection && (
                                <div className="space-y-1 sm:col-span-2">
                                    <Label>
                                        {t('feed.settings.connection', {
                                            kind: form.data.kind,
                                        })}
                                    </Label>
                                    <Select
                                        value={form.data.connection_id}
                                        onValueChange={(value) =>
                                            form.setData('connection_id', value)
                                        }
                                    >
                                        <SelectTrigger className="border-border bg-background">
                                            <SelectValue
                                                placeholder={t(
                                                    'feed.settings.connectionPlaceholder',
                                                )}
                                            />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {connections
                                                .filter(
                                                    (connection) =>
                                                        connection.kind ===
                                                        form.data.kind,
                                                )
                                                .map((connection) => (
                                                    <SelectItem
                                                        key={connection.id}
                                                        value={String(
                                                            connection.id,
                                                        )}
                                                    >
                                                        {connection.name}
                                                    </SelectItem>
                                                ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}
                        </div>

                        <div className="flex justify-end">
                            <Button
                                onClick={submit}
                                disabled={processing}
                                className="bg-primary font-bold"
                            >
                                {t('feed.settings.addSource')}
                            </Button>
                        </div>
                    </CardContent>
                </Card>

                {sources.length === 0 ? (
                    <EmptyState
                        title={t('feed.settings.emptyTitle')}
                        description={t('feed.settings.emptyDesc')}
                    />
                ) : (
                    <div className="space-y-2">
                        {sources.map((source) => (
                            <Card
                                key={source.id}
                                className="border-border bg-card"
                            >
                                <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-4">
                                    <div>
                                        <p className="text-sm font-bold text-foreground">
                                            {source.name}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            {source.kind}
                                            {source.enabled
                                                ? ''
                                                : ` · ${t('feed.settings.paused')}`}
                                            {source.fetch_error
                                                ? ` · ${t('feed.settings.error', { error: source.fetch_error })}`
                                                : ''}
                                        </p>
                                    </div>
                                    <div className="flex gap-2">
                                        <Button
                                            size="sm"
                                            variant="ghost"
                                            onClick={() => toggle(source)}
                                        >
                                            {source.enabled
                                                ? t('feed.settings.pause')
                                                : t('feed.settings.activate')}
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="ghost"
                                            className="text-destructive"
                                            onClick={() => remove(source)}
                                        >
                                            {t('common.delete')}
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}
            </div>
        </>
    );
}
