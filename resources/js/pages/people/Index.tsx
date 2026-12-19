import { Head, Link, router } from '@inertiajs/react';
import {
    Archive,
    Cake,
    MoreHorizontal,
    Pencil,
    Plus,
    Search,
    Star,
    Trash,
} from 'lucide-react';
import React, { useState } from 'react';
import { ModuleAiButton } from '@/components/ai/module-ai-button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import people from '@/routes/people';

const CLOSENESS_LABEL_KEYS: Record<string, TranslationKey> = {
    inner_circle: 'people.closeness.inner_circle',
    close: 'people.closeness.close',
    friend: 'people.closeness.friend',
    acquaintance: 'people.closeness.acquaintance',
};

type Translate = (
    key: TranslationKey,
    replacements?: Record<string, string | number>,
) => string;

function relativeDays(value: string | null, t: Translate): string {
    if (!value) return t('people.index.relative.noRecord');
    const days = Math.floor(
        (Date.now() - new Date(value).getTime()) / 86_400_000,
    );
    if (days <= 0) return t('people.index.relative.today');
    if (days === 1) return t('people.index.relative.yesterday');
    if (days < 30) return t('people.index.relative.daysAgo', { count: days });
    const months = Math.floor(days / 30);
    return months === 1
        ? t('people.index.relative.monthAgo')
        : t('people.index.relative.monthsAgo', { count: months });
}

