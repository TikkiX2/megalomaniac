import { Head, Link } from '@inertiajs/react';
import { useTranslation } from '@/lib/i18n';
import type { SavingsReserve, Currency } from '@/types/finance';
import finance from '@/routes/finance';

interface Props {
    reserves: SavingsReserve[];
    currencies: Currency[];
}

export default function SavingsReservesIndex({ reserves, currencies }: Props) {
    const { t, locale } = useTranslation();

    return (
        <>
            <Head title={t('finance.savings.metaTitle')} />
            <div className="mx-auto flex w-full max-w-7xl animate-in flex-col gap-8 p-6 duration-700 fade-in lg:p-8">
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                    <div>
                        <h2 className="text-3xl font-black tracking-tight text-foreground lg:text-4xl">
                            {t('finance.savings.title')}
                        </h2>
                        <p className="mt-1 text-base font-medium text-muted-foreground">
                            {t('finance.savings.description')}
                        </p>
                    </div>
                    <Link
                        href={finance.savingsReserves.create().url}
                        className="glow-primary-lg flex items-center gap-2 rounded-lg bg-primary px-5 py-2 text-sm font-black text-primary-foreground transition hover:bg-primary/90 active:scale-95"
                    >
                        <span
                            className="material-symbols-outlined font-bold"
                            style={{ fontSize: '20px' }}
                        >
                            add
                        </span>
                        {t('finance.savings.new')}
                    </Link>
                </div>

                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {reserves.map((reserve) => (
                        <Link
                            key={reserve.id}
                            href={finance.savingsReserves.show(reserve.id).url}
                            className="group relative flex flex-col gap-4 overflow-hidden rounded-3xl border border-border bg-card p-6 shadow-xl transition-all hover:-translate-y-1 hover:border-primary/50 hover:shadow-2xl"
                        >
                            {!reserve.is_active && (
                                <div className="absolute top-4 right-4 z-10 rounded-full bg-gray-800 px-2 py-0.5 text-[10px] font-bold tracking-wide text-gray-400 uppercase">
                                    {t('finance.savings.archived')}
                                </div>
                            )}

                            <div className="flex items-start justify-between">
                                <div className="flex items-center gap-4">
                                    <div
                                        className="flex h-12 w-12 items-center justify-center rounded-2xl shadow-lg transition-transform group-hover:scale-110"
                                        style={{
                                            backgroundColor: reserve.color,
                                            color: '#1c0f0f',
                                        }}
                                    >
                                        <span className="material-symbols-outlined text-[24px] font-bold">
                                            {reserve.icon || 'savings'}
                                        </span>
                                    </div>
                                    <div className="flex flex-col">
                                        <h3 className="text-xl leading-tight font-black text-foreground transition-colors group-hover:text-primary">
                                            {reserve.name}
                                        </h3>
                                        <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                            {reserve.currency?.code}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="mt-2 flex flex-col gap-1">
                                <span className="text-3xl font-black tracking-tight text-foreground">
                                    {parseFloat(
                                        reserve.current_amount as any,
                                    ).toLocaleString(locale, {
                                        minimumFractionDigits: 2,
                                    })}
                                    <span className="ml-1 text-lg text-muted-foreground">
                                        {reserve.currency?.symbol}
                                    </span>
                                </span>
                                {reserve.goal_amount && (
                                    <span className="text-xs font-medium text-gray-400">
                                        {t('finance.savings.ofGoal', {
                                            amount: parseFloat(
                                                reserve.goal_amount as any,
                                            ).toLocaleString(locale),
                                            symbol:
                                                reserve.currency?.symbol ?? '$',
                                        })}
                                    </span>
                                )}
                            </div>

                            {reserve.goal_amount && (
                                <div className="mt-auto flex flex-col gap-2">
                                    <div className="flex justify-between text-[10px] font-bold tracking-widest uppercase">
                                        <span className="text-muted-foreground">
                                            {t('finance.savings.progress')}
                                        </span>
                                        <span className="text-foreground">
                                            {reserve.progress}%
                                        </span>
                                    </div>
                                    <div className="h-2 w-full rounded-full bg-background">
                                        <div
                                            className="h-full rounded-full transition-all duration-1000 ease-out"
                                            style={{
                                                width: `${Math.min(100, reserve.progress || 0)}%`,
                                                backgroundColor: reserve.color,
                                                boxShadow: `0 0 10px ${reserve.color}40`,
                                            }}
                                        />
                                    </div>
                                </div>
                            )}

                            {reserve.target_date && (
                                <div className="mt-2 flex items-center gap-1 text-[10px] font-bold tracking-widest text-gray-500 uppercase">
                                    <span className="material-symbols-outlined text-[14px]">
                                        event
                                    </span>
                                    {t('finance.savings.targetDate', {
                                        date: new Date(
                                            reserve.target_date,
                                        ).toLocaleDateString(locale),
                                    })}
                                </div>
                            )}
                        </Link>
                    ))}

                    {reserves.length === 0 && (
                        <div className="col-span-full flex flex-col items-center justify-center rounded-3xl border border-dashed border-border p-12 text-center">
                            <div className="mb-4 rounded-full bg-card p-4 text-muted-foreground">
                                <span className="material-symbols-outlined text-4xl">
                                    savings
                                </span>
                            </div>
                            <h3 className="text-lg font-bold text-foreground">
                                {t('finance.savings.emptyTitle')}
                            </h3>
                            <p className="mt-2 max-w-sm text-sm text-gray-400">
                                {t('finance.savings.emptyDescription')}
                            </p>
                            <Link
                                href={finance.savingsReserves.create().url}
                                className="mt-6 inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-black text-primary-foreground transition hover:bg-primary/90"
                            >
                                {t('finance.savings.getStarted')}
                            </Link>
                        </div>
                    )}
                </div>
            </div>
        </>
    );
}
