import { Head, Link } from '@inertiajs/react';
import { CalendarClock } from 'lucide-react';
import React from 'react';
import { useTranslation } from '@/lib/i18n';
import people from '@/routes/people';

function monthLabel(value: string, locale: string): string {
    return new Date(value).toLocaleDateString(locale, {
        month: 'long',
        year: 'numeric',
    });
}

export default function PeopleTimeline({ interactions }: any) {
    const { t, locale } = useTranslation();
    const dateLocale = locale === 'en' ? 'en-US' : 'es-ES';
    const groups = interactions.data.reduce(
        (acc: Record<string, any[]>, item: any) => {
            const key = monthLabel(item.occurred_at, dateLocale);
            (acc[key] ||= []).push(item);
            return acc;
        },
        {},
    );

    return (
        <>
            <Head title={t('people.timeline.metaTitle')} />
            <div className="flex h-full animate-in flex-col gap-6 p-4 duration-700 fade-in md:p-6">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-foreground">
                        {t('people.timeline.title')}
                    </h1>
                    <p className="text-muted-foreground">
                        {t('people.timeline.subtitle')}
                    </p>
                </div>

                {interactions.data.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border bg-card py-12 text-center text-muted-foreground italic">
                        {t('people.timeline.empty')}
                    </div>
                ) : (
                    Object.entries(groups).map(([month, items]) => (
                        <div key={month} className="flex flex-col gap-2">
                            <h2 className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                {month}
                            </h2>
                            <div className="flex flex-col gap-1 overflow-hidden rounded-xl border border-border bg-card">
                                {(items as any[]).map((item) => (
                                    <div
                                        key={item.id}
                                        className="flex items-center gap-3 border-b border-border px-4 py-3 last:border-b-0"
                                    >
                                        <CalendarClock className="h-4 w-4 text-primary" />
                                        <div className="flex-1">
                                            <p className="text-sm font-medium text-foreground">
                                                {item.title ||
                                                    t(
                                                        'people.timeline.interaction',
                                                    )}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {new Date(
                                                    item.occurred_at,
                                                ).toLocaleDateString(
                                                    dateLocale,
                                                )}{' '}
                                                · {item.channel}
                                            </p>
                                        </div>
                                        {item.person && (
                                            <Link
                                                href={
                                                    people.show(item.person.id)
                                                        .url
                                                }
                                                className="text-xs font-bold text-primary hover:underline"
                                            >
                                                {item.person.first_name}{' '}
                                                {item.person.last_name}
                                            </Link>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))
                )}

                {(interactions.prev_page_url || interactions.next_page_url) && (
                    <div className="flex items-center justify-end gap-2">
                        {interactions.prev_page_url && (
                            <Link
                                className="text-sm text-primary"
                                href={interactions.prev_page_url}
                            >
                                {t('people.timeline.previous')}
                            </Link>
                        )}
                        {interactions.next_page_url && (
                            <Link
                                className="text-sm text-primary"
                                href={interactions.next_page_url}
                            >
                                {t('people.timeline.next')}
                            </Link>
                        )}
                    </div>
                )}
            </div>
        </>
    );
}
