import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import { AiInsightCard } from '@/components/ai/AiInsightCard';
import { ModuleAiButton } from '@/components/ai/module-ai-button';
import { useTranslation } from '@/lib/i18n';
import type { Currency, Debt } from '@/types/finance';
import finance from '@/routes/finance';

interface Balance {
    currency: Currency;
    balance: number;
    total_income: number;
    total_expenses: number;
}

interface Transaction {
    id: number;
    type:
        | 'income'
        | 'purchase'
        | 'withdrawal'
        | 'reserve_deposit'
        | 'reserve_withdrawal';
    description: string;
    amount: number;
    currency: Currency;
    date: string;
    category?: {
        name: string;
        color: string;
    };
}

interface Stats {
    total_purchases_this_month: number;
    total_incomes_this_month: number;
    total_withdrawals_this_month: number;
    active_debts_count: number;
    overdue_debts_count: number;
}

interface MonthlyBudget {
    spent: number;
    limit: number;
    percent: number;
    remaining: number;
    count: number;
    currency: Currency | null;
}

interface SavingsGoal {
    id: number;
    name: string;
    current_amount: number | string;
    goal_amount: number | string | null;
    progress: number;
    currency?: Currency;
    color: string;
    icon?: string | null;
    target_date?: string | null;
    is_active?: boolean;
}

interface Props {
    balances: Balance[];
    pendingDebts: any[];
    recentTransactions: Transaction[];
    overdueDebts: Debt[];
    stats: Stats;
    monthlyBudget: MonthlyBudget;
    savingsGoals: SavingsGoal[];
}

