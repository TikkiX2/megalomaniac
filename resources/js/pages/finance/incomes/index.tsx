import { Head, Link } from '@inertiajs/react';
import { useTranslation } from '@/lib/i18n';
import type { Income, IncomeSource, Currency } from '@/types/finance';
import finance from '@/routes/finance';

interface Props {
    incomes: {
        data: Income[];
        links: any[];
    };
    incomeSources: IncomeSource[];
    currencies: Currency[];
    summary: {
        currency_id: number;
        total: number;
        currency: Currency;
    }[];
    filters: {
        income_source_id?: string;
        currency_id?: string;
        date_from?: string;
        date_to?: string;
        is_recurring?: string;
    };
}

export default function IncomesIndex({
    incomes,
    incomeSources,
    currencies,
    summary,
    filters,
}: Props) {
    const { t, locale } = useTranslation();

    return (
        <>
            <Head title={t('finance.incomes.metaTitle')} />
            <div className="mx-auto flex w-full max-w-7xl animate-in flex-col gap-8 p-6 duration-700 fade-in lg:p-8">
                {/* Header Section */}
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                    <div>
                        <h2 className="text-3xl font-black tracking-tight text-foreground lg:text-4xl">
                            {t('finance.incomes.title')}
                        </h2>
                        <p className="mt-1 text-base font-medium text-muted-foreground">
                            {t('finance.incomes.description')}
                        </p>
                    </div>
                    <div className="flex gap-3">
                        <Link
                            href={finance.incomes.create().url}
                            className="glow-primary-lg flex items-center gap-2 rounded-lg bg-primary px-5 py-2 text-sm font-black text-primary-foreground transition hover:bg-primary/90 active:scale-95"
                        >
                            <span
                                className="material-symbols-outlined font-bold"
                                style={{ fontSize: '20px' }}
                            >
                                add_circle
                            </span>
                            {t('finance.incomes.add')}
                        </Link>
                    </div>
                </div>

                {/* Summary Widgets */}
                <div className="flex flex-wrap gap-4">
                    {summary.map((s) => (
                        <div
                            key={s.currency_id}
                            className="flex min-w-[150px] flex-col gap-1 rounded-2xl border border-border bg-card p-4"
                        >
                            <span className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                {t('finance.incomes.totalCurrency', {
                                    code: s.currency.code,
                                })}
                            </span>
                            <span className="text-xl font-black text-foreground">
                                {s.currency.symbol}{' '}
                                {parseFloat(s.total as any).toLocaleString(
                                    locale,
                                )}
                            </span>
                        </div>
                    ))}
                </div>

                {/* Incomes Table */}
                <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xl">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="border-b border-border bg-background/50">
                                <th className="px-6 py-4 text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('finance.common.date')}
                                </th>
                                <th className="px-6 py-4 text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('finance.common.source')}
                                </th>
                                <th className="px-6 py-4 text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('finance.common.description')}
                                </th>
                                <th className="px-6 py-4 text-right text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('finance.common.amount')}
                                </th>
                                <th className="px-6 py-4 text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('finance.common.type')}
                                </th>
                                <th className="px-6 py-4 text-[10px] font-black tracking-widest text-muted-foreground uppercase"></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border/30">
                            {incomes.data.length > 0 ? (
                                incomes.data.map((i) => (
                                    <tr
                                        key={i.id}
                                        className="group transition-colors hover:bg-white/[0.02]"
                                    >
                                        <td className="px-6 py-4">
                                            <span className="text-sm font-medium text-muted-foreground">
                                                {new Date(
                                                    i.received_date,
                                                ).toLocaleDateString(locale)}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="text-sm font-bold text-foreground">
                                                {i.income_source?.name}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="text-sm text-muted-foreground">
                                                {i.description || '-'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <span className="text-sm font-black text-primary">
                                                {i.currency?.symbol}{' '}
                                                {parseFloat(
                                                    i.amount as any,
                                                ).toLocaleString(locale)}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            {i.is_recurring ? (
                                                <span className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-[9px] font-black tracking-widest text-primary uppercase">
                                                    <span className="material-symbols-outlined text-[12px]">
                                                        replay
                                                    </span>{' '}
                                                    {t(
                                                        'finance.common.recurring',
                                                    )}
                                                </span>
                                            ) : (
                                                <span className="text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
                                                    {t(
                                                        'finance.common.oneTime',
                                                    )}
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <Link
                                                href={
                                                    finance.incomes.show(i.id)
                                                        .url
                                                }
                                                className="rounded-lg p-2 text-muted-foreground transition-all hover:bg-foreground/5 hover:text-foreground"
                                            >
                                                <span className="material-symbols-outlined text-[20px]">
                                                    visibility
                                                </span>
                                            </Link>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td
                                        colSpan={6}
                                        className="px-6 py-12 text-center"
                                    >
                                        <p className="text-sm font-bold text-muted-foreground uppercase italic">
                                            {t('finance.incomes.empty')}
                                        </p>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </>
    );
}