export default function PeopleIndex({
    people: paginator,
    filters,
    closenessOptions,
}: any) {
    const { t } = useTranslation();
    const [search, setSearch] = useState(filters.search || '');

    const applyFilter = (patch: Record<string, string>) => {
        router.get(
            people.index().url,
            { ...filters, search, ...patch },
            {
                preserveState: true,
                replace: true,
            },
        );
    };

    const remove = (id: number) => {
        if (confirm(t('people.index.confirmDelete'))) {
            router.delete(people.destroy(id).url);
        }
    };

    return (
        <>
            <Head title={t('people.index.metaTitle')} />
            <div className="flex h-full animate-in flex-col gap-6 p-4 duration-700 fade-in md:p-6">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-foreground">
                            {t('people.index.title')}
                        </h1>
                        <p className="text-muted-foreground">
                            {t('people.index.subtitle')}
                        </p>
                    </div>
                    <div className="flex gap-2">
                        <Button variant="outline" asChild>
                            <Link href={people.calendar().url}>
                                <Cake className="mr-2 h-4 w-4" />{' '}
                                {t('people.index.calendar')}
                            </Link>
                        </Button>
                        <Button
                            asChild
                            className="bg-primary font-bold text-primary-foreground"
                        >
                            <Link href={people.create().url}>
                                <Plus className="mr-2 h-4 w-4" />{' '}
                                {t('people.index.new')}
                            </Link>
                        </Button>
                        <ModuleAiButton module="people" />
                    </div>
                </div>

                <div className="flex flex-col gap-2 md:flex-row md:items-center">
                    <div className="relative flex-1 md:max-w-sm">
                        <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder={t('people.index.searchPlaceholder')}
                            className="border-border bg-card pl-8"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            onKeyDown={(e) =>
                                e.key === 'Enter' && applyFilter({})
                            }
                        />
                    </div>
                    <Select
                        value={filters.closeness || 'all'}
                        onValueChange={(value) =>
                            applyFilter({
                                closeness: value === 'all' ? '' : value,
                            })
                        }
                    >
                        <SelectTrigger className="border-border bg-card md:w-44">
                            <SelectValue
                                placeholder={t(
                                    'people.index.closenessPlaceholder',
                                )}
                            />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">
                                {t('people.index.allCloseness')}
                            </SelectItem>
                            {closenessOptions.map((value: string) => (
                                <SelectItem key={value} value={value}>
                                    {CLOSENESS_LABEL_KEYS[value]
                                        ? t(CLOSENESS_LABEL_KEYS[value])
                                        : value}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <Select
                        value={filters.stale_days || 'all'}
                        onValueChange={(value) =>
                            applyFilter({
                                stale_days: value === 'all' ? '' : value,
                            })
                        }
                    >
                        <SelectTrigger className="border-border bg-card md:w-48">
                            <SelectValue
                                placeholder={t(
                                    'people.index.contactPlaceholder',
                                )}
                            />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">
                                {t('people.index.noContactFilter')}
                            </SelectItem>
                            <SelectItem value="30">
                                {t('people.index.noContact30')}
                            </SelectItem>
                            <SelectItem value="60">
                                {t('people.index.noContact60')}
                            </SelectItem>
                            <SelectItem value="90">
                                {t('people.index.noContact90')}
                            </SelectItem>
                        </SelectContent>
                    </Select>
                    <Button
                        variant={filters.favorites ? 'default' : 'outline'}
                        className={filters.favorites ? 'bg-primary' : ''}
                        onClick={() =>
                            applyFilter({
                                favorites: filters.favorites ? '' : '1',
                            })
                        }
                    >
                        <Star className="mr-2 h-4 w-4" />{' '}
                        {t('people.index.favorites')}
                    </Button>
                    <Button
                        variant={filters.archived ? 'default' : 'outline'}
                        className={filters.archived ? 'bg-primary' : ''}
                        onClick={() =>
                            applyFilter({
                                archived: filters.archived ? '' : '1',
                            })
                        }
                    >
                        <Archive className="mr-2 h-4 w-4" />{' '}
                        {t('people.index.archived')}
                    </Button>
                </div>

                <div className="overflow-hidden rounded-xl border border-border bg-card">
                    <Table>
                        <TableHeader className="bg-background">
                            <TableRow className="border-border hover:bg-transparent">
                                <TableHead />
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('people.index.col.name')}
                                </TableHead>
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('people.index.col.closeness')}
                                </TableHead>
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('people.index.col.lastContact')}
                                </TableHead>
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('people.index.col.birthday')}
                                </TableHead>
                                <TableHead className="w-[80px]" />
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {paginator.data.length === 0 ? (
                                <TableRow className="border-border hover:bg-transparent">
                                    <TableCell
                                        colSpan={6}
                                        className="h-24 text-center text-muted-foreground italic"
                                    >
                                        {t('people.index.empty')}
                                    </TableCell>
                                </TableRow>
                            ) : (
                                paginator.data.map((person: any) => (
                                    <TableRow
                                        key={person.id}
                                        className="border-border hover:bg-foreground/5"
                                    >
                                        <TableCell>
                                            <Avatar className="h-9 w-9">
                                                {person.avatar_url && (
                                                    <AvatarImage
                                                        src={person.avatar_url}
                                                        alt={person.full_name}
                                                    />
                                                )}
                                                <AvatarFallback className="bg-primary/20 text-xs font-black text-primary">
                                                    {person.first_name?.[0]?.toUpperCase()}
                                                </AvatarFallback>
                                            </Avatar>
                                        </TableCell>
                                        <TableCell>
                                            <Link
                                                href={
                                                    people.show(person.id).url
                                                }
                                                className="font-bold text-foreground hover:text-primary"
                                            >
                                                {person.full_name}
                                            </Link>
                                            {person.nickname && (
                                                <span className="ml-2 text-xs text-muted-foreground">
                                                    “{person.nickname}”
                                                </span>
                                            )}
                                            {person.is_favorite && (
                                                <Star className="ml-2 inline h-3 w-3 fill-primary text-primary" />
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            <Badge
                                                variant="outline"
                                                className="border-primary/30 text-[10px] font-black text-primary uppercase"
                                            >
                                                {CLOSENESS_LABEL_KEYS[
                                                    person.closeness
                                                ]
                                                    ? t(
                                                          CLOSENESS_LABEL_KEYS[
                                                              person.closeness
                                                          ],
                                                      )
                                                    : person.closeness}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-foreground/80">
                                            {relativeDays(
                                                person.last_contacted_at,
                                                t,
                                            )}
                                        </TableCell>
                                        <TableCell className="text-foreground/80">
                                            {person.birthday?.slice(0, 10) ||
                                                '-'}
                                        </TableCell>
                                        <TableCell>
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button
                                                        variant="ghost"
                                                        className="h-8 w-8 p-0 text-foreground hover:bg-foreground/10"
                                                    >
                                                        <MoreHorizontal className="h-4 w-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent
                                                    align="end"
                                                    className="border-border bg-card text-foreground"
                                                >
                                                    <DropdownMenuLabel className="text-[10px] font-black text-muted-foreground uppercase">
                                                        {t(
                                                            'people.index.actions',
                                                        )}
                                                    </DropdownMenuLabel>
                                                    <DropdownMenuItem
                                                        asChild
                                                        className="focus:bg-secondary focus:text-foreground"
                                                    >
                                                        <Link
                                                            href={
                                                                people.edit(
                                                                    person.id,
                                                                ).url
                                                            }
                                                        >
                                                            <Pencil className="mr-2 h-4 w-4" />{' '}
                                                            {t('common.edit')}
                                                        </Link>
                                                    </DropdownMenuItem>
                                                    <DropdownMenuSeparator className="bg-border" />
                                                    <DropdownMenuItem
                                                        className="text-destructive focus:bg-destructive/20"
                                                        onClick={() =>
                                                            remove(person.id)
                                                        }
                                                    >
                                                        <Trash className="mr-2 h-4 w-4" />{' '}
                                                        {t('common.delete')}
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>

                {(paginator.prev_page_url || paginator.next_page_url) && (
                    <div className="flex items-center justify-end gap-2">
                        <Button
                            variant="outline"
                            disabled={!paginator.prev_page_url}
                            asChild={!!paginator.prev_page_url}
                        >
                            {paginator.prev_page_url ? (
                                <Link href={paginator.prev_page_url}>
                                    {t('people.index.previous')}
                                </Link>
                            ) : (
                                <span>{t('people.index.previous')}</span>
                            )}
                        </Button>
                        <span className="text-xs text-muted-foreground">
                            {t('people.index.page', {
                                current: paginator.current_page,
                                last: paginator.last_page,
                            })}
                        </span>
                        <Button
                            variant="outline"
                            disabled={!paginator.next_page_url}
                            asChild={!!paginator.next_page_url}
                        >
                            {paginator.next_page_url ? (
                                <Link href={paginator.next_page_url}>
                                    {t('people.index.next')}
                                </Link>
                            ) : (
                                <span>{t('people.index.next')}</span>
                            )}
                        </Button>
                    </div>
                )}
            </div>
        </>
    );
}
