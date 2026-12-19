import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Bookmark,
    ExternalLink,
    EyeOff,
    Newspaper,
    ThumbsDown,
    ThumbsUp,
} from 'lucide-react';
import Heading from '@/components/heading';
import EmptyState from '@/components/integrations/EmptyState';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import type { TranslationKey, TranslationReplacements } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import type { SharedData } from '@/types';
import type { FlashProps } from '@/types/integrations';

interface FeedItemRow {
    id: number;
    title: string;
    url: string;
    summary: string | null;
    source: string | null;
    source_kind: string | null;
    published_at: string | null;
    is_saved: boolean;
    score: number;
}

interface FeedIndexProps {
    digest: { content: string; sent_at: string | null } | null;
    items: FeedItemRow[];
    sources: {
        id: number;
        name: string;
        kind: string;
        enabled: boolean;
        fetch_error: string | null;
        last_fetched_at: string | null;
    }[];
    tab: string;
    hasEmbeddings: boolean;
    flash: FlashProps;
}

function relative(
    value: string | null,
    t: (key: TranslationKey, replacements?: TranslationReplacements) => string,
): string {
    if (!value) {
        return '';
    }

    const minutes = Math.round(
        (Date.now() - new Date(value).getTime()) / 60000,
    );

    if (minutes < 60) {
        return t('feed.relative.minutes', { count: Math.max(1, minutes) });
    }

    return t('feed.relative.hours', { count: Math.round(minutes / 60) });
}

export default function FeedIndex() {
    const { t } = useTranslation();
    const { digest, items, sources, tab, hasEmbeddings, flash } = usePage<
        SharedData & FeedIndexProps
    >().props;

    const signal = (
        item: FeedItemRow,
        type: 'like' | 'dislike' | 'save' | 'hide' | 'open',
    ) => {
        router.post(
            `/feed/items/${item.id}/signal`,
            { signal: type },
            { preserveScroll: true, preserveState: true },
        );
    };

    const open = (item: FeedItemRow) => {
        signal(item, 'open');
        window.open(item.url, '_blank', 'noopener');
    };

    return (
        <>
            <Head title={t('feed.metaTitle')} />

            <div className="mx-auto max-w-3xl space-y-6 px-4 py-6">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <Heading
                        title={t('feed.title')}
                        description={
                            hasEmbeddings
                                ? t('feed.description.embeddings')
                                : t('feed.description.lexical')
                        }
                    />
                    <div className="flex gap-2">
                        <Button variant="outline" asChild>
                            <Link href="/feed/settings">
                                {t('feed.sourcesButton')}
                            </Link>
                        </Button>
                        <Button
                            variant="outline"
                            onClick={() =>
                                router.post(
                                    '/feed/digest',
                                    {},
                                    { preserveScroll: true },
                                )
                            }
                        >
                            {t('feed.generateDigest')}
                        </Button>
                    </div>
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

                {digest && (
                    <Card className="border-primary/30 bg-primary/5">
                        <CardContent className="space-y-2 pt-4">
                            <p className="flex items-center gap-2 text-xs font-black tracking-widest text-primary uppercase">
                                <Newspaper className="h-4 w-4" />{' '}
                                {t('feed.digestTitle')}
                            </p>
                            <pre className="text-sm whitespace-pre-wrap text-foreground">
                                {digest.content}
                            </pre>
                        </CardContent>
                    </Card>
                )}

                <div className="flex gap-2">
                    <Button
                        size="sm"
                        variant={tab === 'all' ? 'default' : 'ghost'}
                        asChild
                    >
                        <Link href="/feed">{t('feed.tab.all')}</Link>
                    </Button>
                    <Button
                        size="sm"
                        variant={tab === 'saved' ? 'default' : 'ghost'}
                        asChild
                    >
                        <Link href="/feed?tab=saved">
                            {t('feed.tab.saved')}
                        </Link>
                    </Button>
                </div>

                {sources.length === 0 ? (
                    <EmptyState
                        title={t('feed.empty.noSourcesTitle')}
                        description={t('feed.empty.noSourcesDesc')}
                        action={
                            <Button asChild className="bg-primary font-bold">
                                <Link href="/feed/settings">
                                    {t('feed.empty.configureSources')}
                                </Link>
                            </Button>
                        }
                    />
                ) : items.length === 0 ? (
                    <EmptyState
                        title={t('feed.empty.noItemsTitle')}
                        description={t('feed.empty.noItemsDesc')}
                    />
                ) : (
                    <div className="space-y-3">
                        {items.map((item) => (
                            <Card
                                key={item.id}
                                className="border-border bg-card"
                            >
                                <CardContent className="space-y-2 pt-4">
                                    <div className="flex items-start justify-between gap-3">
                                        <button
                                            type="button"
                                            onClick={() => open(item)}
                                            className="text-left text-sm font-bold text-foreground hover:text-primary"
                                        >
                                            {item.title}
                                        </button>
                                        <span className="shrink-0 text-[10px] text-muted-foreground tabular-nums">
                                            {item.score.toFixed(2)}
                                        </span>
                                    </div>
                                    <p className="text-xs text-muted-foreground">
                                        {item.source} ·{' '}
                                        {relative(item.published_at, t)}
                                    </p>
                                    {item.summary && (
                                        <p className="line-clamp-3 text-xs text-muted-foreground">
                                            {item.summary}
                                        </p>
                                    )}
                                    <div className="flex flex-wrap gap-1">
                                        <Button
                                            size="sm"
                                            variant="ghost"
                                            onClick={() => signal(item, 'like')}
                                            aria-label={t('feed.actions.like')}
                                        >
                                            <ThumbsUp className="h-4 w-4" />
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="ghost"
                                            onClick={() =>
                                                signal(item, 'dislike')
                                            }
                                            aria-label={t(
                                                'feed.actions.dislike',
                                            )}
                                        >
                                            <ThumbsDown className="h-4 w-4" />
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="ghost"
                                            className={
                                                item.is_saved
                                                    ? 'text-primary'
                                                    : ''
                                            }
                                            onClick={() => signal(item, 'save')}
                                            aria-label={t('common.save')}
                                        >
                                            <Bookmark className="h-4 w-4" />
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="ghost"
                                            onClick={() => signal(item, 'hide')}
                                            aria-label={t('feed.actions.hide')}
                                        >
                                            <EyeOff className="h-4 w-4" />
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="ghost"
                                            onClick={() => open(item)}
                                            aria-label={t('feed.actions.open')}
                                        >
                                            <ExternalLink className="h-4 w-4" />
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
