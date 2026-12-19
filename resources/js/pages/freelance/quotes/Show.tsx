import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    Download,
    Printer,
    Copy,
    Briefcase,
    FileText,
    Calendar,
    Building,
    Mail,
} from 'lucide-react';
import React from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    CardFooter,
} from '@/components/ui/card';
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

export default function QuoteShow({ quote }: any) {
    const { t, locale } = useTranslation();
    const dateLocale = locale === 'en' ? 'en-US' : 'es-ES';
    const handleConvert = () => {
        if (confirm(t('freelance.quotes.show.convertConfirm'))) {
            router.post(freelance.quotes.convert(quote.id).url);
        }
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
            <Head
                title={t('freelance.quotes.show.title', {
                    number: quote.quote_number,
                })}
            />

            <div className="mx-auto flex h-full w-full max-w-4xl animate-in flex-col gap-6 p-4 pb-20 duration-700 fade-in md:p-6">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div className="flex items-center gap-4">
                        <Button
                            variant="outline"
                            size="icon"
                            asChild
                            className="border-border bg-card text-muted-foreground hover:bg-foreground/5"
                        >
                            <Link href={freelance.quotes.index().url}>
                                <ArrowLeft className="h-4 w-4" />
                            </Link>
                        </Button>
                        <div>
                            <div className="flex items-center gap-2">
                                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                                    {quote.quote_number}
                                </h1>
                                {getStatusBadge(quote.status)}
                            </div>
                            <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                                <FileText className="h-3 w-3" />{' '}
                                {quote.title ||
                                    t('freelance.quotes.show.defaultTitle')}
                            </p>
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <Button
                            variant="outline"
                            asChild
                            className="border-border bg-card text-muted-foreground hover:bg-foreground/5"
                        >
                            <a
                                href={freelance.quotes.pdf(quote.id).url}
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <Download className="mr-2 h-4 w-4" />{' '}
                                {t('freelance.quotes.show.pdf')}
                            </a>
                        </Button>
                        {quote.status !== 'accepted' && (
                            <Button
                                variant="outline"
                                onClick={handleConvert}
                                className="border-border bg-card text-muted-foreground hover:bg-foreground/5"
                            >
                                <Briefcase className="mr-2 h-4 w-4" />{' '}
                                {t('freelance.quotes.show.convert')}
                            </Button>
                        )}
                        <Button
                            asChild
                            className="bg-primary font-bold text-primary-foreground"
                        >
                            <Link href={freelance.quotes.edit(quote.id).url}>
                                {t('common.edit')}
                            </Link>
                        </Button>
                    </div>
                </div>

                <Card className="overflow-hidden border-border bg-card text-foreground shadow-xl">
                    <CardHeader className="border-b border-border bg-background p-8">
                        <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
                            <div className="space-y-4">
                                <div>
                                    <p className="mb-2 text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                        {t('freelance.quotes.show.client')}
                                    </p>
                                    <p className="flex items-center gap-2 text-xl font-bold text-foreground">
                                        <Building className="h-4 w-4 text-primary" />{' '}
                                        {quote.client?.name}
                                    </p>
                                    <p className="ml-6 text-sm text-foreground/60">
                                        {quote.client?.company}
                                    </p>
                                    <p className="mt-1 ml-6 flex items-center gap-2 text-sm text-foreground/60">
                                        <Mail className="h-3 w-3" />{' '}
                                        {quote.client?.email}
                                    </p>
                                </div>
                            </div>
                            <div className="space-y-4 md:text-right">
                                <div>
                                    <p className="mb-2 text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                        {t(
                                            'freelance.quotes.show.budgetDetails',
                                        )}
                                    </p>
                                    <div className="space-y-1 text-sm">
                                        <p className="text-foreground/80">
                                            <span className="font-medium text-foreground/40">
                                                {t(
                                                    'freelance.quotes.show.date',
                                                )}
                                            </span>{' '}
                                            {new Date(
                                                quote.issue_date,
                                            ).toLocaleDateString(dateLocale)}
                                        </p>
                                        {quote.expiry_date && (
                                            <p className="text-foreground/80">
                                                <span className="font-medium text-foreground/40">
                                                    {t(
                                                        'freelance.quotes.show.validUntil',
                                                    )}
                                                </span>{' '}
                                                {new Date(
                                                    quote.expiry_date,
                                                ).toLocaleDateString(
                                                    dateLocale,
                                                )}
                                            </p>
                                        )}
                                        <p className="text-foreground/80">
                                            <span className="font-medium text-foreground/40">
                                                {t(
                                                    'freelance.quotes.show.currency',
                                                )}
                                            </span>{' '}
                                            {quote.currency?.code}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="p-0">
                        <Table>
                            <TableHeader className="bg-background/50">
                                <TableRow className="border-border hover:bg-transparent">
                                    <TableHead className="h-12 text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                        {t('freelance.quotes.show.description')}
                                    </TableHead>
                                    <TableHead className="h-12 text-center text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                        {t('freelance.quotes.show.hours')}
                                    </TableHead>
                                    <TableHead className="h-12 text-right text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                        {t('freelance.quotes.show.rate')}
                                    </TableHead>
                                    <TableHead className="h-12 text-right text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                        {t('freelance.quotes.show.subtotal')}
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {quote.items.map((item: any, index: number) => (
                                    <TableRow
                                        key={index}
                                        className="border-border hover:bg-foreground/5"
                                    >
                                        <TableCell className="py-4 font-medium text-foreground/90">
                                            {item.description}
                                        </TableCell>
                                        <TableCell className="text-center text-foreground/70">
                                            {item.hours || '-'}
                                        </TableCell>
                                        <TableCell className="text-right text-foreground/70">
                                            {quote.currency?.symbol}{' '}
                                            {Number(
                                                item.hourly_rate,
                                            ).toLocaleString(dateLocale)}
                                        </TableCell>
                                        <TableCell className="text-right font-bold text-primary">
                                            {quote.currency?.symbol}{' '}
                                            {Number(
                                                item.subtotal,
                                            ).toLocaleString(dateLocale)}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </CardContent>
                    <CardFooter className="flex flex-col items-end gap-2 border-t border-border bg-background p-8">
                        <div className="flex w-full items-center justify-between md:w-1/2">
                            <span className="text-sm font-black tracking-widest text-muted-foreground uppercase">
                                {t('freelance.common.totalBudgeted')}
                            </span>
                            <span className="text-3xl font-black text-primary">
                                {quote.currency?.symbol}{' '}
                                {Number(quote.total_amount).toLocaleString(
                                    dateLocale,
                                )}
                            </span>
                        </div>
                    </CardFooter>
                </Card>

                {(quote.notes || quote.terms_and_conditions) && (
                    <div className="grid gap-6 md:grid-cols-2">
                        {quote.notes && (
                            <Card className="border-border bg-card text-foreground">
                                <CardHeader>
                                    <CardTitle className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                                        {t('freelance.quotes.show.notes')}
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <p className="text-sm whitespace-pre-wrap text-foreground/70">
                                        {quote.notes}
                                    </p>
                                </CardContent>
                            </Card>
                        )}
                        {quote.terms_and_conditions && (
                            <Card className="border-border bg-card text-foreground">
                                <CardHeader>
                                    <CardTitle className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                                        {t('freelance.quotes.show.terms')}
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <p className="text-sm whitespace-pre-wrap text-foreground/70">
                                        {quote.terms_and_conditions}
                                    </p>
                                </CardContent>
                            </Card>
                        )}
                    </div>
                )}
            </div>
        </>
    );
}
