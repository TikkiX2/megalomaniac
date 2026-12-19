import { Head, Link, useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useTranslation } from '@/lib/i18n';
import type { ExchangeRate, Currency } from '@/types/finance';
import finance from '@/routes/finance';

interface Props {
    exchangeRates: {
        data: ExchangeRate[];
        links: any[];
    };
    currencies: Currency[];
    filters: {
        from_currency_id?: string;
        to_currency_id?: string;
    };
}

export default function ExchangeRatesIndex({
    exchangeRates,
    currencies,
    filters,
}: Props) {
    const { t, locale } = useTranslation();
    const { data, setData, post, processing, errors, reset } = useForm({
        from_currency_id: '',
        to_currency_id: '',
        rate: '',
        effective_date: new Date().toISOString().split('T')[0],
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post(finance.exchangeRates.store().url, {
            onSuccess: () => reset(),
        });
    };

    return (
        <>
            <Head title={t('finance.exchangeRates.metaTitle')} />
            <div className="mx-auto flex w-full max-w-7xl animate-in flex-col gap-8 p-6 duration-700 fade-in lg:p-8">
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                    <div>
                        <h2 className="text-3xl font-black tracking-tight text-foreground lg:text-4xl">
                            {t('finance.exchangeRates.title')}
                        </h2>
                        <p className="mt-1 text-base font-medium text-muted-foreground">
                            {t('finance.exchangeRates.description')}
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
                    {/* Create Form */}
                    <div className="h-fit rounded-2xl border border-border bg-card p-6 shadow-xl">
                        <h3 className="mb-6 text-sm font-black tracking-widest text-foreground uppercase">
                            {t('finance.exchangeRates.registerRate')}
                        </h3>
                        <form
                            onSubmit={handleSubmit}
                            className="flex flex-col gap-4"
                        >
                            <div className="flex flex-col gap-1.5">
                                <Label className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('finance.exchangeRates.fromCurrency')}
                                </Label>
                                <select
                                    value={data.from_currency_id}
                                    onChange={(e) =>
                                        setData(
                                            'from_currency_id',
                                            e.target.value,
                                        )
                                    }
                                    className="rounded-lg border-border bg-background px-3 py-2 text-sm text-foreground"
                                    required
                                >
                                    <option value="">
                                        {t('finance.common.select')}
                                    </option>
                                    {currencies.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.code}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="flex flex-col gap-1.5">
                                <Label className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('finance.exchangeRates.toCurrency')}
                                </Label>
                                <select
                                    value={data.to_currency_id}
                                    onChange={(e) =>
                                        setData(
                                            'to_currency_id',
                                            e.target.value,
                                        )
                                    }
                                    className="rounded-lg border-border bg-background px-3 py-2 text-sm text-foreground"
                                    required
                                >
                                    <option value="">
                                        {t('finance.common.select')}
                                    </option>
                                    {currencies.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.code}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="flex flex-col gap-1.5">
                                <Label className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('finance.exchangeRates.rateLabel')}
                                </Label>
                                <Input
                                    type="number"
                                    step="0.000001"
                                    value={data.rate}
                                    onChange={(e) =>
                                        setData('rate', e.target.value)
                                    }
                                    className="h-10 border-border bg-background text-foreground"
                                    placeholder="1.00"
                                    required
                                />
                            </div>
                            <div className="flex flex-col gap-1.5">
                                <Label className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('finance.exchangeRates.effectiveDate')}
                                </Label>
                                <Input
                                    type="date"
                                    value={data.effective_date}
                                    onChange={(e) =>
                                        setData(
                                            'effective_date',
                                            e.target.value,
                                        )
                                    }
                                    className="h-10 border-border bg-background text-foreground"
                                    required
                                />
                            </div>
                            <Button
                                disabled={processing}
                                className="mt-2 bg-primary font-black text-primary-foreground hover:bg-primary/90"
                            >
                                {processing
                                    ? '...'
                                    : t('finance.exchangeRates.save')}
                            </Button>
                        </form>
                    </div>

                    {/* Rates Table */}
                    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xl lg:col-span-2">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="border-b border-border bg-background/50">
                                    <th className="px-6 py-4 text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                        {t('finance.common.date')}
                                    </th>
                                    <th className="px-6 py-4 text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                        {t('finance.exchangeRates.pair')}
                                    </th>
                                    <th className="px-6 py-4 text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                        {t('finance.exchangeRates.rateHeader')}
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/30">
                                {exchangeRates.data.map((r) => (
                                    <tr
                                        key={r.id}
                                        className="group transition-colors hover:bg-white/[0.02]"
                                    >
                                        <td className="px-6 py-4 text-sm font-medium text-muted-foreground">
                                            {new Date(
                                                r.effective_date,
                                            ).toLocaleDateString(locale)}
                                        </td>
                                        <td className="px-6 py-4 text-sm font-black text-foreground">
                                            {r.from_currency?.code} →{' '}
                                            {r.to_currency?.code}
                                        </td>
                                        <td className="px-6 py-4 text-sm font-black text-primary">
                                            {parseFloat(
                                                r.rate as any,
                                            ).toLocaleString(locale, {
                                                minimumFractionDigits: 2,
                                                maximumFractionDigits: 6,
                                            })}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </>
    );
}