export default function FinanceDashboard({
    balances,
    pendingDebts,
    recentTransactions,
    overdueDebts,
    stats,
    monthlyBudget,
    savingsGoals,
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
            <Head title={t('finance.dashboard.metaTitle')} />
            <div className="mx-auto flex w-full max-w-7xl animate-in flex-col gap-8 p-4 duration-700 fade-in md:p-6 lg:p-8">
                {/* Header Section */}
                <div className="flex flex-col flex-wrap justify-between gap-4 md:flex-row md:items-end">
                    <div>
                        <h2 className="text-2xl font-black tracking-tight text-foreground md:text-4xl">
                            {t('finance.dashboard.title')}
                        </h2>
                        <p className="mt-1 text-base font-medium text-muted-foreground">
                            {t('finance.dashboard.description')}
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-3">
                        <ModuleAiButton
                            module="finance"
                            className="min-h-[44px] w-full shrink-0 justify-center text-muted-foreground hover:text-primary sm:w-auto"
                        />
                        <Link
                            href={finance.currencyExchanges.create().url}
                            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-border bg-background px-4 py-2 text-sm font-bold text-muted-foreground transition hover:bg-foreground/10 active:scale-95 sm:w-auto"
                        >
                            <span className="material-symbols-outlined text-[20px]">
                                currency_exchange
                            </span>
                            {t('finance.dashboard.newExchange')}
                        </Link>
                        <Link
                            href={finance.purchases.create().url}
                            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-border bg-muted px-4 py-2 text-sm font-bold text-foreground transition hover:bg-foreground/10 active:scale-95 sm:w-auto"
                        >
                            <span className="material-symbols-outlined text-[20px]">
                                add_shopping_cart
                            </span>
                            {t('finance.dashboard.newPurchase')}
                        </Link>
                        <Link
                            href={finance.incomes.create().url}
                            className="glow-primary-lg flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2 text-sm font-black text-primary-foreground transition hover:bg-primary/90 active:scale-95 sm:w-auto"
                        >
                            <span
                                className="material-symbols-outlined font-bold"
                                style={{ fontSize: '20px' }}
                            >
                                payments
                            </span>
                            {t('finance.dashboard.addIncome')}
                        </Link>
                    </div>
                </div>

                {/* Overdue Alert */}
                {overdueDebts.length > 0 && (
                    <div className="flex animate-pulse items-center justify-between rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-rose-400">
                        <div className="flex items-center gap-3">
                            <span className="material-symbols-outlined font-bold">
                                warning
                            </span>
                            <span className="text-sm font-black tracking-widest uppercase">
                                {t(
                                    overdueDebts.length === 1
                                        ? 'finance.dashboard.overdueDebtOne'
                                        : 'finance.dashboard.overdueDebtOther',
                                    { count: overdueDebts.length },
                                )}
                            </span>
                        </div>
                        <Link
                            href={finance.debts.index().url}
                            className="text-xs font-black tracking-tighter uppercase underline"
                        >
                            {t('finance.dashboard.viewDebts')}
                        </Link>
                    </div>
                )}

                {/* Primary Stats Grid */}
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
                    {balances.map((item) => (
                        <div
                            key={item.currency.id}
                            className="group relative overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-lg"
                        >
                            <div className="absolute -top-4 -right-4 h-24 w-24 rounded-full bg-primary/5 blur-2xl transition-colors group-hover:bg-primary/10"></div>
                            <div className="relative z-10 flex flex-col gap-1">
                                <span className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('finance.dashboard.balanceLabel', {
                                        code: item.currency.code,
                                    })}
                                </span>
                                <div className="text-4xl font-black text-foreground tabular-nums md:text-5xl">
                                    {item.currency.symbol}{' '}
                                    {item.balance.toLocaleString(locale)}
                                </div>
                                <div className="mt-4 flex justify-between text-[10px] font-bold text-muted-foreground uppercase">
                                    <span>
                                        {t('finance.dashboard.incomeAmount', {
                                            amount: item.total_income.toLocaleString(
                                                locale,
                                            ),
                                        })}
                                    </span>
                                    <span>
                                        {t('finance.dashboard.spentAmount', {
                                            amount: item.total_expenses.toLocaleString(
                                                locale,
                                            ),
                                        })}
                                    </span>
                                </div>
                            </div>
                        </div>
                    ))}

                    {/* Active Debts Summary Widget */}
                    <div className="group relative overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-lg">
                        <div className="absolute -top-4 -right-4 h-24 w-24 rounded-full bg-orange-500/5 blur-2xl transition-colors group-hover:bg-orange-500/10"></div>
                        <div className="relative z-10 flex flex-col gap-1">
                            <span className="text-[10px] font-black tracking-widest text-orange-400 uppercase">
                                {t('finance.dashboard.activeDebts')}
                            </span>
                            <div className="text-4xl font-black text-foreground tabular-nums md:text-5xl">
                                {stats.active_debts_count}
                            </div>
                            <div className="mt-4 text-[10px] font-bold text-muted-foreground uppercase">
                                {pendingDebts.length > 0
                                    ? pendingDebts
                                          .map(
                                              (d) =>
                                                  `${d.currency.symbol}${d.total.toLocaleString(locale)}`,
                                          )
                                          .join(', ')
                                    : t('finance.dashboard.noPendingDebts')}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Finance Core Avanzado — Budget + Savings Goals (rojizo #EF4444) */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                    {/* Budget Mensual */}
                    <div className="relative flex flex-col gap-5 overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-lg">
                        <div className="pointer-events-none absolute -top-8 -right-8 h-32 w-32 rounded-full bg-primary/5 blur-2xl"></div>
                        <div className="relative z-10 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-primary/20 bg-primary/15 text-primary">
                                    <span className="material-symbols-outlined text-[20px] font-bold">
                                        account_balance_wallet
                                    </span>
                                </div>
                                <h3 className="text-sm font-black tracking-widest text-foreground uppercase">
                                    {t('finance.dashboard.budgetTitle')}
                                </h3>
                            </div>
                            {monthlyBudget && monthlyBudget.count > 0 ? (
                                <span
                                    className={`rounded-full border px-2.5 py-1 text-[10px] font-black tracking-widest uppercase ${
                                        monthlyBudget.percent >= 100
                                            ? 'border-rose-500/20 bg-rose-500/15 text-rose-400'
                                            : monthlyBudget.percent >= 80
                                              ? 'border-orange-500/20 bg-orange-500/15 text-orange-400'
                                              : 'border-primary/20 bg-primary/10 text-primary'
                                    }`}
                                >
                                    {monthlyBudget.percent >= 100
                                        ? t('finance.dashboard.budgetExceeded')
                                        : monthlyBudget.percent >= 80
                                          ? t('finance.dashboard.budgetWarning')
                                          : t(
                                                'finance.dashboard.budgetOnTrack',
                                            )}
                                </span>
                            ) : (
                                <span className="rounded-full border border-foreground/10 bg-foreground/5 px-2.5 py-1 text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {new Date().toLocaleDateString(
                                        locale === 'en' ? 'en-US' : 'es-ES',
                                        { month: 'long' },
                                    )}
                                </span>
                            )}
                        </div>

                        {monthlyBudget ? (
                            <>
                                <div className="relative z-10 flex items-baseline gap-2">
                                    <span className="text-4xl font-black tracking-tight text-foreground tabular-nums md:text-5xl">
                                        {monthlyBudget.currency?.symbol ?? '$'}
                                        {Number(
                                            monthlyBudget.spent,
                                        ).toLocaleString(locale, {
                                            minimumFractionDigits: 2,
                                            maximumFractionDigits: 2,
                                        })}
                                    </span>
                                    <span className="text-sm font-bold text-muted-foreground">
                                        /{' '}
                                        {monthlyBudget.currency?.symbol ?? '$'}
                                        {Number(
                                            monthlyBudget.limit,
                                        ).toLocaleString(locale, {
                                            minimumFractionDigits: 0,
                                        })}
                                    </span>
                                    <span className="ml-auto text-[11px] font-black tracking-widest text-muted-foreground uppercase">
                                        {t(
                                            monthlyBudget.count === 1
                                                ? 'finance.dashboard.purchasesCountOne'
                                                : 'finance.dashboard.purchasesCountOther',
                                            { count: monthlyBudget.count },
                                        )}
                                    </span>
                                </div>

                                <div className="relative z-10 flex flex-col gap-2">
                                    <div className="h-2.5 w-full overflow-hidden rounded-full border border-border/50 bg-background p-0.5">
                                        <div
                                            className={`glow-primary h-full rounded-full transition-all duration-700 ease-out ${monthlyBudget.percent >= 100 ? 'bg-rose-500' : monthlyBudget.percent >= 80 ? 'bg-orange-500' : 'bg-primary'}`}
                                            style={{
                                                width: `${Math.min(100, monthlyBudget.percent)}%`,
                                            }}
                                        />
                                    </div>
                                    <div className="flex justify-between text-[11px] font-bold">
                                        <span
                                            className={
                                                monthlyBudget.percent >= 100
                                                    ? 'text-rose-400'
                                                    : monthlyBudget.percent >=
                                                        80
                                                      ? 'text-orange-400'
                                                      : 'text-primary'
                                            }
                                        >
                                            {t(
                                                'finance.dashboard.percentUsed',
                                                {
                                                    percent:
                                                        monthlyBudget.percent,
                                                },
                                            )}
                                        </span>
                                        <span
                                            className={
                                                monthlyBudget.remaining >= 0
                                                    ? 'text-muted-foreground'
                                                    : 'text-rose-400'
                                            }
                                        >
                                            {monthlyBudget.remaining >= 0
                                                ? t(
                                                      'finance.dashboard.remainingAmount',
                                                      {
                                                          amount: `${monthlyBudget.currency?.symbol ?? '$'}${Math.abs(Number(monthlyBudget.remaining)).toLocaleString(locale, { minimumFractionDigits: 2 })}`,
                                                      },
                                                  )
                                                : t(
                                                      'finance.dashboard.exceededAmount',
                                                      {
                                                          amount: `${monthlyBudget.currency?.symbol ?? '$'}${Math.abs(Number(monthlyBudget.remaining)).toLocaleString(locale, { minimumFractionDigits: 2 })}`,
                                                      },
                                                  )}
                                        </span>
                                    </div>
                                </div>

                                <p className="relative z-10 text-xs font-medium text-muted-foreground">
                                    {t('finance.dashboard.monthlyGoal')}{' '}
                                    <span className="font-black text-foreground">
                                        {monthlyBudget.currency?.symbol ?? '$'}
                                        1.000
                                    </span>{' '}
                                    •{' '}
                                    {monthlyBudget.percent < 80 &&
                                        t(
                                            'finance.dashboard.budgetMessageGood',
                                        )}
                                    {monthlyBudget.percent >= 80 &&
                                        monthlyBudget.percent < 100 &&
                                        t(
                                            'finance.dashboard.budgetMessageWarning',
                                        )}
                                    {monthlyBudget.percent >= 100 &&
                                        t(
                                            'finance.dashboard.budgetMessageExceeded',
                                        )}
                                </p>

                                {monthlyBudget.count === 0 && (
                                    <div className="relative z-10 flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-background p-4 text-center">
                                        <p className="text-xs font-bold text-muted-foreground">
                                            {t(
                                                'finance.dashboard.noPurchasesThisMonth',
                                            )}
                                        </p>
                                        <Link
                                            href={
                                                finance.purchases.create().url
                                            }
                                            className="glow-primary-lg inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-black text-primary-foreground transition hover:bg-primary/90 active:scale-95"
                                        >
                                            <span className="material-symbols-outlined text-[18px]">
                                                add_circle
                                            </span>
                                            {t(
                                                'finance.dashboard.createBudget',
                                            )}
                                        </Link>
                                    </div>
                                )}
                            </>
                        ) : (
                            <div className="relative z-10 flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-background p-6 text-center">
                                <div className="rounded-full border border-primary/20 bg-primary/10 p-3 text-primary">
                                    <span className="material-symbols-outlined text-2xl">
                                        pie_chart
                                    </span>
                                </div>
                                <p className="text-sm font-black text-foreground">
                                    {t('finance.dashboard.noBudget')}
                                </p>
                                <p className="text-xs font-medium text-muted-foreground">
                                    {t('finance.dashboard.noBudgetDescription')}
                                </p>
                                <Link
                                    href={finance.purchases.create().url}
                                    className="glow-primary-lg mt-1 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-black text-primary-foreground transition hover:bg-primary/90 active:scale-95"
                                >
                                    <span className="material-symbols-outlined text-[18px]">
                                        add_circle
                                    </span>
                                    {t('finance.dashboard.createBudget')}
                                </Link>
                            </div>
                        )}
                    </div>

                    {/* Savings Goals */}
                    <div className="relative flex flex-col gap-5 overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-lg">
                        <div className="pointer-events-none absolute -top-8 -right-8 h-32 w-32 rounded-full bg-primary/5 blur-2xl"></div>
                        <div className="relative z-10 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-primary/20 bg-primary/15 text-primary">
                                    <span className="material-symbols-outlined text-[20px] font-bold">
                                        savings
                                    </span>
                                </div>
                                <h3 className="text-sm font-black tracking-widest text-foreground uppercase">
                                    {t('finance.dashboard.savingsTitle')}
                                </h3>
                            </div>
                            <Link
                                href={finance.savingsReserves.index().url}
                                className="text-xs font-bold text-primary hover:underline"
                            >
                                {t('finance.dashboard.viewAll')}
                            </Link>
                        </div>

                        {savingsGoals && savingsGoals.length > 0 ? (
                            <div className="relative z-10 flex flex-col gap-3">
                                {savingsGoals.slice(0, 3).map((goal) => {
                                    const current = parseFloat(
                                        String(goal.current_amount ?? 0),
                                    );
                                    const target = goal.goal_amount
                                        ? parseFloat(String(goal.goal_amount))
                                        : null;
                                    const progress = target
                                        ? Math.min(
                                              100,
                                              Number(goal.progress ?? 0),
                                          )
                                        : 0;
                                    const pctLabel = target
                                        ? `${progress}%`
                                        : t('finance.dashboard.noGoal');
                                    return (
                                        <div
                                            key={goal.id}
                                            className="flex flex-col gap-3 rounded-xl border border-border/50 bg-background p-4 transition-colors hover:border-border"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <div className="flex min-w-0 items-center gap-3">
                                                    <div
                                                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg shadow-sm"
                                                        style={{
                                                            backgroundColor:
                                                                goal.color ||
                                                                '#EF4444',
                                                        }}
                                                    >
                                                        <span className="material-symbols-outlined text-[18px] font-bold text-foreground">
                                                            {goal.icon ||
                                                                'savings'}
                                                        </span>
                                                    </div>
                                                    <span className="truncate text-sm font-black text-foreground">
                                                        {goal.name}
                                                    </span>
                                                </div>
                                                <span className="shrink-0 text-xs font-bold text-muted-foreground">
                                                    {goal.currency?.symbol ??
                                                        '$'}
                                                    {current.toLocaleString(
                                                        locale,
                                                        {
                                                            minimumFractionDigits: 2,
                                                        },
                                                    )}{' '}
                                                    {target
                                                        ? `/ ${goal.currency?.symbol ?? '$'}${target.toLocaleString(locale, { minimumFractionDigits: 0 })}`
                                                        : ''}
                                                </span>
                                            </div>
                                            {target ? (
                                                <>
                                                    <div className="h-2 w-full overflow-hidden rounded-full border border-border/30 bg-card p-0.5">
                                                        <div
                                                            className="glow-primary-lg h-full rounded-full bg-primary transition-all duration-700 ease-out"
                                                            style={{
                                                                width: `${progress}%`,
                                                            }}
                                                        />
                                                    </div>
                                                    <div className="flex justify-between text-[10px] font-black tracking-widest uppercase">
                                                        <span className="text-primary">
                                                            {pctLabel}
                                                        </span>
                                                        <span className="text-muted-foreground">
                                                            {goal.currency
                                                                ?.code ?? ''}
                                                        </span>
                                                    </div>
                                                </>
                                            ) : (
                                                <p className="text-[11px] font-bold text-muted-foreground">
                                                    {t(
                                                        'finance.dashboard.noGoalDefined',
                                                    )}
                                                    <Link
                                                        href={
                                                            finance.savingsReserves.show(
                                                                goal.id,
                                                            ).url
                                                        }
                                                        className="text-primary hover:underline"
                                                    >
                                                        {t(
                                                            'finance.dashboard.defineGoal',
                                                        )}
                                                    </Link>
                                                </p>
                                            )}
                                        </div>
                                    );
                                })}
                                <Link
                                    href={finance.savingsReserves.create().url}
                                    className="mt-1 inline-flex items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-background/50 px-4 py-2.5 text-xs font-black tracking-widest text-muted-foreground uppercase transition hover:border-primary/30 hover:bg-primary/5 hover:text-primary"
                                >
                                    <span className="material-symbols-outlined text-[16px]">
                                        add
                                    </span>
                                    {t('finance.dashboard.newGoal')}
                                </Link>
                            </div>
                        ) : (
                            <div className="relative z-10 flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-background p-6 text-center">
                                <div className="rounded-full border border-border bg-card p-3 text-muted-foreground">
                                    <span className="material-symbols-outlined text-2xl">
                                        savings
                                    </span>
                                </div>
                                <p className="text-sm font-black text-foreground">
                                    {t('finance.dashboard.noGoals')}
                                </p>
                                <p className="max-w-[260px] text-xs leading-relaxed font-medium text-muted-foreground">
                                    {t('finance.dashboard.noGoalsDescription')}
                                </p>
                                <Link
                                    href={finance.savingsReserves.create().url}
                                    className="glow-primary-lg mt-1 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-black text-primary-foreground transition hover:bg-primary/90 active:scale-95"
                                >
                                    <span className="material-symbols-outlined text-[18px]">
                                        add_circle
                                    </span>
                                    {t('finance.dashboard.createBudget')}
                                </Link>
                            </div>
                        )}
                    </div>
                </div>

                {/* Bento Grid */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                    {/* AI Insights */}
                    <AiInsightCard
                        title={t('finance.dashboard.aiInsightsTitle')}
                        insight={financeInsight}
                        loading={insightLoading}
                        icon="account_balance"
                        onRequest={fetchInsight}
                        requestLabel={t('finance.common.analyzeWithAi')}
                        error={insightError}
                    />

                    {/* Recent Transactions */}
                    <div className="rounded-2xl border border-border bg-card p-6 lg:col-span-2">
                        <div className="mb-6 flex items-center justify-between">
                            <h3 className="text-sm font-black tracking-widest text-foreground uppercase">
                                {t('finance.dashboard.recentTransactions')}
                            </h3>
                            <Link
                                href={finance.purchases.index().url}
                                className="text-xs font-bold text-primary hover:underline"
                            >
                                {t('finance.dashboard.viewAll')}
                            </Link>
                        </div>
                        <div className="flex flex-col gap-4">
                            {recentTransactions.length > 0 ? (
                                recentTransactions.map((tx, idx) => (
                                    <div
                                        key={idx}
                                        className="flex items-center justify-between border-b border-border/50 pb-4 last:border-0 last:pb-0"
                                    >
                                        <div className="flex items-center gap-4">
                                            <div
                                                className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                                                    tx.type === 'income'
                                                        ? 'bg-primary/10 text-primary'
                                                        : tx.type === 'purchase'
                                                          ? 'bg-rose-500/10 text-rose-500'
                                                          : tx.type ===
                                                              'withdrawal'
                                                            ? 'bg-orange-500/10 text-orange-500'
                                                            : 'bg-blue-500/10 text-blue-500'
                                                }`}
                                            >
                                                <span className="material-symbols-outlined">
                                                    {tx.type === 'income'
                                                        ? 'add_circle'
                                                        : tx.type === 'purchase'
                                                          ? 'remove_circle'
                                                          : tx.type ===
                                                              'withdrawal'
                                                            ? 'receipt_long'
                                                            : 'savings'}
                                                </span>
                                            </div>
                                            <div className="flex flex-col">
                                                <span className="text-sm font-bold text-foreground">
                                                    {tx.description}
                                                </span>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-[10px] font-medium text-muted-foreground">
                                                        {new Date(
                                                            tx.date,
                                                        ).toLocaleDateString(
                                                            locale,
                                                        )}
                                                    </span>
                                                    {tx.category && (
                                                        <span
                                                            className="rounded-full px-1.5 py-0.5 text-[8px] font-black tracking-tighter uppercase"
                                                            style={{
                                                                backgroundColor: `${tx.category.color}20`,
                                                                color: tx
                                                                    .category
                                                                    .color,
                                                            }}
                                                        >
                                                            {tx.category.name}
                                                        </span>
                                                    )}
                                                    {/* Show type tag for reserves */}
                                                    {(tx.type ===
                                                        'reserve_deposit' ||
                                                        tx.type ===
                                                            'reserve_withdrawal') && (
                                                        <span className="rounded-full bg-blue-500/20 px-1.5 py-0.5 text-[8px] font-black tracking-tighter text-blue-400 uppercase">
                                                            {t(
                                                                'finance.dashboard.reserveTag',
                                                            )}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                        <div
                                            className={`text-sm font-black ${tx.type === 'income' || tx.type === 'reserve_withdrawal' ? 'text-primary' : 'text-rose-400'} `}
                                        >
                                            {tx.type === 'income' ||
                                            tx.type === 'reserve_withdrawal'
                                                ? '+'
                                                : '-'}
                                            {tx.currency.symbol}
                                            {tx.amount.toLocaleString(locale)}
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <div className="py-12 text-center text-sm font-bold text-muted-foreground uppercase italic">
                                    {t('finance.dashboard.noTransactions')}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Quick Stats & Quick Actions */}
                    <div className="flex flex-col gap-6">
                        <div className="rounded-2xl border border-border bg-card p-6">
                            <h3 className="mb-6 text-sm font-black tracking-widest text-foreground uppercase">
                                {t('finance.dashboard.monthlyStats')}
                            </h3>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="flex flex-col gap-1 rounded-xl border border-border/50 bg-background p-4">
                                    <span className="text-[9px] font-black tracking-widest text-muted-foreground uppercase">
                                        {t('finance.dashboard.statsPurchases')}
                                    </span>
                                    <span className="text-xl font-black text-foreground">
                                        {stats.total_purchases_this_month}
                                    </span>
                                </div>
                                <div className="flex flex-col gap-1 rounded-xl border border-border/50 bg-background p-4">
                                    <span className="text-[9px] font-black tracking-widest text-muted-foreground uppercase">
                                        {t('finance.dashboard.statsIncomes')}
                                    </span>
                                    <span className="text-xl font-black text-foreground">
                                        {stats.total_incomes_this_month}
                                    </span>
                                </div>
                                <div className="col-span-2 flex flex-col gap-1 rounded-xl border border-border/50 bg-background p-4">
                                    <span className="text-[9px] font-black tracking-widest text-muted-foreground uppercase">
                                        {t(
                                            'finance.dashboard.statsWithdrawals',
                                        )}
                                    </span>
                                    <span className="text-xl font-black text-foreground">
                                        {stats.total_withdrawals_this_month}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="rounded-2xl border border-border bg-card p-6">
                            <h3 className="mb-4 text-sm font-black tracking-widest text-foreground uppercase">
                                {t('finance.dashboard.management')}
                            </h3>
                            <div className="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-1">
                                <Link
                                    href={finance.withdrawals.index().url}
                                    className="col-span-1 flex items-center gap-3 rounded-xl border border-border/30 bg-background p-4 text-sm font-bold text-foreground transition-colors hover:bg-muted"
                                >
                                    <span className="material-symbols-outlined text-primary">
                                        receipt_long
                                    </span>
                                    {t('finance.dashboard.withdrawalsServices')}
                                </Link>
                                <Link
                                    href={finance.savingsReserves.index().url}
                                    className="col-span-1 flex items-center gap-3 rounded-xl border border-border/30 bg-background p-4 text-sm font-bold text-foreground transition-colors hover:bg-muted"
                                >
                                    <span className="material-symbols-outlined text-primary">
                                        savings
                                    </span>
                                    {t('finance.dashboard.savingsReserves')}
                                </Link>
                                <Link
                                    href={finance.creditCards.index().url}
                                    className="col-span-1 flex items-center gap-3 rounded-xl border border-border/30 bg-background p-4 text-sm font-bold text-foreground transition-colors hover:bg-muted"
                                >
                                    <span className="material-symbols-outlined text-primary">
                                        credit_card
                                    </span>
                                    {t('finance.dashboard.creditCards')}
                                </Link>
                                <Link
                                    href={finance.currencies.index().url}
                                    className="col-span-1 flex items-center gap-3 rounded-xl border border-border/30 bg-background p-4 text-sm font-bold text-foreground transition-colors hover:bg-muted"
                                >
                                    <span className="material-symbols-outlined text-primary">
                                        currency_exchange
                                    </span>
                                    {t('finance.dashboard.currenciesRates')}
                                </Link>
                                <Link
                                    href={finance.categories.index().url}
                                    className="col-span-1 flex items-center gap-3 rounded-xl border border-border/30 bg-background p-4 text-sm font-bold text-foreground transition-colors hover:bg-muted"
                                >
                                    <span className="material-symbols-outlined text-primary">
                                        category
                                    </span>
                                    {t('finance.dashboard.purchaseCategories')}
                                </Link>
                                <Link
                                    href={finance.incomeSources.index().url}
                                    className="col-span-1 flex items-center gap-3 rounded-xl border border-border/30 bg-background p-4 text-sm font-bold text-foreground transition-colors hover:bg-muted"
                                >
                                    <span className="material-symbols-outlined text-primary">
                                        source
                                    </span>
                                    {t('finance.dashboard.incomeSources')}
                                </Link>
                                <Link
                                    href={finance.debts.index().url}
                                    className="col-span-1 flex items-center gap-3 rounded-xl border border-border/30 bg-background p-4 text-sm font-bold text-foreground transition-colors hover:bg-muted"
                                >
                                    <span className="material-symbols-outlined text-primary">
                                        account_balance_wallet
                                    </span>
                                    {t('finance.dashboard.debtsTracking')}
                                </Link>
                                <Link
                                    href={finance.statistics().url}
                                    className="flex items-center gap-3 rounded-xl border border-border/30 bg-background p-4 text-sm font-bold text-foreground transition-colors hover:bg-muted md:col-span-2 lg:col-span-1"
                                >
                                    <span className="material-symbols-outlined text-primary">
                                        analytics
                                    </span>
                                    {t('finance.dashboard.fullStatistics')}
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
