import { Head, Link, router } from '@inertiajs/react';
import { Calendar, MessageCircle, Plus } from 'lucide-react';
import { useState } from 'react';
import ChatController from '@/actions/App/Http/Controllers/Ai/ChatController';
import type { Translator } from '@/components/health/labels';
import EmptyState from '@/components/integrations/EmptyState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useTranslation } from '@/lib/i18n';
import health from '@/routes/health';
import type { ChatThread } from '@/types/chat';

interface HealthChatIndexProps {
    threads: ChatThread[];
    contextOptions: {
        conditions: { id: number; name: string }[];
        studies: { id: number; title: string }[];
        people: { id: number; first_name: string; last_name: string | null }[];
    };
}

function formatDateTime(
    value: string | null | undefined,
    intlLocale: string,
): string {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleString(intlLocale, {
        dateStyle: 'short',
        timeStyle: 'short',
    });
}

function contextLabel(thread: ChatThread, t: Translator): string {
    if (thread.context_label) return thread.context_label;
    if (thread.context_type?.includes('Person'))
        return t('health.chats.context.person');
    if (thread.context_type?.includes('HealthCondition'))
        return t('health.chats.context.condition');
    if (thread.context_type?.includes('HealthStudy'))
        return t('health.chats.context.study');
    if (thread.context_type?.includes('HealthAppointment'))
        return t('health.chats.context.appointment');
    return t('health.chats.context.general');
}

export default function HealthChatsIndex({
    threads,
    contextOptions,
}: HealthChatIndexProps) {
    const { t, locale } = useTranslation();
    const intlLocale = locale === 'en' ? 'en-US' : 'es-AR';
    const [context, setContext] = useState('none');
    const [creating, setCreating] = useState(false);

    const { conditions, studies, people } = contextOptions;

    const createChat = () => {
        const payload: { context_type?: string; context_id?: number } = {};

        if (context !== 'none') {
            const [type, id] = context.split(':');
            payload.context_type = type;
            payload.context_id = Number(id);
        }

        router.post(health.chats.store().url, payload, {
            onStart: () => setCreating(true),
            onFinish: () => setCreating(false),
        });
    };

    return (
        <>
            <Head title={t('health.chats.metaTitle')} />
            <div className="flex h-full animate-in flex-col gap-6 p-4 duration-700 fade-in md:p-6">
                <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-foreground">
                            {t('health.chats.title')}
                        </h1>
                        <p className="text-muted-foreground">
                            {t('health.chats.description')}
                        </p>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <Select value={context} onValueChange={setContext}>
                            <SelectTrigger className="border-border bg-card sm:w-72">
                                <SelectValue
                                    placeholder={t(
                                        'health.chats.contextPlaceholder',
                                    )}
                                />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="none">
                                    {t('health.chats.noContext')}
                                </SelectItem>
                                {conditions.length > 0 && (
                                    <SelectGroup>
                                        <SelectLabel>
                                            {t('health.chats.conditionsGroup')}
                                        </SelectLabel>
                                        {conditions.map((condition) => (
                                            <SelectItem
                                                key={`health_condition:${condition.id}`}
                                                value={`health_condition:${condition.id}`}
                                            >
                                                {condition.name}
                                            </SelectItem>
                                        ))}
                                    </SelectGroup>
                                )}
                                {studies.length > 0 && (
                                    <SelectGroup>
                                        <SelectLabel>
                                            {t('health.chats.studiesGroup')}
                                        </SelectLabel>
                                        {studies.map((study) => (
                                            <SelectItem
                                                key={`health_study:${study.id}`}
                                                value={`health_study:${study.id}`}
                                            >
                                                {study.title}
                                            </SelectItem>
                                        ))}
                                    </SelectGroup>
                                )}
                                {people.length > 0 && (
                                    <SelectGroup>
                                        <SelectLabel>
                                            {t('health.chats.peopleGroup')}
                                        </SelectLabel>
                                        {people.map((person) => (
                                            <SelectItem
                                                key={`person:${person.id}`}
                                                value={`person:${person.id}`}
                                            >
                                                {`${person.first_name} ${person.last_name ?? ''}`.trim()}
                                            </SelectItem>
                                        ))}
                                    </SelectGroup>
                                )}
                            </SelectContent>
                        </Select>
                        <Button
                            onClick={createChat}
                            disabled={creating}
                            className="bg-primary font-bold text-primary-foreground"
                        >
                            <Plus className="mr-2 h-4 w-4" />{' '}
                            {t('health.chats.new')}
                        </Button>
                    </div>
                </div>

                <div className="overflow-hidden rounded-xl border border-border bg-card">
                    {threads.length === 0 ? (
                        <div className="p-4">
                            <EmptyState
                                title={t('health.chats.emptyTitle')}
                                description={t('health.chats.emptyDescription')}
                                action={
                                    <Button
                                        onClick={createChat}
                                        disabled={creating}
                                        className="bg-primary font-bold text-primary-foreground"
                                    >
                                        <Plus className="mr-2 h-4 w-4" />{' '}
                                        {t('health.chats.new')}
                                    </Button>
                                }
                            />
                        </div>
                    ) : (
                        <ul className="divide-y divide-border">
                            {threads.map((thread) => (
                                <li key={thread.id}>
                                    <Link
                                        href={
                                            ChatController.show(thread.id).url
                                        }
                                        className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-foreground/5"
                                    >
                                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
                                            <MessageCircle className="h-4 w-4" />
                                        </span>
                                        <span className="min-w-0 flex-1 truncate font-bold text-foreground">
                                            {thread.title}
                                        </span>
                                        <Badge
                                            variant="outline"
                                            className="shrink-0 border-primary/30 text-[10px] font-black text-primary uppercase"
                                        >
                                            {contextLabel(thread, t)}
                                        </Badge>
                                        <span className="hidden shrink-0 items-center gap-1 text-xs text-muted-foreground md:flex">
                                            <Calendar className="h-3 w-3" />{' '}
                                            {formatDateTime(
                                                thread.updated_at,
                                                intlLocale,
                                            )}
                                        </span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>
        </>
    );
}
