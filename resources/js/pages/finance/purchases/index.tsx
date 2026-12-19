import { Head, Link, usePage } from '@inertiajs/react';
import { useTranslation } from '@/lib/i18n';
import type { Purchase, PurchaseCategory, Currency } from '@/types/finance';
import finance from '@/routes/finance';

interface Props {
    purchases: {
        data: Purchase[];
        links: any[];
    };
    categories: PurchaseCategory[];
    currencies: Currency[];
    filters: {
        category_id?: string;
        currency_id?: string;
        date_from?: string;
        date_to?: string;
    };
}

export default function PurchasesIndex({
    purchases,
    categories,
    currencies,
    filters,
}: Props) {
    const { t, locale } = useTranslation();

    return (
        <>
            <Head title={t('finance.purchases.metaTitle')} />
            <div className="mx-auto flex w-full max-w-7xl animate-in flex-col gap-8 p-6 duration-700 fade-in lg:p-8">
                {/* Header Section */}
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                    <div>
                        <h2 className="text-3xl font-black tracking-tight text-foreground lg:text-4xl">
                            {t('finance.purchases.title')}
                        </h2>
                        <p className="mt-1 text-base font-medium text-muted-foreground">
                            {t('finance.purchases.description')}
                        </p>
                    </div>
                    <div className="flex gap-3">
                        <Link
                            href={finance.purchases.create().url}
                            className="glow-primary-lg flex items-center gap-2 rounded-lg bg-primary px-5 py-2 text-sm font-black text-primary-foreground transition hover:bg-primary/90 active:scale-95"
                        >
                            <span
                                className="material-symbols-outlined font-bold"
                                style={{ fontSize: '20px' }}
                            >
                                add_shopping_cart
                            </span>
                            {t('finance.purchases.record')}
                        </Link>
                    </div>
                </div>

                {/* Filters Section (Basic) */}
                <div className="rounded-2xl border border-border bg-card p-6">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                        <select className="rounded-lg border-border bg-background px-3 py-2 text-sm text-foreground">
                            <option value="">
                                {t('finance.common.allCategories')}
                            </option>
                            {categories.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name}
                                </option>
                            ))}
                        </select>
                        <select className="rounded-lg border-border bg-background px-3 py-2 text-sm text-foreground">
                            <option value="">
                                {t('finance.common.allCurrencies')}
                            </option>
                            {currencies.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.code}
                                </option>
                            ))}
                        </select>
                        <input
                            type="date"
                            className="rounded-lg border-border bg-background px-3 py-2 text-sm text-foreground"
                            placeholder={t('finance.purchases.from')}
                        />
                        <input
                            type="date"
                            className="rounded-lg border-border bg-background px-3 py-2 text-sm text-foreground"
                            placeholder={t('finance.purchases.to')}
                        />
                    </div>
                </div>

                {/* Purchases Table */}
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
                                <th className="px-6 py-4 text-right text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('finance.common.amount')}
                                </th>
                                <th className="px-6 py-4 text-[10px] font-black tracking-widest text-muted-foreground uppercase"></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border/30">
                            {purchases.data.length > 0 ? (
                                purchases.data.map((p) => (
                                    <tr
                                        key={p.id}
                                        className="group transition-colors hover:bg-white/[0.02]"
                                    >
                                        <td className="px-6 py-4">
                                            <span className="text-sm font-medium text-muted-foreground">
                                                {new Date(
                                                    p.purchase_date,
                                                ).toLocaleDateString(locale)}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex flex-col">
                                                <span className="text-sm font-bold text-foreground">
                                                    {p.description}
                                                </span>
                                                {p.debt && (
                                                    <span className="text-[10px] font-black tracking-tighter text-orange-400 uppercase">
                                                        {t(
                                                            'finance.purchases.linkedToDebt',
                                                        )}
                                                    </span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            {p.category && (
                                                <div className="flex items-center gap-2">
                                                    <span
                                                        className="h-2 w-2 rounded-full"
                                                        style={{
                                                            backgroundColor:
                                                                p.category
                                                                    .color ||
                                                                '#primary',
                                                        }}
                                                    ></span>
                                                    <span className="text-sm font-medium text-foreground">
                                                        {p.category.name}
                                                    </span>
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <span className="text-sm font-black text-foreground">
                                                {p.currency?.symbol}
                                                {p.amount.toLocaleString(
                                                    locale,
                                                )}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <Link
                                                href={
                                                    finance.purchases.show(p.id)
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
                                        colSpan={5}
                                        className="px-6 py-12 text-center"
                                    >
                                        <p className="text-sm font-bold text-muted-foreground uppercase italic">
                                            {t('finance.purchases.empty')}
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
