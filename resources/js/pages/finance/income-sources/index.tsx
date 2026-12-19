import { Head, Link, useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useTranslation } from '@/lib/i18n';
import type { IncomeSource, Currency } from '@/types/finance';
import finance from '@/routes/finance';

interface Props {
    sources: IncomeSource[];
    currencies: Currency[];
}

export default function IncomeSourcesIndex({ sources, currencies }: Props) {
    const { t } = useTranslation();
    const { data, setData, post, processing, errors, reset } = useForm({
        name: '',
        description: '',
        default_currency_id: currencies[0]?.id.toString() || '',
        is_active: true,
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post(finance.incomeSources.store().url, {
            onSuccess: () => reset(),
        });
    };

    return (
        <>
            <Head title={t('finance.incomeSources.metaTitle')} />

            <div className="mx-auto flex w-full max-w-7xl animate-in flex-col gap-8 p-6 duration-700 fade-in slide-in-from-bottom-4 lg:p-8">
                <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                        <h1 className="text-3xl font-black tracking-tight text-foreground">
                            {t('finance.incomeSources.title')}
                        </h1>
                        <p className="mt-1 font-medium text-muted-foreground">
                            {t('finance.incomeSources.description')}
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
                    {/* Create Form */}
                    <div className="h-fit rounded-2xl border border-border bg-card p-6 shadow-xl">
                        <h2 className="mb-6 flex items-center gap-2 text-xl font-bold text-foreground">
                            <span className="material-symbols-outlined text-primary">
                                add_circle
                            </span>
                            {t('finance.incomeSources.newSource')}
                        </h2>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div className="space-y-2">
                                <Label
                                    htmlFor="name"
                                    className="text-xs font-black tracking-widest text-muted-foreground uppercase"
                                >
                                    {t('finance.common.name')}
                                </Label>
                                <Input
                                    id="name"
                                    value={data.name}
                                    onChange={(e) =>
                                        setData('name', e.target.value)
                                    }
                                    className="border-border bg-background text-foreground focus:ring-primary"
                                    placeholder={t(
                                        'finance.incomeSources.namePlaceholder',
                                    )}
                                    required
                                />
                                {errors.name && (
                                    <p className="text-xs text-rose-400">
                                        {errors.name}
                                    </p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <Label
                                    htmlFor="description"
                                    className="text-xs font-black tracking-widest text-muted-foreground uppercase"
                                >
                                    {t('finance.common.description')}
                                </Label>
                                <Input
                                    id="description"
                                    value={data.description || ''}
                                    onChange={(e) =>
                                        setData('description', e.target.value)
                                    }
                                    className="border-border bg-background text-foreground focus:ring-primary"
                                    placeholder={t(
                                        'finance.incomeSources.descriptionPlaceholder',
                                    )}
                                />
                                {errors.description && (
                                    <p className="text-xs text-rose-400">
                                        {errors.description}
                                    </p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <Label className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                                    {t('finance.incomeSources.defaultCurrency')}
                                </Label>
                                <Select
                                    value={data.default_currency_id}
                                    onValueChange={(v) =>
                                        setData('default_currency_id', v)
                                    }
                                >
                                    <SelectTrigger className="border-border bg-background text-foreground">
                                        <SelectValue
                                            placeholder={t(
                                                'finance.common.selectCurrency',
                                            )}
                                        />
                                    </SelectTrigger>
                                    <SelectContent className="border-border bg-card text-foreground">
                                        {currencies.map((c) => (
                                            <SelectItem
                                                key={c.id}
                                                value={c.id.toString()}
                                            >
                                                {c.code} ({c.symbol})
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            <Button
                                type="submit"
                                disabled={processing}
                                className="glow-primary w-full bg-primary font-black text-primary-foreground hover:bg-primary/90"
                            >
                                {processing
                                    ? t('finance.common.creating')
                                    : t('finance.incomeSources.create')}
                            </Button>
                        </form>
                    </div>

                    {/* Sources List */}
                    <div className="overflow-hidden rounded-2xl border border-border bg-card/50 backdrop-blur-sm lg:col-span-2">
                        <table className="w-full border-collapse text-left">
                            <thead>
                                <tr className="border-b border-border bg-card">
                                    <th className="px-6 py-4 text-xs font-black tracking-widest text-muted-foreground uppercase">
                                        {t('finance.common.source')}
                                    </th>
                                    <th className="px-6 py-4 text-xs font-black tracking-widest text-muted-foreground uppercase">
                                        {t('finance.common.currency')}
                                    </th>
                                    <th className="px-6 py-4 text-xs font-black tracking-widest text-muted-foreground uppercase">
                                        {t('finance.common.status')}
                                    </th>
                                    <th className="px-6 py-4 text-right text-xs font-black tracking-widest text-muted-foreground uppercase">
                                        {t('finance.common.actions')}
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {sources.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={4}
                                            className="px-6 py-12 text-center text-muted-foreground"
                                        >
                                            {t('finance.incomeSources.empty')}
                                        </td>
                                    </tr>
                                ) : (
                                    sources.map((s) => (
                                        <tr
                                            key={s.id}
                                            className="transition-colors hover:bg-foreground/5"
                                        >
                                            <td className="px-6 py-4">
                                                <div className="font-bold text-foreground">
                                                    {s.name}
                                                </div>
                                                <div className="text-xs text-muted-foreground">
                                                    {s.description ||
                                                        t(
                                                            'finance.common.noDescription',
                                                        )}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-background px-2.5 py-1 text-xs font-bold text-primary">
                                                    {s.default_currency?.code}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span
                                                    className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-black tracking-widest uppercase ${s.is_active ? 'border-primary/20 bg-primary/10 text-primary' : 'border-rose-400/20 bg-rose-500/10 text-rose-400'}`}
                                                >
                                                    {s.is_active
                                                        ? t(
                                                              'finance.common.active',
                                                          )
                                                        : t(
                                                              'finance.common.inactive',
                                                          )}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <div className="flex justify-end gap-2">
                                                    <Link
                                                        href={
                                                            finance.incomeSources.destroy(
                                                                s.id,
                                                            ).url
                                                        }
                                                        method="delete"
                                                        as="button"
                                                        className="rounded-lg p-2 text-rose-500 transition-all hover:bg-rose-500/10"
                                                    >
                                                        <span className="material-symbols-outlined text-[20px]">
                                                            delete
                                                        </span>
                                                    </Link>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </>
    );
}
