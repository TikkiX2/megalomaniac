import { Head, Link, useForm } from '@inertiajs/react';
import { useTranslation } from '@/lib/i18n';
import type { CurrencyExchange } from '@/types/finance';
import finance from '@/routes/finance';

interface Props {
    exchanges: {
        data: CurrencyExchange[];
        links: any[];
    };
}

export default function ExchangeIndex({ exchanges }: Props) {
    const { t, locale } = useTranslation();
    const { delete: destroy } = useForm();

    const handleDelete = (id: number) => {
        if (confirm(t('finance.currencyExchanges.confirmDelete'))) {
            destroy(finance.currencyExchanges.destroy(id).url);
        }
    };

    return (
        <>
            <Head title={t('finance.currencyExchanges.metaTitle')} />
            <div className="mx-auto flex w-full max-w-7xl animate-in flex-col gap-8 p-6 duration-700 fade-in lg:p-8">
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                    <div>
                        <h2 className="text-3xl font-black tracking-tight text-foreground uppercase lg:text-4xl">
                            {t('finance.currencyExchanges.title')}
                        </h2>
                        <p className="mt-1 text-base font-medium text-muted-foreground">
                            {t('finance.currencyExchanges.description')}
                        </p>
                    </div>
                    <Link
                        href={finance.currencyExchanges.create().url}
                        className="glow-primary-lg flex items-center gap-2 rounded-lg bg-primary px-5 py-2 text-sm font-black text-primary-foreground transition hover:bg-primary/90 active:scale-95"
                    >
                        <span
                            className="material-symbols-outlined font-bold"
                            style={{ fontSize: '20px' }}
                        >
                            currency_exchange
                        </span>
                        {t('finance.currencyExchanges.new')}
                    </Link>
                </div>

                <div className="overflow-hidden rounded-2xl border border-border bg-card">
                    <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left">
                            <thead>
                                <tr className="border-b border-border bg-background/50">
                                    <th className="px-6 py-4 text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                        {t('finance.common.date')}
                                    </th>
                                    <th className="px-6 py-4 text-[10px] font-black tracking-widest text-rose-400 uppercase">
                                        {t('finance.currencyExchanges.sold')}
                                    </th>
                                    <th className="px-6 py-4 text-[10px] font-black tracking-widest text-primary uppercase">
                                        {t('finance.currencyExchanges.bought')}
                                    </th>
                                    <th className="px-6 py-4 text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                        {t('finance.exchangeRates.rateHeader')}
                                    </th>
                                    <th className="px-6 py-4 text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                        {t('finance.common.notes')}
                                    </th>
                                    <th className="px-6 py-4 text-right text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                        {t('finance.common.actions')}
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/50">
                                {exchanges.data.length > 0 ? (
                                    exchanges.data.map((ex) => (
                                        <tr
                                            key={ex.id}
                                            className="transition-colors hover:bg-foreground/5"
                                        >
                                            <td className="px-6 py-4 text-sm font-medium text-foreground">
                                                {new Date(
                                                    ex.exchange_date,
                                                ).toLocaleDateString(locale)}
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex flex-col">
                                                    <span className="text-sm font-black text-rose-400">
                                                        -
                                                        {
                                                            ex.from_currency
                                                                ?.symbol
                                                        }
                                                        {ex.from_amount.toLocaleString(
                                                            locale,
                                                        )}
                                                    </span>
                                                    <span className="text-[10px] font-bold text-muted-foreground uppercase">
                                                        {ex.from_currency?.code}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex flex-col">
                                                    <span className="text-sm font-black text-primary">
                                                        +
                                                        {ex.to_amount.toLocaleString(
                                                            locale,
                                                        )}{' '}
                                                        {ex.to_currency?.code}
                                                    </span>
                                                    {ex.to_reserve ? (
                                                        <span className="flex items-center gap-1 text-[10px] font-black text-primary uppercase">
                                                            <span className="material-symbols-outlined text-[12px]">
                                                                savings
                                                            </span>
                                                            {ex.to_reserve.name}
                                                        </span>
                                                    ) : (
                                                        <span className="text-[10px] font-bold text-muted-foreground uppercase">
                                                            {t(
                                                                'finance.currencyExchanges.balance',
                                                            )}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="rounded border border-border bg-background px-2 py-1 font-mono text-xs text-foreground">
                                                    1:{ex.exchange_rate}
                                                </span>
                                            </td>
                                            <td className="max-w-xs truncate px-6 py-4 text-sm text-muted-foreground">
                                                {ex.notes || '-'}
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <button
                                                    onClick={() =>
                                                        handleDelete(ex.id)
                                                    }
                                                    className="text-muted-foreground transition-colors hover:text-rose-400"
                                                >
                                                    <span className="material-symbols-outlined text-lg">
                                                        delete
                                                    </span>
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td
                                            colSpan={6}
                                            className="px-6 py-12 text-center text-sm font-bold text-muted-foreground uppercase italic"
                                        >
                                            {t(
                                                'finance.currencyExchanges.empty',
                                            )}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </>
    );
}
