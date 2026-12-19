import { Head, Link, useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import type { Withdrawal, WithdrawalCategory, Currency } from '@/types/finance';
import finance from '@/routes/finance';

interface Props {
    withdrawals: {
        data: Withdrawal[];
        links: any[];
    };
    categories: WithdrawalCategory[];
    currencies: Currency[];
    filters: {
        category_id?: string;
        currency_id?: string;
        start_date?: string;
        end_date?: string;
        recurring_only?: boolean;
    };
}

const FREQUENCY_KEYS: Record<string, TranslationKey> = {
    monthly: 'finance.withdrawals.frequencyMonthly',
    weekly: 'finance.withdrawals.frequencyWeekly',
    yearly: 'finance.withdrawals.frequencyYearly',
};

export default function WithdrawalsIndex({
    withdrawals,
    categories,
    currencies,
    filters,
}: Props) {
    const { t, locale } = useTranslation();
    const { data, setData, get, processing } = useForm({
        category_id: filters.category_id || '',
        currency_id: filters.currency_id || '',
        start_date: filters.start_date || '',
        end_date: filters.end_date || '',
        recurring_only: filters.recurring_only || false,
    });

    const handleFilter = (e: React.FormEvent) => {
        e.preventDefault();
        get(finance.withdrawals.index().url, {
            preserveState: true,
        });
    };

    return (
        <>
            <Head title={t('finance.withdrawals.metaTitle')} />
            <div className="mx-auto flex w-full max-w-7xl animate-in flex-col gap-8 p-6 duration-700 fade-in lg:p-8">
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                    <div>
                        <h2 className="text-3xl font-black tracking-tight text-foreground lg:text-4xl">
                            {t('finance.withdrawals.title')}
                        </h2>
                        <p className="mt-1 text-base font-medium text-muted-foreground">
                            {t('finance.withdrawals.description')}
                        </p>
                    </div>
                    <div className="flex gap-3">
                        <Link
                            href={finance.withdrawalCategories.index().url}
                            className="flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-bold text-foreground transition hover:bg-foreground/5"
                        >
                            <span className="material-symbols-outlined text-[20px]">
                                category
                            </span>
                            {t('finance.withdrawals.categories')}
                        </Link>
                        <Link
                            href={finance.withdrawals.create().url}
                            className="glow-primary-lg flex items-center gap-2 rounded-lg bg-primary px-5 py-2 text-sm font-black text-primary-foreground transition hover:bg-primary/90 active:scale-95"
                        >
                            <span
                                className="material-symbols-outlined font-bold"
                                style={{ fontSize: '20px' }}
                            >
                                add
                            </span>
                            {t('finance.withdrawals.add')}
                        </Link>
                    </div>
                </div>

                {/* Filters */}
                <div className="rounded-2xl border border-border bg-card p-6 shadow-xl">
                    <form
                        onSubmit={handleFilter}
                        className="grid grid-cols-1 items-end gap-4 md:grid-cols-2 lg:grid-cols-5"
                    >
                        <div className="flex flex-col gap-1.5">
                            <Label className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                {t('finance.common.category')}
                            </Label>
                            <select
                                value={data.category_id}
                                onChange={(e) =>
                                    setData('category_id', e.target.value)
                                }
                                className="h-10 rounded-lg border-border bg-background px-3 py-2 text-sm text-foreground"
                            >
                                <option value="">
                                    {t('finance.common.allCategories')}
                                </option>
                                {categories.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="flex flex-col gap-1.5">
                            <Label className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                {t('finance.withdrawals.dateRange')}
                            </Label>
                            <div className="flex gap-2">
                                <Input
                                    type="date"
                                    value={data.start_date}
                                    onChange={(e) =>
                                        setData('start_date', e.target.value)
                                    }
                                    className="h-10 border-border bg-background text-xs text-foreground"
                                />
                                <Input
                                    type="date"
                                    value={data.end_date}
                                    onChange={(e) =>
                                        setData('end_date', e.target.value)
                                    }
                                    className="h-10 border-border bg-background text-xs text-foreground"
                                />
                            </div>
                        </div>
                        <div className="flex flex-col gap-1.5">
                            <Label className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                {t('finance.common.currency')}
                            </Label>
                            <select
                                value={data.currency_id}
                                onChange={(e) =>
                                    setData('currency_id', e.target.value)
                                }
                                className="h-10 rounded-lg border-border bg-background px-3 py-2 text-sm text-foreground"
                            >
                                <option value="">
                                    {t('finance.common.allCurrencies')}
                                </option>
                                {currencies.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.code}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="flex items-center gap-2 pb-3">
                            <Checkbox
                                id="recurring_only"
                                checked={data.recurring_only}
                                onCheckedChange={(checked) =>
                                    setData(
                                        'recurring_only',
                                        checked as boolean,
                                    )
                                }
                            />
                            <Label
                                htmlFor="recurring_only"
                                className="cursor-pointer text-xs font-bold text-foreground"
                            >
                                {t('finance.withdrawals.recurringOnly')}
                            </Label>
                        </div>
                        <Button
                            disabled={processing}
                            className="h-10 bg-primary font-black text-primary-foreground hover:bg-primary/90"
                        >
                            {t('finance.withdrawals.applyFilters')}
                        </Button>
                    </form>
                </div>

                {/* Withdrawals List */}
                <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xl">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="border-b border-border bg-background/50">
                                <th className="px-6 py-4 text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('finance.common.date')}
                                </th>
                                <th className="px-6 py-4 text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('finance.common.description')}
                                </th>
                                <th className="px-6 py-4 text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('finance.common.category')}
                                </th>
                                <th className="px-6 py-4 text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('finance.common.type')}
                                </th>
                                <th className="px-6 py-4 text-right text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('finance.common.amount')}
                                </th>
                                <th className="px-6 py-4 text-[10px] font-black tracking-widest text-muted-foreground uppercase"></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border/30">
                            {withdrawals.data.length > 0 ? (
                                withdrawals.data.map((withdrawal) => {
                                    const frequencyKey =
                                        withdrawal.recurrence_frequency
                                            ? FREQUENCY_KEYS[
                                                  withdrawal
                                                      .recurrence_frequency
                                              ]
                                            : undefined;
                                    return (
                                        <tr
                                            key={withdrawal.id}
                                            className="group transition-colors hover:bg-white/[0.02]"
                                        >
                                            <td className="px-6 py-4 text-sm font-medium whitespace-nowrap text-muted-foreground">
                                                {new Date(
                                                    withdrawal.withdrawal_date,
                                                ).toLocaleDateString(locale)}
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex flex-col">
                                                    <span className="text-sm font-bold text-foreground">
                                                        {withdrawal.description}
                                                    </span>
                                                    {withdrawal.notes && (
                                                        <span className="max-w-[200px] truncate text-xs text-gray-400">
                                                            {withdrawal.notes}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                {withdrawal.category ? (
                                                    <span
                                                        className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-black tracking-wide uppercase"
                                                        style={{
                                                            backgroundColor: `${withdrawal.category.color}20`,
                                                            color: withdrawal
                                                                .category.color,
                                                        }}
                                                    >
                                                        {
                                                            withdrawal.category
                                                                .name
                                                        }
                                                    </span>
                                                ) : (
                                                    <span className="text-xs text-gray-500">
                                                        {t(
                                                            'finance.withdrawals.uncategorized',
                                                        )}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4">
                                                {withdrawal.is_recurring ? (
                                                    <div className="flex items-center gap-1.5 text-orange-400">
                                                        <span className="material-symbols-outlined text-[16px]">
                                                            autorenew
                                                        </span>
                                                        <span className="text-xs font-bold capitalize">
                                                            {frequencyKey
                                                                ? t(
                                                                      frequencyKey,
                                                                  )
                                                                : withdrawal.recurrence_frequency}
                                                        </span>
                                                    </div>
                                                ) : (
                                                    <span className="text-xs font-medium text-gray-500">
                                                        {t(
                                                            'finance.common.oneTime',
                                                        )}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <span className="text-sm font-black text-rose-400">
                                                    -
                                                    {parseFloat(
                                                        withdrawal.amount as any,
                                                    ).toLocaleString(locale, {
                                                        minimumFractionDigits: 2,
                                                    })}{' '}
                                                    {
                                                        withdrawal.currency
                                                            ?.symbol
                                                    }
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <div className="flex justify-end gap-2 opacity-0 transition-opacity group-hover:opacity-100">
                                                    <Link
                                                        href={
                                                            finance.withdrawals.destroy(
                                                                withdrawal.id,
                                                            ).url
                                                        }
                                                        method="delete"
                                                        as="button"
                                                        className="p-1 text-rose-500 transition-colors hover:text-rose-400"
                                                    >
                                                        <span className="material-symbols-outlined text-[18px]">
                                                            delete
                                                        </span>
                                                    </Link>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td
                                        colSpan={6}
                                        className="px-6 py-12 text-center text-muted-foreground"
                                    >
                                        <span className="material-symbols-outlined mb-2 text-4xl opacity-50">
                                            receipt_long
                                        </span>
                                        <p className="text-sm font-medium">
                                            {t('finance.withdrawals.empty')}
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
