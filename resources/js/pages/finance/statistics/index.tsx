import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import { AiInsightCard } from '@/components/ai/AiInsightCard';
import { useTranslation } from '@/lib/i18n';
import type { Currency } from '@/types/finance';

interface Props {
    currencies: Currency[];
    currentCurrencyId: number;
    filters: {
        date_from: string;
        date_to: string;
        currency_id: number;
    };
    stats: {
        expenses_by_category: any[];
        monthly_trend: any[];
        debt_summary: any;
    };
}

export default function StatisticsIndex({
    currencies,
    currentCurrencyId,
    filters,
    stats,
}: Props) {
    const { t, locale } = useTranslation();
    const [financeInsight, setFinanceInsight] = useState<string | null>(null);
    const [insightLoading, setInsightLoading] = useState(false);
    const [insightError, setInsightError] = useState<string | null>(null);

    const fetchInsight = async () => {
        setInsightError(null);
        setInsightLoading(true);
        try {
            const res = await fetch('/ai/insights/finance');
            if (!res.ok) {
                setInsightError(t('finance.common.insightError'));
                return;
            }
            const data = await res.json();
            if (!data.insight) {
                setInsightError(
                    data.message ?? t('finance.common.insightError'),
                );
                return;
            }
            setFinanceInsight(data.insight);
        } catch {
            setInsightError(t('finance.common.insightNetworkError'));
        } finally {
            setInsightLoading(false);
        }
    };

    return (
        <>
            <Head title={t('finance.statistics.metaTitle')} />
            <div className="mx-auto flex w-full max-w-7xl animate-in flex-col gap-8 p-6 duration-700 fade-in lg:p-8">
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                    <div>
                        <h2 className="text-3xl font-black tracking-tight text-foreground lg:text-4xl">
                            {t('finance.statistics.title')}
                        </h2>
                        <p className="mt-1 text-base font-medium text-primary">
                            {t('finance.statistics.description')}
                        </p>
                    </div>
                </div>

                {/* Filters */}
                <div className="rounded-2xl border border-border bg-card p-6">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                        <select
                            value={filters.currency_id}
                            className="rounded-lg border-border bg-background px-3 py-2 text-sm text-foreground"
                            onChange={(e) => {
                                /* Handle change */
                            }}
                        >
                            {currencies.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.code}
                                </option>
                            ))}
                        </select>
                        <input
                            type="date"
                            value={filters.date_from}
                            className="rounded-lg border-border bg-background px-3 py-2 text-sm text-foreground"
                        />
                        <input
                            type="date"
                            value={filters.date_to}
                            className="rounded-lg border-border bg-background px-3 py-2 text-sm text-foreground"
                        />
                    </div>
                </div>

                {/* AI Analysis Section */}
                <AiInsightCard
                    title={t('finance.statistics.aiTitle')}
                    insight={financeInsight}
                    loading={insightLoading}
                    icon="account_balance"
                    className="lg:col-span-2"
                    onRequest={fetchInsight}
                    requestLabel={t('finance.common.analyzeWithAi')}
                    error={insightError}
                />

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                    {/* Expenses by Category List (Basic for now) */}
                    <div className="rounded-2xl border border-border bg-card p-6 shadow-xl">
                        <h3 className="mb-6 text-sm font-black tracking-widest text-foreground uppercase">
                            {t('finance.statistics.expensesByCategory')}
                        </h3>
                        <div className="flex flex-col gap-4">
                            {stats.expenses_by_category.length > 0 ? (
                                stats.expenses_by_category.map((item, idx) => (
                                    <div
                                        key={idx}
                                        className="flex flex-col gap-2"
                                    >
                                        <div className="flex items-center justify-between text-sm font-bold text-foreground">
                                            <span>{item.name}</span>
                                            <span>
                                                {item.total.toLocaleString(
                                                    locale,
                                                )}
                                            </span>
                                        </div>
                                        <div className="h-2 w-full rounded-full bg-background">
                                            <div
                                                className="h-full rounded-full transition-all duration-1000"
                                                style={{
                                                    backgroundColor: item.color,
                                                    width: `${Math.min(100, (item.total / stats.expenses_by_category[0].total) * 100)}%`,
                                                }}
                                            ></div>
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <p className="text-center text-sm text-muted-foreground italic">
                                    {t('finance.statistics.noExpenseData')}
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Monthly Trend List */}
                    <div className="rounded-2xl border border-border bg-card p-6 shadow-xl">
                        <h3 className="mb-6 text-sm font-black tracking-widest text-foreground uppercase">
                            {t('finance.statistics.monthlyTrend')}
                        </h3>
                        <div className="flex flex-col gap-4">
                            {stats.monthly_trend.map((item, idx) => (
                                <div
                                    key={idx}
                                    className="flex items-center justify-between border-b border-border/30 pb-3 last:border-0"
                                >
                                    <span className="text-sm font-bold text-foreground">
                                        {item.month}
                                    </span>
                                    <div className="flex gap-4 text-xs font-black tracking-tighter uppercase">
                                        <span className="text-primary">
                                            {t('finance.statistics.trendIn', {
                                                amount: item.income.toLocaleString(
                                                    locale,
                                                ),
                                            })}
                                        </span>
                                        <span className="text-rose-400">
                                            {t('finance.statistics.trendOut', {
                                                amount: item.expenses.toLocaleString(
                                                    locale,
                                                ),
                                            })}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Cashflow Chart Rojizo */}
                    <div className="rounded-2xl border border-border bg-card p-6 shadow-xl lg:col-span-2">
                        <h3 className="mb-6 flex items-center gap-2 text-sm font-black tracking-widest text-foreground uppercase">
                            <span className="material-symbols-outlined text-primary">
                                trending_up
                            </span>
                            {t('finance.statistics.cashflowTitle')}
                        </h3>
                        <div className="flex h-32 items-end gap-2">
                            {stats.monthly_trend.length > 0 ? (
                                stats.monthly_trend.map(
                                    (item: any, idx: number) => {
                                        const max = Math.max(
                                            ...stats.monthly_trend.map(
                                                (m: any) =>
                                                    Math.max(
                                                        m.income,
                                                        m.expenses,
                                                    ),
                                            ),
                                            1,
                                        );
                                        const incomeH =
                                            (item.income / max) * 100;
                                        const expenseH =
                                            (item.expenses / max) * 100;
                                        const cashflow =
                                            item.income - item.expenses;
                                        return (
                                            <div
                                                key={idx}
                                                className="flex flex-1 flex-col items-center gap-1"
                                            >
                                                <div className="flex h-24 w-full items-end justify-center gap-1">
                                                    <div
                                                        className="flex-1 rounded-t bg-primary/90"
                                                        style={{
                                                            height: `${incomeH}%`,
                                                        }}
                                                        title={t(
                                                            'finance.statistics.trendIn',
                                                            {
                                                                amount: item.income,
                                                            },
                                                        )}
                                                    ></div>
                                                    <div
                                                        className="flex-1 rounded-t bg-rose-500/80"
                                                        style={{
                                                            height: `${expenseH}%`,
                                                        }}
                                                        title={t(
                                                            'finance.statistics.trendOut',
                                                            {
                                                                amount: item.expenses,
                                                            },
                                                        )}
                                                    ></div>
                                                </div>
                                                <span
                                                    className={`text-[9px] font-black ${cashflow >= 0 ? 'text-primary' : 'text-rose-400'}`}
                                                >
                                                    {cashflow >= 0 ? '+' : ''}
                                                    {cashflow.toLocaleString(
                                                        locale,
                                                    )}
                                                </span>
                                                <span className="text-[9px] font-bold text-muted-foreground">
                                                    {item.month.slice(0, 3)}
                                                </span>
                                            </div>
                                        );
                                    },
                                )
                            ) : (
                                <p className="w-full text-center text-sm text-muted-foreground italic">
                                    {t('finance.statistics.noTrendData')}
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Debt Summary */}
                    <div className="rounded-2xl border border-border bg-card p-6 shadow-xl lg:col-span-2">
                        <h3 className="mb-6 text-sm font-black tracking-widest text-foreground uppercase">
                            {t('finance.statistics.debtSummary')}
                        </h3>
                        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                            <div className="flex flex-col gap-1 rounded-xl border border-border/50 bg-background/50 p-6">
                                <span className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                                    {t('finance.statistics.paid')}
                                </span>
                                <span className="text-2xl font-black text-primary">
                                    {(
                                        stats.debt_summary?.paid || 0
                                    ).toLocaleString(locale)}
                                </span>
                            </div>
                            <div className="flex flex-col gap-1 rounded-xl border border-border/50 bg-background/50 p-6 text-orange-400">
                                <span className="text-xs font-black tracking-widest uppercase">
                                    {t('finance.statistics.remaining')}
                                </span>
                                <span className="text-2xl font-black">
                                    {(
                                        stats.debt_summary?.remaining || 0
                                    ).toLocaleString(locale)}
                                </span>
                            </div>
                            <div className="flex flex-col gap-1 rounded-xl border border-border/50 bg-background/50 p-6 text-foreground">
                                <span className="text-xs font-black tracking-widest uppercase">
                                    {t('finance.statistics.totalLiability')}
                                </span>
                                <span className="text-2xl font-black">
                                    {(
                                        stats.debt_summary?.total || 0
                                    ).toLocaleString(locale)}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
