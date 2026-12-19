import { Head, Link } from '@inertiajs/react';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import type { Debt, CreditCard, Currency } from '@/types/finance';
import finance from '@/routes/finance';

interface Props {
    debts: {
        data: Debt[];
        links: any[];
    };
    creditCards: CreditCard[];
    currencies: Currency[];
    summary: {
        currency_id: number;
        total: number;
        currency: Currency;
    }[];
    filters: {
        credit_card_id?: string;
        status?: string;
        overdue?: boolean;
    };
}

const DEBT_STATUS_KEYS: Record<string, TranslationKey> = {
    paid: 'finance.debts.statusPaid',
    partial: 'finance.debts.statusPartial',
    pending: 'finance.debts.statusPending',
};

export default function DebtsIndex({
    debts,
    creditCards,
    currencies,
    summary,
    filters,
}: Props) {
    const { t, locale } = useTranslation();

    return (
        <>
            <Head title={t('finance.debts.metaTitle')} />
            <div className="mx-auto flex w-full max-w-7xl animate-in flex-col gap-8 p-6 duration-700 fade-in lg:p-8">
                {/* Header Section */}
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                    <div className="flex w-full items-center justify-between gap-4 md:w-auto">
                        <div>
                            <h2 className="text-3xl font-black tracking-tight text-foreground lg:text-4xl">
                                {t('finance.debts.title')}
                            </h2>
                            <p className="mt-1 text-base font-medium text-orange-300">
                                {t('finance.debts.description')}
                            </p>
                        </div>
                        <Link
                            href={finance.debts.create().url}
                            className="glow-primary-lg flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-black text-primary-foreground transition-all hover:bg-primary/90"
                        >
                            <span className="material-symbols-outlined">
                                add_circle
                            </span>
                            {t('finance.debts.record')}
                        </Link>
                    </div>
                </div>

                {/* Summary Widgets */}
                <div className="flex flex-wrap gap-4">
                    {summary.map((s) => (
                        <div
                            key={s.currency_id}
                            className="flex min-w-[200px] flex-col gap-1 rounded-2xl border border-border bg-card p-4"
                        >
                            <span className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                {t('finance.debts.pendingCurrency', {
                                    code: s.currency.code,
                                })}
                            </span>
                            <span className="text-xl font-black text-rose-400">
                                {s.currency.symbol}{' '}
                                {parseFloat(s.total as any).toLocaleString(
                                    locale,
                                )}
                            </span>
                        </div>
                    ))}
                </div>

                {/* Debts Table */}
                <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xl">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="border-b border-border bg-background/50">
                                <th className="px-6 py-4 text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('finance.debts.dueDate')}
                                </th>
                                <th className="px-6 py-4 text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('finance.debts.descriptionPurchase')}
                                </th>
                                <th className="px-6 py-4 text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('finance.debts.creditCard')}
                                </th>
                                <th className="px-6 py-4 text-right text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('finance.debts.remaining')}
                                </th>
                                <th className="px-6 py-4 text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('finance.common.status')}
                                </th>
                                <th className="px-6 py-4 text-[10px] font-black tracking-widest text-muted-foreground uppercase"></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border/30">
                            {debts.data.length > 0 ? (
                                debts.data.map((d) => {
                                    const isOverdue =
                                        d.due_date &&
                                        new Date(d.due_date) < new Date() &&
                                        d.status !== 'paid';
                                    const statusKey =
                                        DEBT_STATUS_KEYS[d.status] ??
                                        'finance.debts.statusPending';
                                    return (
                                        <tr
                                            key={d.id}
                                            className="group transition-colors hover:bg-white/[0.02]"
                                        >
                                            <td className="px-6 py-4">
                                                <span
                                                    className={`text-sm font-bold ${isOverdue ? 'text-rose-500' : 'text-muted-foreground'}`}
                                                >
                                                    {d.due_date
                                                        ? new Date(
                                                              d.due_date,
                                                          ).toLocaleDateString(
                                                              locale,
                                                          )
                                                        : t(
                                                              'finance.debts.noDate',
                                                          )}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex flex-col">
                                                    <span className="text-sm font-bold text-foreground">
                                                        {d.purchase
                                                            ?.description ||
                                                            d.notes ||
                                                            t(
                                                                'finance.debts.manualDebt',
                                                            )}
                                                    </span>
                                                    {isOverdue && (
                                                        <span className="text-[9px] font-black tracking-tighter text-rose-500 uppercase">
                                                            {t(
                                                                'finance.debts.overdue',
                                                            )}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                {d.credit_card ? (
                                                    <>
                                                        <span className="text-sm font-medium text-foreground">
                                                            {d.credit_card.name}
                                                        </span>
                                                        <span className="ml-2 text-[10px] text-muted-foreground">
                                                            ****{' '}
                                                            {
                                                                d.credit_card
                                                                    .last_four_digits
                                                            }
                                                        </span>
                                                    </>
                                                ) : (
                                                    <span className="text-xs font-bold text-muted-foreground uppercase italic">
                                                        {t(
                                                            'finance.debts.noCard',
                                                        )}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <div className="flex flex-col text-right">
                                                    <span className="text-sm font-black text-rose-400">
                                                        {d.currency?.symbol}{' '}
                                                        {parseFloat(
                                                            d.remaining_amount as any,
                                                        ).toLocaleString(
                                                            locale,
                                                        )}
                                                    </span>
                                                    <span className="text-[10px] text-muted-foreground">
                                                        {t(
                                                            'finance.debts.total',
                                                            {
                                                                amount: `${d.currency?.symbol}${parseFloat(d.total_amount as any).toLocaleString(locale)}`,
                                                            },
                                                        )}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span
                                                    className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[9px] font-black tracking-widest uppercase ${
                                                        d.status === 'paid'
                                                            ? 'border-primary/20 bg-primary/10 text-primary'
                                                            : d.status ===
                                                                'partial'
                                                              ? 'border-sky-400/20 bg-sky-500/10 text-sky-400'
                                                              : 'border-orange-400/20 bg-orange-500/10 text-orange-400'
                                                    }`}
                                                >
                                                    {t(statusKey)}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <Link
                                                    href={
                                                        finance.debts.show(d.id)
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
                                    );
                                })
                            ) : (
                                <tr>
                                    <td
                                        colSpan={6}
                                        className="px-6 py-12 text-center"
                                    >
                                        <p className="text-sm font-bold text-muted-foreground uppercase italic">
                                            {t('finance.debts.empty')}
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
