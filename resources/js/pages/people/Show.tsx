import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    BookOpen,
    Cake,
    ChevronRight,
    MessageCircle,
    Pencil,
    Plus,
    Star,
    Trash,
    X,
} from 'lucide-react';
import React, { useState } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import people from '@/routes/people';

const CLOSENESS_LABEL_KEYS: Record<string, TranslationKey> = {
    inner_circle: 'people.closeness.inner_circle',
    close: 'people.closeness.close',
    friend: 'people.closeness.friend',
    acquaintance: 'people.closeness.acquaintance',
};

const KEY_DATE_TYPE_KEYS: Record<string, TranslationKey> = {
    birthday: 'people.keyDateType.birthday',
    anniversary: 'people.keyDateType.anniversary',
    graduation: 'people.keyDateType.graduation',
    memorial: 'people.keyDateType.memorial',
    custom: 'people.keyDateType.custom',
};

const localDateTimeInput = () => {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
        .toISOString()
        .slice(0, 16);
};

interface PersonMemory {
    id: number;
    date: string;
    excerpt: string;
    is_private: boolean;
}

const formatMemoryDate = (date: string, locale: string) => {
    const [year, month, day] = date.split('-').map(Number);

    return new Date(year, month - 1, day).toLocaleDateString(locale, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
};

export default function PersonShow({
    person,
    interactions,
    upcoming,
    channelOptions,
    memories = [],
}: any) {
    const { t, locale } = useTranslation();
    const dateLocale = locale === 'en' ? 'en-US' : 'es-ES';
    const personMemories: PersonMemory[] = memories;

    const quickLog = () => {
        router.post(
            people.contacted(person.id).url,
            {},
            { preserveScroll: true },
        );
    };

    const [logOpen, setLogOpen] = useState(false);
    const form = useForm({
        channel: 'message',
        occurred_at: localDateTimeInput(),
        title: '',
        notes: '',
    });
    const openLogDialog = (open: boolean) => {
        if (open) {
            form.setData('occurred_at', localDateTimeInput());
        }
        setLogOpen(open);
    };
    const submitInteraction = (e: React.FormEvent) => {
        e.preventDefault();
        form.transform((data) => ({
            ...data,
            occurred_at: new Date(data.occurred_at).toISOString(),
        }));
        form.post(people.interactions.store(person.id).url, {
            preserveScroll: true,
            onSuccess: () => {
                form.reset();
                form.setData('occurred_at', localDateTimeInput());
                setLogOpen(false);
            },
        });
    };

    const [keyDateOpen, setKeyDateOpen] = useState(false);
    const keyDateForm = useForm({
        type: 'custom',
        label: '',
        date: '',
        remind_days_before: '7',
        is_recurring_annually: true,
    });
    const submitKeyDate = (e: React.FormEvent) => {
        e.preventDefault();
        keyDateForm.post(people.keyDates.store(person.id).url, {
            preserveScroll: true,
            onSuccess: () => {
                keyDateForm.reset();
                setKeyDateOpen(false);
            },
        });
    };

    const [socialOpen, setSocialOpen] = useState(false);
    const socialForm = useForm({ network: '', handle: '', url: '' });
    const submitSocial = (e: React.FormEvent) => {
        e.preventDefault();
        socialForm.post(people.socials.store(person.id).url, {
            preserveScroll: true,
            onSuccess: () => {
                socialForm.reset();
                setSocialOpen(false);
            },
        });
    };

    return (
        <>
            <Head title={person.full_name} />
            <div className="flex h-full animate-in flex-col gap-6 p-4 duration-700 fade-in md:p-6">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div className="flex items-center gap-4">
                        <Button variant="ghost" size="icon" asChild>
                            <Link href={people.index().url}>
                                <ArrowLeft className="h-4 w-4" />
                            </Link>
                        </Button>
                        <Avatar className="h-16 w-16">
                            {person.avatar_url && (
                                <AvatarImage
                                    src={person.avatar_url}
                                    alt={person.full_name}
                                />
                            )}
                            <AvatarFallback className="bg-primary/20 text-xl font-black text-primary">
                                {person.first_name?.[0]?.toUpperCase()}
                            </AvatarFallback>
                        </Avatar>
                        <div>
                            <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-foreground">
                                {person.full_name}
                                {person.is_favorite && (
                                    <Star className="h-4 w-4 fill-primary text-primary" />
                                )}
                            </h1>
                            <div className="mt-1 flex items-center gap-2">
                                <Badge
                                    variant="outline"
                                    className="border-primary/30 text-[10px] font-black text-primary uppercase"
                                >
                                    {CLOSENESS_LABEL_KEYS[person.closeness]
                                        ? t(
                                              CLOSENESS_LABEL_KEYS[
                                                  person.closeness
                                              ],
                                          )
                                        : person.closeness}
                                </Badge>
                                {person.nickname && (
                                    <span className="text-sm text-muted-foreground">
                                        “{person.nickname}”
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <Button
                            onClick={quickLog}
                            className="bg-primary font-bold text-primary-foreground"
                        >
                            <MessageCircle className="mr-2 h-4 w-4" />{' '}
                            {t('people.show.quickLog')}
                        </Button>
                        <Button variant="outline" asChild>
                            <Link href={people.edit(person.id).url}>
                                <Pencil className="mr-2 h-4 w-4" />{' '}
                                {t('common.edit')}
                            </Link>
                        </Button>
                    </div>
                </div>

                <div className="grid gap-4 lg:grid-cols-3">
                    <Card className="border-border bg-card lg:col-span-1">
                        <CardHeader>
                            <CardTitle className="text-sm font-black tracking-widest text-muted-foreground uppercase">
                                {t('people.show.profile')}
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-2 text-sm text-foreground/90">
                            {person.birthday && (
                                <p>
                                    <span className="text-muted-foreground">
                                        {t('people.show.field.birthday')}
                                    </span>{' '}
                                    {person.birthday.slice(0, 10)}
                                </p>
                            )}
                            {person.email && (
                                <p>
                                    <span className="text-muted-foreground">
                                        {t('people.show.field.email')}
                                    </span>{' '}
                                    {person.email}
                                </p>
                            )}
                            {person.phone && (
                                <p>
                                    <span className="text-muted-foreground">
                                        {t('people.show.field.phone')}
                                    </span>{' '}
                                    {person.phone}
                                </p>
                            )}
                            {person.whatsapp && (
                                <p>
                                    <span className="text-muted-foreground">
                                        {t('people.show.field.whatsapp')}
                                    </span>{' '}
                                    {person.whatsapp}
                                </p>
                            )}
                            {person.company && (
                                <p>
                                    <span className="text-muted-foreground">
                                        {t('people.show.field.company')}
                                    </span>{' '}
                                    {person.company}
                                    {person.job_title
                                        ? ` · ${person.job_title}`
                                        : ''}
                                </p>
                            )}
                            {person.website && (
                                <p>
                                    <span className="text-muted-foreground">
                                        {t('people.show.field.web')}
                                    </span>{' '}
                                    {person.website}
                                </p>
                            )}
                            {(person.city || person.country) && (
                                <p>
                                    <span className="text-muted-foreground">
                                        {t('people.show.field.location')}
                                    </span>{' '}
                                    {[person.city, person.country]
                                        .filter(Boolean)
                                        .join(', ')}
                                </p>
                            )}
                            {person.address && (
                                <p>
                                    <span className="text-muted-foreground">
                                        {t('people.show.field.address')}
                                    </span>{' '}
                                    {person.address}
                                </p>
                            )}
                            {person.preferred_contact_channel && (
                                <p>
                                    <span className="text-muted-foreground">
                                        {t(
                                            'people.show.field.preferredChannel',
                                        )}
                                    </span>{' '}
                                    {person.preferred_contact_channel}
                                </p>
                            )}
                            {person.how_we_met && (
                                <p>
                                    <span className="text-muted-foreground">
                                        {t('people.show.field.howMet')}
                                    </span>{' '}
                                    {person.how_we_met}
                                </p>
                            )}
                            {person.notes && (
                                <p className="whitespace-pre-line">
                                    <span className="text-muted-foreground">
                                        {t('people.show.field.notes')}
                                    </span>{' '}
                                    {person.notes}
                                </p>
                            )}
                        </CardContent>
                    </Card>

                    <div className="flex flex-col gap-4 lg:col-span-2">
                        <Card className="border-border bg-card">
                            <CardHeader className="flex flex-row items-center justify-between">
                                <CardTitle className="text-sm font-black tracking-widest text-muted-foreground uppercase">
                                    {t('people.show.keyDates')}
                                </CardTitle>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setKeyDateOpen(true)}
                                >
                                    <Plus className="mr-2 h-4 w-4" />{' '}
                                    {t('people.show.add')}
                                </Button>
                            </CardHeader>
                            <CardContent className="flex flex-col gap-2">
                                {person.key_dates.length === 0 ? (
                                    <p className="py-4 text-center text-sm text-muted-foreground italic">
                                        {t('people.show.noKeyDates')}
                                    </p>
                                ) : (
                                    person.key_dates.map((keyDate: any) => (
                                        <div
                                            key={keyDate.id}
                                            className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-foreground/5"
                                        >
                                            <Cake className="h-4 w-4 text-primary" />
                                            <div className="flex-1">
                                                <p className="text-sm font-medium text-foreground">
                                                    {keyDate.label ||
                                                        (KEY_DATE_TYPE_KEYS[
                                                            keyDate.type
                                                        ]
                                                            ? t(
                                                                  KEY_DATE_TYPE_KEYS[
                                                                      keyDate
                                                                          .type
                                                                  ],
                                                              )
                                                            : keyDate.type.replace(
                                                                  /_/g,
                                                                  ' ',
                                                              ))}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    {t('people.show.reminder', {
                                                        date: keyDate.date.slice(
                                                            0,
                                                            10,
                                                        ),
                                                        days: keyDate.remind_days_before,
                                                    })}
                                                    {keyDate.is_recurring_annually
                                                        ? t(
                                                              'people.show.yearly',
                                                          )
                                                        : ''}
                                                </p>
                                            </div>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-7 w-7 text-destructive"
                                                onClick={() =>
                                                    router.delete(
                                                        people.keyDates.destroy(
                                                            keyDate.id,
                                                        ).url,
                                                        {
                                                            preserveScroll: true,
                                                        },
                                                    )
                                                }
                                            >
                                                <Trash className="h-3.5 w-3.5" />
                                            </Button>
                                        </div>
                                    ))
                                )}
                            </CardContent>

                            <Dialog
                                open={keyDateOpen}
                                onOpenChange={setKeyDateOpen}
                            >
                                <DialogContent className="border-border bg-card">
                                    <DialogHeader>
                                        <DialogTitle>
                                            {t('people.show.newKeyDate')}
                                        </DialogTitle>
                                    </DialogHeader>
                                    <form
                                        onSubmit={submitKeyDate}
                                        className="flex flex-col gap-4"
                                    >
                                        <div className="grid gap-2">
                                            <Label>
                                                {t('people.show.type')}
                                            </Label>
                                            <Select
                                                value={keyDateForm.data.type}
                                                onValueChange={(value) =>
                                                    keyDateForm.setData(
                                                        'type',
                                                        value,
                                                    )
                                                }
                                            >
                                                <SelectTrigger>
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {[
                                                        'birthday',
                                                        'anniversary',
                                                        'graduation',
                                                        'memorial',
                                                        'custom',
                                                    ].map((value) => (
                                                        <SelectItem
                                                            key={value}
                                                            value={value}
                                                        >
                                                            {KEY_DATE_TYPE_KEYS[
                                                                value
                                                            ]
                                                                ? t(
                                                                      KEY_DATE_TYPE_KEYS[
                                                                          value
                                                                      ],
                                                                  )
                                                                : value}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="kd_label">
                                                {t('people.show.label')}
                                            </Label>
                                            <Input
                                                id="kd_label"
                                                value={keyDateForm.data.label}
                                                onChange={(e) =>
                                                    keyDateForm.setData(
                                                        'label',
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="kd_date">
                                                {t('people.show.date')}
                                            </Label>
                                            <Input
                                                id="kd_date"
                                                type="date"
                                                value={keyDateForm.data.date}
                                                onChange={(e) =>
                                                    keyDateForm.setData(
                                                        'date',
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                            {keyDateForm.errors.date && (
                                                <p className="text-xs text-destructive">
                                                    {keyDateForm.errors.date}
                                                </p>
                                            )}
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="kd_remind">
                                                {t('people.show.reminderDays')}
                                            </Label>
                                            <Input
                                                id="kd_remind"
                                                type="number"
                                                min={0}
                                                max={90}
                                                value={
                                                    keyDateForm.data
                                                        .remind_days_before
                                                }
                                                onChange={(e) =>
                                                    keyDateForm.setData(
                                                        'remind_days_before',
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                        </div>
                                        <label className="flex items-center gap-2 text-sm text-foreground/90">
                                            <Checkbox
                                                checked={
                                                    keyDateForm.data
                                                        .is_recurring_annually
                                                }
                                                onCheckedChange={(checked) =>
                                                    keyDateForm.setData(
                                                        'is_recurring_annually',
                                                        !!checked,
                                                    )
                                                }
                                            />
                                            {t('people.show.repeatsAnnually')}
                                        </label>
                                        <Button
                                            type="submit"
                                            disabled={keyDateForm.processing}
                                            className="bg-primary font-bold text-primary-foreground"
                                        >
                                            {t('common.save')}
                                        </Button>
                                    </form>
                                </DialogContent>
                            </Dialog>
                        </Card>
                        <Card className="border-border bg-card">
                            <CardHeader className="flex flex-row items-center justify-between">
                                <CardTitle className="text-sm font-black tracking-widest text-muted-foreground uppercase">
                                    {t('people.show.socials')}
                                </CardTitle>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setSocialOpen(true)}
                                >
                                    <Plus className="mr-2 h-4 w-4" />{' '}
                                    {t('people.show.add')}
                                </Button>
                            </CardHeader>
                            <CardContent className="flex flex-wrap gap-2">
                                {person.socials.length === 0 ? (
                                    <p className="w-full py-4 text-center text-sm text-muted-foreground italic">
                                        {t('people.show.noSocials')}
                                    </p>
                                ) : (
                                    person.socials.map((social: any) => (
                                        <div
                                            key={social.id}
                                            className="flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1.5"
                                        >
                                            <span className="text-xs font-bold text-foreground">
                                                {social.network}
                                            </span>
                                            {social.handle && (
                                                <span className="text-xs text-muted-foreground">
                                                    {social.handle}
                                                </span>
                                            )}
                                            <button
                                                type="button"
                                                className="text-destructive"
                                                onClick={() =>
                                                    router.delete(
                                                        people.socials.destroy(
                                                            social.id,
                                                        ).url,
                                                        {
                                                            preserveScroll: true,
                                                        },
                                                    )
                                                }
                                            >
                                                <X className="h-3 w-3" />
                                            </button>
                                        </div>
                                    ))
                                )}
                            </CardContent>

                            <Dialog
                                open={socialOpen}
                                onOpenChange={setSocialOpen}
                            >
                                <DialogContent className="border-border bg-card">
                                    <DialogHeader>
                                        <DialogTitle>
                                            {t('people.show.newSocial')}
                                        </DialogTitle>
                                    </DialogHeader>
                                    <form
                                        onSubmit={submitSocial}
                                        className="flex flex-col gap-4"
                                    >
                                        <div className="grid gap-2">
                                            <Label htmlFor="network">
                                                {t('people.show.network')}
                                            </Label>
                                            <Input
                                                id="network"
                                                list="social-networks"
                                                value={socialForm.data.network}
                                                onChange={(e) =>
                                                    socialForm.setData(
                                                        'network',
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                            <datalist id="social-networks">
                                                {[
                                                    'instagram',
                                                    'x',
                                                    'facebook',
                                                    'tiktok',
                                                    'linkedin',
                                                    'github',
                                                    'telegram',
                                                    'whatsapp',
                                                ].map((network) => (
                                                    <option
                                                        key={network}
                                                        value={network}
                                                    />
                                                ))}
                                            </datalist>
                                            {socialForm.errors.network && (
                                                <p className="text-xs text-destructive">
                                                    {socialForm.errors.network}
                                                </p>
                                            )}
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="handle">
                                                {t('people.show.handle')}
                                            </Label>
                                            <Input
                                                id="handle"
                                                value={socialForm.data.handle}
                                                onChange={(e) =>
                                                    socialForm.setData(
                                                        'handle',
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="url">
                                                {t('people.show.url')}
                                            </Label>
                                            <Input
                                                id="url"
                                                value={socialForm.data.url}
                                                onChange={(e) =>
                                                    socialForm.setData(
                                                        'url',
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                            {socialForm.errors.url && (
                                                <p className="text-xs text-destructive">
                                                    {socialForm.errors.url}
                                                </p>
                                            )}
                                        </div>
                                        <Button
                                            type="submit"
                                            disabled={socialForm.processing}
                                            className="bg-primary font-bold text-primary-foreground"
                                        >
                                            {t('common.save')}
                                        </Button>
                                    </form>
                                </DialogContent>
                            </Dialog>
                        </Card>
                        <Card className="border-border bg-card">
                            <CardHeader className="flex flex-row items-center justify-between">
                                <CardTitle className="text-sm font-black tracking-widest text-muted-foreground uppercase">
                                    {t('people.show.contactHistory')}
                                </CardTitle>
                                <Dialog
                                    open={logOpen}
                                    onOpenChange={openLogDialog}
                                >
                                    <DialogTrigger asChild>
                                        <Button size="sm" variant="outline">
                                            <Plus className="mr-2 h-4 w-4" />{' '}
                                            {t('people.show.log')}
                                        </Button>
                                    </DialogTrigger>
                                    <DialogContent className="border-border bg-card">
                                        <DialogHeader>
                                            <DialogTitle>
                                                {t(
                                                    'people.show.logInteraction',
                                                )}
                                            </DialogTitle>
                                        </DialogHeader>
                                        <form
                                            onSubmit={submitInteraction}
                                            className="flex flex-col gap-4"
                                        >
                                            <div className="grid gap-2">
                                                <Label>
                                                    {t('people.show.channel')}
                                                </Label>
                                                <Select
                                                    value={form.data.channel}
                                                    onValueChange={(value) =>
                                                        form.setData(
                                                            'channel',
                                                            value,
                                                        )
                                                    }
                                                >
                                                    <SelectTrigger>
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {channelOptions.map(
                                                            (value: string) => (
                                                                <SelectItem
                                                                    key={value}
                                                                    value={
                                                                        value
                                                                    }
                                                                >
                                                                    {value.replace(
                                                                        /_/g,
                                                                        ' ',
                                                                    )}
                                                                </SelectItem>
                                                            ),
                                                        )}
                                                    </SelectContent>
                                                </Select>
                                                {form.errors.channel && (
                                                    <p className="text-xs text-destructive">
                                                        {form.errors.channel}
                                                    </p>
                                                )}
                                            </div>
                                            <div className="grid gap-2">
                                                <Label htmlFor="occurred_at">
                                                    {t('people.show.dateTime')}
                                                </Label>
                                                <Input
                                                    id="occurred_at"
                                                    type="datetime-local"
                                                    required
                                                    value={
                                                        form.data.occurred_at
                                                    }
                                                    onChange={(e) =>
                                                        form.setData(
                                                            'occurred_at',
                                                            e.target.value,
                                                        )
                                                    }
                                                />
                                                {form.errors.occurred_at && (
                                                    <p className="text-xs text-destructive">
                                                        {
                                                            form.errors
                                                                .occurred_at
                                                        }
                                                    </p>
                                                )}
                                            </div>
                                            <div className="grid gap-2">
                                                <Label htmlFor="title">
                                                    {t('people.show.title')}
                                                </Label>
                                                <Input
                                                    id="title"
                                                    value={form.data.title}
                                                    onChange={(e) =>
                                                        form.setData(
                                                            'title',
                                                            e.target.value,
                                                        )
                                                    }
                                                />
                                            </div>
                                            <div className="grid gap-2">
                                                <Label htmlFor="notes">
                                                    {t('people.show.notes')}
                                                </Label>
                                                <Textarea
                                                    id="notes"
                                                    value={form.data.notes}
                                                    onChange={(e) =>
                                                        form.setData(
                                                            'notes',
                                                            e.target.value,
                                                        )
                                                    }
                                                />
                                            </div>
                                            <Button
                                                type="submit"
                                                disabled={form.processing}
                                                className="bg-primary font-bold text-primary-foreground"
                                            >
                                                {t('common.save')}
                                            </Button>
                                        </form>
                                    </DialogContent>
                                </Dialog>
                            </CardHeader>
                            <CardContent className="flex flex-col gap-1">
                                {interactions.data.length === 0 ? (
                                    <p className="py-6 text-center text-sm text-muted-foreground italic">
                                        {t('people.show.noInteractions')}
                                    </p>
                                ) : (
                                    interactions.data.map((item: any) => (
                                        <div
                                            key={item.id}
                                            className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-foreground/5"
                                        >
                                            <MessageCircle className="h-4 w-4 text-primary" />
                                            <div className="flex-1">
                                                <p className="text-sm font-medium text-foreground">
                                                    {item.title ||
                                                        t(
                                                            'people.show.interaction',
                                                        )}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    {new Date(
                                                        item.occurred_at,
                                                    ).toLocaleDateString(
                                                        dateLocale,
                                                    )}{' '}
                                                    ·{' '}
                                                    {item.channel.replace(
                                                        /_/g,
                                                        ' ',
                                                    )}
                                                </p>
                                            </div>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-7 w-7 text-destructive"
                                                onClick={() =>
                                                    router.delete(
                                                        people.interactions.destroy(
                                                            item.id,
                                                        ).url,
                                                        {
                                                            preserveScroll: true,
                                                        },
                                                    )
                                                }
                                            >
                                                <Trash className="h-3.5 w-3.5" />
                                            </Button>
                                        </div>
                                    ))
                                )}
                                {(interactions.prev_page_url ||
                                    interactions.next_page_url) && (
                                    <div className="flex justify-end gap-3 pt-2 text-xs">
                                        {interactions.prev_page_url && (
                                            <Link
                                                className="text-primary"
                                                href={
                                                    interactions.prev_page_url
                                                }
                                            >
                                                {t('people.timeline.previous')}
                                            </Link>
                                        )}
                                        {interactions.next_page_url && (
                                            <Link
                                                className="text-primary"
                                                href={
                                                    interactions.next_page_url
                                                }
                                            >
                                                {t('people.timeline.next')}
                                            </Link>
                                        )}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </div>

                <Card className="border-border bg-card">
                    <CardHeader>
                        <CardTitle className="text-sm font-black tracking-widest text-muted-foreground uppercase">
                            {t('people.show.memories')}
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-1">
                        {personMemories.length === 0 ? (
                            <p className="py-6 text-center text-sm text-muted-foreground italic">
                                {t('people.show.noMemories')}
                            </p>
                        ) : (
                            personMemories.map((memory) => (
                                <Link
                                    key={memory.id}
                                    href={`/diario/${memory.date}`}
                                    className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 outline-none hover:bg-foreground/5 focus-visible:ring-3 focus-visible:ring-primary/40"
                                >
                                    <BookOpen className="h-4 w-4 shrink-0 text-primary" />
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-sm text-foreground/90">
                                            {memory.is_private
                                                ? t('people.show.privateMoment')
                                                : memory.excerpt}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            {formatMemoryDate(
                                                memory.date,
                                                locale === 'en'
                                                    ? 'en-US'
                                                    : 'es-AR',
                                            )}
                                        </p>
                                    </div>
                                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                                </Link>
                            ))
                        )}
                    </CardContent>
                </Card>
            </div>
        </>
    );
}
