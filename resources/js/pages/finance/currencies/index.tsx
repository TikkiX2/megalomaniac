import { Head, Link, useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useTranslation } from '@/lib/i18n';
import type { Currency } from '@/types/finance';
import finance from '@/routes/finance';

interface Props {
    currencies: Currency[];
}

export default function CurrenciesIndex({ currencies }: Props) {
    const { t } = useTranslation();
    const { data, setData, post, processing, errors, reset } = useForm({
        code: '',
        name: '',
        symbol: '',
        is_active: true,
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post(finance.currencies.store().url, {
            onSuccess: () => reset(),
        });
    };

    return (
        <>
            <Head title={t('finance.currencies.metaTitle')} />
            <div className="mx-auto flex w-full max-w-7xl animate-in flex-col gap-8 p-6 duration-700 fade-in lg:p-8">
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                    <div>
                        <h2 className="text-3xl font-black tracking-tight text-foreground lg:text-4xl">
                            {t('finance.currencies.title')}
                        </h2>
                        <p className="mt-1 text-base font-medium text-muted-foreground">
                            {t('finance.currencies.description')}
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
                    {/* Create Form */}
                    <div className="h-fit rounded-2xl border border-border bg-card p-6 shadow-xl">
                        <h3 className="mb-6 text-sm font-black tracking-widest text-foreground uppercase">
                            {t('finance.currencies.add')}
                        </h3>
                        <form
                            onSubmit={handleSubmit}
                            className="flex flex-col gap-4"
                        >
                            <div className="flex flex-col gap-1.5">
                                <Label
                                    htmlFor="code"
                                    className="text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                                >
                                    {t('finance.currencies.codeLabel')}
                                </Label>
                                <Input
                                    id="code"
                                    maxLength={3}
                                    value={data.code}
                                    onChange={(e) =>
                                        setData(
                                            'code',
                                            e.target.value.toUpperCase(),
                                        )
                                    }
                                    className="h-10 border-border bg-background text-foreground"
                                    placeholder="USD"
                                    required
                                />
                                {errors.code && (
                                    <span className="text-[10px] font-bold text-rose-500">
                                        {errors.code}
                                    </span>
                                )}
                            </div>
                            <div className="flex flex-col gap-1.5">
                                <Label
                                    htmlFor="name"
                                    className="text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                                >
                                    {t('finance.common.name')}
                                </Label>
                                <Input
                                    id="name"
                                    value={data.name}
                                    onChange={(e) =>
                                        setData('name', e.target.value)
                                    }
                                    className="h-10 border-border bg-background text-foreground"
                                    placeholder={t(
                                        'finance.currencies.namePlaceholder',
                                    )}
                                    required
                                />
                            </div>
                            <div className="flex flex-col gap-1.5">
                                <Label
                                    htmlFor="symbol"
                                    className="text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                                >
                                    {t('finance.common.symbol')}
                                </Label>
                                <Input
                                    id="symbol"
                                    value={data.symbol}
                                    onChange={(e) =>
                                        setData('symbol', e.target.value)
                                    }
                                    className="h-10 border-border bg-background text-foreground"
                                    placeholder="$"
                                    required
                                />
                            </div>
                            <Button
                                disabled={processing}
                                className="mt-2 bg-primary font-black text-primary-foreground hover:bg-primary/90"
                            >
                                {processing
                                    ? '...'
                                    : t('finance.currencies.create')}
                            </Button>
                        </form>
                    </div>

                    {/* Currencies Table */}
                    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xl lg:col-span-2">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="border-b border-border bg-background/50">
                                    <th className="px-6 py-4 text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                        {t('finance.common.code')}
                                    </th>
                                    <th className="px-6 py-4 text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                        {t('finance.common.name')}
                                    </th>
                                    <th className="px-6 py-4 text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                        {t('finance.common.symbol')}
                                    </th>
                                    <th className="px-6 py-4 text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                        {t('finance.common.status')}
                                    </th>
                                    <th className="px-6 py-4 text-[10px] font-black tracking-widest text-muted-foreground uppercase"></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/30">
                                {currencies.map((c) => (
                                    <tr
                                        key={c.id}
                                        className="group transition-colors hover:bg-white/[0.02]"
                                    >
                                        <td className="px-6 py-4 font-black text-foreground">
                                            {c.code}
                                        </td>
                                        <td className="px-6 py-4 text-sm font-bold text-muted-foreground">
                                            {c.name}
                                        </td>
                                        <td className="px-6 py-4 text-sm font-black text-primary">
                                            {c.symbol}
                                        </td>
                                        <td className="px-6 py-4">
                                            <span
                                                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[8px] font-black tracking-widest uppercase ${
                                                    c.is_active
                                                        ? 'border-primary/20 bg-primary/10 text-primary'
                                                        : 'border-rose-500/20 bg-rose-500/10 text-rose-500'
                                                }`}
                                            >
                                                {c.is_active
                                                    ? t('finance.common.active')
                                                    : t(
                                                          'finance.common.inactive',
                                                      )}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-right whitespace-nowrap">
                                            {c.is_active ? (
                                                <Link
                                                    href={
                                                        finance.currencies.destroy(
                                                            c.id,
                                                        ).url
                                                    }
                                                    method="delete"
                                                    as="button"
                                                    className="text-rose-500 transition-colors hover:text-rose-400"
                                                >
                                                    <span className="material-symbols-outlined text-[18px]">
                                                        block
                                                    </span>
                                                </Link>
                                            ) : (
                                                <Link
                                                    href={
                                                        finance.currencies.restore(
                                                            c.id,
                                                        ).url
                                                    }
                                                    method="patch"
                                                    as="button"
                                                    className="text-primary transition-colors hover:text-primary"
                                                >
                                                    <span className="material-symbols-outlined text-[18px]">
                                                        settings_backup_restore
                                                    </span>
                                                </Link>
                                            )}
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
