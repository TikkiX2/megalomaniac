import { Head, Link } from '@inertiajs/react';
import { Cake, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import people from '@/routes/people';

interface Entry {
    id: string;
    label: string;
    personId: number;
    personName: string;
    recurring: boolean;
    date: string;
}

const WEEKDAY_KEYS: TranslationKey[] = [
    'people.calendar.weekday.mon',
    'people.calendar.weekday.tue',
    'people.calendar.weekday.wed',
    'people.calendar.weekday.thu',
    'people.calendar.weekday.fri',
    'people.calendar.weekday.sat',
    'people.calendar.weekday.sun',
];

const KEY_DATE_TYPE_KEYS: Record<string, TranslationKey> = {
    birthday: 'people.keyDateType.birthday',
    anniversary: 'people.keyDateType.anniversary',
    graduation: 'people.keyDateType.graduation',
    memorial: 'people.keyDateType.memorial',
    custom: 'people.keyDateType.custom',
};

const isSameLocalDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

function nextOccurrence(date: string, recurring: boolean): Date | null {
    const original = new Date(`${date.slice(0, 10)}T00:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let candidate = new Date(original);

    if (recurring) {
        const lastDayOfMonth = (targetYear: number) =>
            new Date(targetYear, original.getMonth() + 1, 0).getDate();
        candidate = new Date(
            today.getFullYear(),
            original.getMonth(),
            Math.min(original.getDate(), lastDayOfMonth(today.getFullYear())),
        );
        if (candidate < today) {
            const nextYear = today.getFullYear() + 1;
            candidate = new Date(
                nextYear,
                original.getMonth(),
                Math.min(original.getDate(), lastDayOfMonth(nextYear)),
            );
        }
    }

    return candidate >= today ? candidate : null;
}

export default function PeopleCalendar({ people: peopleList, keyDates }: any) {
    const { t, locale } = useTranslation();
    const [current, setCurrent] = useState(() => new Date());
    const year = current.getFullYear();
    const month = current.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startOffset = firstDay === 0 ? 6 : firstDay - 1;

    const days: (number | null)[] = Array(startOffset).fill(null);
    for (let day = 1; day <= daysInMonth; day++) days.push(day);
    while (days.length % 7 !== 0) days.push(null);

    const entries: Entry[] = [
        ...peopleList
            .filter((p: any) => p.birthday)
            .map((p: any) => ({
                id: `person-${p.id}`,
                label: t('people.calendar.birthdayOf', { name: p.first_name }),
                personId: p.id,
                personName: p.first_name,
                recurring: true,
                date: p.birthday.slice(0, 10),
            })),
        ...keyDates.map((k: any) => ({
            id: `key-${k.id}`,
            label:
                k.label ||
                (KEY_DATE_TYPE_KEYS[k.type]
                    ? t(KEY_DATE_TYPE_KEYS[k.type])
                    : k.type),
            personId: k.person?.id,
            personName:
                `${k.person?.first_name ?? ''} ${k.person?.last_name ?? ''}`.trim(),
            recurring: k.is_recurring_annually,
            date: k.date.slice(0, 10),
        })),
    ];

    const entriesForDay = (day: number) => {
        const cellDate = new Date(year, month, day);
        return entries.filter((entry) => {
            const occurrence = nextOccurrence(entry.date, entry.recurring);
            return occurrence !== null && isSameLocalDay(occurrence, cellDate);
        });
    };

    const upcoming = entries
        .map((entry) => ({
            entry,
            next: nextOccurrence(entry.date, entry.recurring),
        }))
        .filter((row): row is { entry: Entry; next: Date } => row.next !== null)
        .sort((a, b) => a.next.getTime() - b.next.getTime())
        .slice(0, 8);

    const dateLocale = locale === 'en' ? 'en-US' : 'es-ES';
    const monthName = current.toLocaleDateString(dateLocale, {
        month: 'long',
        year: 'numeric',
    });

    return (
        <>
            <Head title={t('people.calendar.metaTitle')} />
            <div className="grid animate-in gap-6 p-4 duration-700 fade-in md:p-6 lg:grid-cols-[2fr_1fr]">
                <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4">
                    <div className="flex items-center justify-between">
                        <h1 className="text-lg font-bold text-foreground capitalize">
                            {monthName}
                        </h1>
                        <div className="flex gap-1">
                            <Button
                                variant="outline"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() =>
                                    setCurrent(new Date(year, month - 1, 1))
                                }
                            >
                                <ChevronLeft className="h-4 w-4" />
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setCurrent(new Date())}
                            >
                                {t('people.calendar.today')}
                            </Button>
                            <Button
                                variant="outline"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() =>
                                    setCurrent(new Date(year, month + 1, 1))
                                }
                            >
                                <ChevronRight className="h-4 w-4" />
                            </Button>
                        </div>
                    </div>
                    <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg bg-border">
                        {WEEKDAY_KEYS.map((dayKey) => {
                            const day = t(dayKey);
                            return (
                                <div
                                    key={dayKey}
                                    className="bg-muted py-2 text-center text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                                >
                                    {day}
                                </div>
                            );
                        })}
                        {days.map((day, index) => (
                            <div
                                key={index}
                                className={`flex min-h-24 flex-col gap-1 p-1 ${day == null ? 'bg-muted/30' : 'bg-card'}`}
                            >
                                {day != null && (
                                    <>
                                        <span className="flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-foreground/80">
                                            {day}
                                        </span>
                                        {entriesForDay(day).map((entry) => (
                                            <Link
                                                key={entry.id}
                                                href={
                                                    people.show(entry.personId)
                                                        .url
                                                }
                                                className="truncate rounded bg-primary/20 px-1 py-0.5 text-[10px] leading-tight font-medium text-primary hover:bg-primary/30"
                                            >
                                                {entry.label}
                                            </Link>
                                        ))}
                                    </>
                                )}
                            </div>
                        ))}
                    </div>
                </div>

                <div className="flex flex-col gap-3">
                    <h2 className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                        {t('people.calendar.upcoming')}
                    </h2>
                    {upcoming.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-border bg-card py-12 text-center text-muted-foreground italic">
                            {t('people.calendar.empty')}
                        </div>
                    ) : (
                        upcoming.map(({ entry, next }) => (
                            <Link
                                key={entry.id}
                                href={
                                    entry.personId
                                        ? people.show(entry.personId).url
                                        : people.calendar().url
                                }
                                className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 hover:border-primary/40"
                            >
                                <Cake className="h-4 w-4 text-primary" />
                                <div className="flex-1">
                                    <p className="text-sm font-medium text-foreground">
                                        {entry.label}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        {entry.personName}
                                    </p>
                                </div>
                                <Badge
                                    variant="outline"
                                    className="border-primary/30 text-[10px] font-black text-primary"
                                >
                                    {next.toLocaleDateString(dateLocale, {
                                        day: 'numeric',
                                        month: 'short',
                                    })}
                                </Badge>
                            </Link>
                        ))
                    )}
                </div>
            </div>
        </>
    );
}
