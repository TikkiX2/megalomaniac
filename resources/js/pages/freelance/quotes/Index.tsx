import { Head, Link, router } from '@inertiajs/react';
import {
    Plus,
    Search,
    MoreHorizontal,
    Eye,
    Pencil,
    Trash,
    FileDown,
    Copy,
} from 'lucide-react';
import React, { useState } from 'react';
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
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import freelance from '@/routes/freelance';

const QUOTE_STATUS_KEYS: Record<string, TranslationKey> = {
    draft: 'freelance.quoteStatus.draft',
    sent: 'freelance.quoteStatus.sent',
    accepted: 'freelance.quoteStatus.accepted',
    rejected: 'freelance.quoteStatus.rejected',
    expired: 'freelance.quoteStatus.expired',
};

export default function QuotesIndex({ quotes, filters }: any) {
    const { t, locale } = useTranslation();
    const dateLocale = locale === 'en' ? 'en-US' : 'es-ES';
    const [search, setSearch] = useState(filters.search || '');

    const handleSearch = (value: string) => {
        setSearch(value);
        router.get(
            freelance.quotes.index().url,
            { search: value },
            { preserveState: true, replace: true },
        );
    };

    const handleDelete = (id: number) => {
        if (confirm(t('freelance.quotes.deleteConfirm'))) {
            router.delete(freelance.quotes.destroy(id).url);
        }
    };

    const handleDuplicate = (id: number) => {
        router.post(freelance.quotes.duplicate(id).url);
    };

    const getStatusBadge = (status: string) => {
        const styles: Record<string, string> = {
            draft: 'bg-gray-500/20 text-gray-500',
            sent: 'bg-blue-500/20 text-blue-500',
            accepted: 'bg-primary/20 text-primary',
            rejected: 'bg-rose-500/20 text-rose-500',
            expired: 'bg-orange-500/20 text-orange-500',
        };
        return (
            <Badge
                variant="outline"
                className={`border-0 text-[10px] font-black tracking-tighter uppercase ${styles[status] || ''}`}
            >
                {QUOTE_STATUS_KEYS[status]
                    ? t(QUOTE_STATUS_KEYS[status])
                    : status}
            </Badge>
        );
    };

    return (
        <>
            <Head title={t('freelance.quotes.title')} />

            <div className="flex h-full animate-in flex-col gap-6 p-4 duration-700 fade-in md:p-6">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-foreground">
                            {t('freelance.quotes.title')}
                        </h1>
                        <p className="text-muted-foreground">
                            {t('freelance.quotes.subtitle')}
                        </p>
                    </div>
                    <Button
                        asChild
                        className="bg-primary font-bold text-primary-foreground"
                    >
                        <Link href={freelance.quotes.create().url}>
                            <Plus className="mr-2 h-4 w-4" />{' '}
                            {t('freelance.quotes.new')}
                        </Link>
                    </Button>
                </div>

                <div className="flex items-center gap-2">
                    <div className="relative flex-1 md:max-w-sm">
                        <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder={t(
                                'freelance.quotes.searchPlaceholder',
                            )}
                            className="border-border bg-card pl-8"
                            value={search}
                            onChange={(e) => handleSearch(e.target.value)}
                        />
                    </div>
                </div>

                <div className="overflow-hidden rounded-xl border border-border bg-card">
                    <Table>
                        <TableHeader className="bg-background">
                            <TableRow className="border-border hover:bg-transparent">
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('freelance.quotes.table.number')}
                                </TableHead>
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('freelance.quotes.table.client')}
                                </TableHead>
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('freelance.quotes.table.date')}
                                </TableHead>
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('freelance.quotes.table.expires')}
                                </TableHead>
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('freelance.quotes.table.total')}
                                </TableHead>
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('freelance.quotes.table.status')}
                                </TableHead>
                                <TableHead className="w-[80px]"></TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {quotes.data.length === 0 ? (
                                <TableRow className="border-border hover:bg-transparent">
                                    <TableCell
                                        colSpan={7}
                                        className="h-24 text-center text-muted-foreground italic"
                                    >
                                        {t('freelance.quotes.empty')}
                                    </TableCell>
                                </TableRow>
                            ) : (
                                quotes.data.map((quote: any) => (
                                    <TableRow
                                        key={quote.id}
                                        className="border-border hover:bg-foreground/5"
                                    >
                                        <TableCell className="font-bold text-foreground">
                                            {quote.quote_number}
                                        </TableCell>
                                        <TableCell className="text-foreground/80">
                                            {quote.client?.name}
                                        </TableCell>
                                        <TableCell className="text-sm text-foreground/80">
                                            {new Date(
                                                quote.issue_date,
                                            ).toLocaleDateString(dateLocale)}
                                        </TableCell>
                                        <TableCell className="text-sm text-foreground/80">
                                            {quote.expiry_date
                                                ? new Date(
                                                      quote.expiry_date,
                                                  ).toLocaleDateString(
                                                      dateLocale,
                                                  )
                                                : '-'}
                                        </TableCell>
                                        <TableCell className="font-bold text-primary">
                                            {quote.currency?.symbol}{' '}
                                            {Number(
                                                quote.total_amount,
                                            ).toLocaleString(dateLocale)}
                                        </TableCell>
                                        <TableCell>
                                            {getStatusBadge(quote.status)}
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
                                                    <DropdownMenuItem
                                                        asChild
                                                        className="focus:bg-muted focus:text-foreground"
                                                    >
                                                        <Link
                                                            href={
                                                                freelance.quotes.show(
                                                                    quote.id,
                                                                ).url
                                                            }
                                                        >
                                                            <Eye className="mr-2 h-4 w-4" />{' '}
                                                            {t(
                                                                'freelance.quotes.view',
                                                            )}
                                                        </Link>
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        asChild
                                                        className="focus:bg-muted focus:text-foreground"
                                                    >
                                                        <Link
                                                            href={
                                                                freelance.quotes.edit(
                                                                    quote.id,
                                                                ).url
                                                            }
                                                        >
                                                            <Pencil className="mr-2 h-4 w-4" />{' '}
                                                            {t('common.edit')}
                                                        </Link>
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        className="focus:bg-muted focus:text-foreground"
                                                        onClick={() =>
                                                            handleDuplicate(
                                                                quote.id,
                                                            )
                                                        }
                                                    >
                                                        <Copy className="mr-2 h-4 w-4" />{' '}
                                                        {t(
                                                            'freelance.quotes.duplicate',
                                                        )}
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        asChild
                                                        className="focus:bg-muted focus:text-foreground"
                                                    >
                                                        <a
                                                            href={
                                                                freelance.quotes.pdf(
                                                                    quote.id,
                                                                ).url
                                                            }
                                                            target="_blank"
                                                        >
                                                            <FileDown className="mr-2 h-4 w-4" />{' '}
                                                            {t(
                                                                'freelance.quotes.downloadPdf',
                                                            )}
                                                        </a>
                                                    </DropdownMenuItem>
                                                    <DropdownMenuSeparator className="bg-muted" />
                                                    <DropdownMenuItem
                                                        className="text-rose-400 focus:bg-rose-500/20 focus:text-rose-400"
                                                        onClick={() =>
                                                            handleDelete(
                                                                quote.id,
                                                            )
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
            </div>
        </>
    );
}
