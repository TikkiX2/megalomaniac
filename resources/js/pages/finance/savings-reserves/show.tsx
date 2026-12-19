import { Head, Link, useForm, router } from '@inertiajs/react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useTranslation } from '@/lib/i18n';
import type { SavingsReserve } from '@/types/finance';
import finance from '@/routes/finance';

interface Props {
    reserve: SavingsReserve;
}

export default function SavingsReserveShow({ reserve }: Props) {
    const { t, locale } = useTranslation();
    const [actionType, setActionType] = useState<'deposit' | 'withdraw' | null>(
        null,
    );

    const { data, setData, post, processing, reset, errors } = useForm({
        amount: '',
        date: new Date().toISOString().split('T')[0],
        description: '',
    });

    const handleTransaction = (e: React.FormEvent) => {
        e.preventDefault();
        if (!actionType) return;

        const route =
            actionType === 'deposit'
                ? finance.savingsReserves.deposit(reserve.id)
                : finance.savingsReserves.withdraw(reserve.id);

        post(route.url, {
            onSuccess: () => {
                reset();
                setActionType(null);
            },
        });
    };

    return (
        <>
            <Head title={reserve.name} />
            <div className="mx-auto flex w-full max-w-5xl animate-in flex-col gap-8 p-6 duration-700 fade-in lg:p-8">
                <div className="flex items-center gap-4">
                    <Link
                        href={finance.savingsReserves.index().url}
                        className="rounded-full p-2 text-muted-foreground transition-all hover:bg-foreground/5"
                    >
                        <span className="material-symbols-outlined">
                            arrow_back
                        </span>
                    </Link>
                    <div>
                        <h2 className="text-3xl font-black tracking-tight text-foreground">
                            {reserve.name}
                        </h2>
                        <p className="text-sm font-medium text-muted-foreground">
                            {reserve.description ||
                                t('finance.savings.detailsFallback')}
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
                    {/* Main Stats Card */}
                    <div className="flex flex-col gap-8 lg:col-span-2">
                        <div className="relative overflow-hidden rounded-3xl border border-border bg-card p-8 shadow-2xl">
                            <div className="flex items-start justify-between">
                                <span className="text-sm font-black tracking-widest text-muted-foreground uppercase">
                                    {t('finance.savings.currentBalance')}
                                </span>
                                <div
                                    className="flex h-12 w-12 items-center justify-center rounded-xl shadow-lg"
                                    style={{ backgroundColor: reserve.color }}
                                >
                                    <span className="material-symbols-outlined text-2xl font-bold text-foreground">
                                        {reserve.icon || 'savings'}
                                    </span>
                                </div>
                            </div>

                            <div className="mt-4 flex items-baseline gap-2">
                                <h3 className="text-5xl font-black tracking-tight text-foreground">
                                    {parseFloat(
                                        reserve.current_amount as any,
                                    ).toLocaleString(locale, {
                                        minimumFractionDigits: 2,
                                    })}
                                </h3>
                                <span className="text-2xl font-bold text-muted-foreground">
                                    {reserve.currency?.code}
                                </span>
                            </div>

                            {reserve.goal_amount && (
                                <div className="mt-8 flex flex-col gap-3">
                                    <div className="flex justify-between text-xs font-bold tracking-widest uppercase">
                                        <span className="text-muted-foreground">
                                            {t('finance.savings.goalLabel', {
                                                amount: parseFloat(
                                                    reserve.goal_amount as any,
                                                ).toLocaleString(locale),
                                                symbol:
                                                    reserve.currency?.symbol ??
                                                    '$',
                                            })}
                                        </span>
                                        <span className="text-foreground">
                                            {t(
                                                'finance.savings.percentAchieved',
                                                {
                                                    percent:
                                                        reserve.progress ?? 0,
                                                },
                                            )}
                                        </span>
                                    </div>
                                    <div className="h-4 w-full overflow-hidden rounded-full bg-background">
                                        <div
                                            className="relative h-full transition-all duration-1000 ease-out"
                                            style={{
                                                width: `${Math.min(100, reserve.progress || 0)}%`,
                                                backgroundColor: reserve.color,
                                            }}
                                        >
                                            <div className="absolute inset-0 animate-[shimmer_2s_infinite] bg-foreground/20"></div>
                                        </div>
                                    </div>
                                    {reserve.target_date && (
                                        <p className="text-center text-xs font-medium text-gray-500">
                                            {t(
                                                'finance.savings.targetDateLong',
                                                {
                                                    date: new Date(
                                                        reserve.target_date,
                                                    ).toLocaleDateString(
                                                        locale,
                                                    ),
                                                },
                                            )}
                                        </p>
                                    )}
                                </div>
                            )}

                            {/* Action Buttons */}
                            <div className="mt-8 flex gap-4">
                                <Button
                                    onClick={() =>
                                        setActionType(
                                            actionType === 'deposit'
                                                ? null
                                                : 'deposit',
                                        )
                                    }
                                    className="h-12 flex-1 bg-primary font-black text-primary-foreground hover:bg-primary/90"
                                >
                                    <span className="material-symbols-outlined mr-2">
                                        add
                                    </span>
                                    {t('finance.savings.deposit')}
                                </Button>
                                <Button
                                    onClick={() =>
                                        setActionType(
                                            actionType === 'withdraw'
                                                ? null
                                                : 'withdraw',
                                        )
                                    }
                                    className="h-12 flex-1 border border-border bg-background font-bold text-foreground hover:bg-foreground/5"
                                >
                                    <span className="material-symbols-outlined mr-2">
                                        remove
                                    </span>
                                    {t('finance.savings.withdraw')}
                                </Button>
                            </div>

                            {/* Transaction Form Panel */}
                            {actionType && (
                                <div className="mt-6 animate-in rounded-xl border border-border bg-background/50 p-6 slide-in-from-top-4">
                                    <h4 className="mb-4 text-sm font-black tracking-widest text-foreground uppercase">
                                        {actionType === 'deposit'
                                            ? t('finance.savings.makeDeposit')
                                            : t(
                                                  'finance.savings.makeWithdrawal',
                                              )}
                                    </h4>
                                    <form
                                        onSubmit={handleTransaction}
                                        className="flex flex-col gap-4"
                                    >
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="flex flex-col gap-1.5">
                                                <Label className="text-[10px] font-bold text-muted-foreground uppercase">
                                                    {t('finance.common.amount')}
                                                </Label>
                                                <Input
                                                    type="number"
                                                    step="0.01"
                                                    value={data.amount}
                                                    onChange={(e) =>
                                                        setData(
                                                            'amount',
                                                            e.target.value,
                                                        )
                                                    }
                                                    required
                                                    className="border-border bg-background text-foreground"
                                                    autoFocus
                                                />
                                            </div>
                                            <div className="flex flex-col gap-1.5">
                                                <Label className="text-[10px] font-bold text-muted-foreground uppercase">
                                                    {t('finance.common.date')}
                                                </Label>
                                                <Input
                                                    type="date"
                                                    value={data.date}
                                                    onChange={(e) =>
                                                        setData(
                                                            'date',
                                                            e.target.value,
                                                        )
                                                    }
                                                    required
                                                    className="border-border bg-background text-foreground"
                                                />
                                            </div>
                                        </div>
                                        <div className="flex flex-col gap-1.5">
                                            <Label className="text-[10px] font-bold text-muted-foreground uppercase">
                                                {t(
                                                    'finance.common.descriptionOptional',
                                                )}
                                            </Label>
                                            <Input
                                                value={data.description}
                                                onChange={(e) =>
                                                    setData(
                                                        'description',
                                                        e.target.value,
                                                    )
                                                }
                                                className="border-border bg-background text-foreground"
                                                placeholder={
                                                    actionType === 'deposit'
                                                        ? t(
                                                              'finance.savings.depositPlaceholder',
                                                          )
                                                        : t(
                                                              'finance.savings.withdrawPlaceholder',
                                                          )
                                                }
                                            />
                                        </div>
                                        <div className="mt-2 flex justify-end gap-2">
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                onClick={() =>
                                                    setActionType(null)
                                                }
                                                className="text-muted-foreground"
                                            >
                                                {t('finance.common.cancel')}
                                            </Button>
                                            <Button
                                                disabled={processing}
                                                className="bg-secondary font-bold text-secondary-foreground hover:bg-secondary/80"
                                            >
                                                {actionType === 'deposit'
                                                    ? t(
                                                          'finance.savings.confirmDeposit',
                                                      )
                                                    : t(
                                                          'finance.savings.confirmWithdrawal',
                                                      )}
                                            </Button>
                                        </div>
                                    </form>
                                </div>
                            )}
                        </div>

                        {/* Transactions History */}
                        <div className="rounded-3xl border border-border bg-card p-8 shadow-xl">
                            <h3 className="mb-6 text-lg font-black text-foreground">
                                {t('finance.savings.transactionHistory')}
                            </h3>
                            <div className="flex flex-col gap-4">
                                {reserve.transactions &&
                                reserve.transactions.length > 0 ? (
                                    reserve.transactions.map((tx) => (
                                        <div
                                            key={tx.id}
                                            className="flex items-center justify-between border-b border-border/50 pb-4 last:border-0 last:pb-0"
                                        >
                                            <div className="flex items-center gap-4">
                                                <div
                                                    className={`flex h-10 w-10 items-center justify-center rounded-full ${tx.transaction_type === 'deposit' ? 'bg-primary/10 text-primary' : 'bg-rose-500/10 text-rose-500'}`}
                                                >
                                                    <span className="material-symbols-outlined text-[20px]">
                                                        {tx.transaction_type ===
                                                        'deposit'
                                                            ? 'arrow_downward'
                                                            : 'arrow_upward'}
                                                    </span>
                                                </div>
                                                <div className="flex flex-col">
                                                    <span className="text-sm font-bold text-foreground">
                                                        {tx.description ||
                                                            (tx.transaction_type ===
                                                            'deposit'
                                                                ? t(
                                                                      'finance.savings.txDeposit',
                                                                  )
                                                                : t(
                                                                      'finance.savings.txWithdrawal',
                                                                  ))}
                                                    </span>
                                                    <span className="text-xs font-medium text-gray-400">
                                                        {new Date(
                                                            tx.transaction_date,
                                                        ).toLocaleDateString(
                                                            locale,
                                                        )}
                                                    </span>
                                                </div>
                                            </div>
                                            <span
                                                className={`text-base font-black ${tx.transaction_type === 'deposit' ? 'text-primary' : 'text-rose-500'}`}
                                            >
                                                {tx.transaction_type ===
                                                'deposit'
                                                    ? '+'
                                                    : '-'}
                                                {parseFloat(
                                                    tx.amount as any,
                                                ).toLocaleString(locale)}
                                            </span>
                                        </div>
                                    ))
                                ) : (
                                    <div className="py-8 text-center text-sm text-gray-500">
                                        {t('finance.savings.noTransactions')}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Sidebar / Actions */}
                    <div className="flex flex-col gap-6">
                        <div className="rounded-2xl border border-border bg-card p-6">
                            <h4 className="mb-4 text-xs font-black tracking-widest text-muted-foreground uppercase">
                                {t('finance.savings.quickActions')}
                            </h4>
                            <div className="flex flex-col gap-2">
                                <Link
                                    href={
                                        finance.savingsReserves.edit(reserve.id)
                                            .url
                                    }
                                    className="flex w-full items-center gap-3 rounded-lg bg-background px-4 py-3 text-sm font-bold text-gray-300 transition hover:bg-background/80 hover:text-foreground"
                                >
                                    <span className="material-symbols-outlined text-[20px]">
                                        edit
                                    </span>
                                    {t('finance.savings.editDetails')}
                                </Link>
                                <Link
                                    href={
                                        finance.savingsReserves.destroy(
                                            reserve.id,
                                        ).url
                                    }
                                    method="delete"
                                    as="button"
                                    className="flex w-full items-center gap-3 rounded-lg bg-background px-4 py-3 text-sm font-bold text-rose-500 transition hover:bg-rose-950/20 hover:text-rose-400"
                                >
                                    <span className="material-symbols-outlined text-[20px]">
                                        delete
                                    </span>
                                    {t('finance.savings.deleteReserve')}
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
