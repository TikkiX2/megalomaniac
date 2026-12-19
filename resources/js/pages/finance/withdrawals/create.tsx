import { Head, Link, useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useTranslation } from '@/lib/i18n';
import type { WithdrawalCategory, Currency } from '@/types/finance';
import finance from '@/routes/finance';

interface Props {
    categories: WithdrawalCategory[];
    currencies: Currency[];
}

export default function WithdrawalCreate({ categories, currencies }: Props) {
    const { t } = useTranslation();
    const { data, setData, post, processing, errors } = useForm({
        amount: '',
        currency_id: currencies[0]?.id || '',
        category_id: '',
        withdrawal_date: new Date().toISOString().split('T')[0],
        description: '',
        notes: '',
        is_recurring: false,
        recurrence_frequency: 'monthly',
        recurrence_day: new Date().getDate().toString(),
        recurrence_end_date: '',
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post(finance.withdrawals.store().url);
    };

    return (
        <>
            <Head title={t('finance.withdrawals.createMetaTitle')} />
            <div className="mx-auto flex w-full max-w-2xl animate-in flex-col gap-8 p-6 duration-700 fade-in slide-in-from-bottom-4 lg:p-8">
                <div className="flex items-center gap-4">
                    <Link
                        href={finance.withdrawals.index().url}
                        className="rounded-full p-2 text-muted-foreground transition-all hover:bg-foreground/5"
                    >
                        <span className="material-symbols-outlined">
                            arrow_back
                        </span>
                    </Link>
                    <div>
                        <h2 className="text-3xl font-black tracking-tight text-foreground">
                            {t('finance.withdrawals.createTitle')}
                        </h2>
                        <p className="text-sm font-medium text-muted-foreground">
                            {t('finance.withdrawals.createDescription')}
                        </p>
                    </div>
                </div>

                <form
                    onSubmit={handleSubmit}
                    className="flex flex-col gap-6 rounded-2xl border border-border bg-card p-8 shadow-xl"
                >
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                        <div className="flex flex-col gap-2">
                            <Label
                                htmlFor="amount"
                                className="text-xs font-black tracking-widest text-muted-foreground uppercase"
                            >
                                {t('finance.common.amount')}
                            </Label>
                            <Input
                                id="amount"
                                type="number"
                                step="0.01"
                                value={data.amount}
                                onChange={(e) =>
                                    setData('amount', e.target.value)
                                }
                                className="h-12 border-border bg-background text-foreground focus:ring-primary"
                                placeholder="0.00"
                                required
                            />
                            {errors.amount && (
                                <span className="text-xs font-bold text-rose-500">
                                    {errors.amount}
                                </span>
                            )}
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label
                                htmlFor="currency_id"
                                className="text-xs font-black tracking-widest text-muted-foreground uppercase"
                            >
                                {t('finance.common.currency')}
                            </Label>
                            <select
                                id="currency_id"
                                value={data.currency_id}
                                onChange={(e) =>
                                    setData('currency_id', e.target.value)
                                }
                                className="flex h-12 w-full rounded-md border border-border bg-background px-3 py-1 text-sm text-foreground shadow-sm transition-colors focus-visible:ring-1 focus-visible:ring-primary focus-visible:outline-none"
                                required
                            >
                                <option value="">
                                    {t('finance.common.selectCurrency')}
                                </option>
                                {currencies.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.code} ({c.symbol})
                                    </option>
                                ))}
                            </select>
                            {errors.currency_id && (
                                <span className="text-xs font-bold text-rose-500">
                                    {errors.currency_id}
                                </span>
                            )}
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label
                                htmlFor="category_id"
                                className="text-xs font-black tracking-widest text-muted-foreground uppercase"
                            >
                                {t('finance.common.category')}
                            </Label>
                            <div className="flex gap-2">
                                <select
                                    id="category_id"
                                    value={data.category_id}
                                    onChange={(e) =>
                                        setData('category_id', e.target.value)
                                    }
                                    className="flex h-12 w-full rounded-md border border-border bg-background px-3 py-1 text-sm text-foreground shadow-sm transition-colors focus-visible:ring-1 focus-visible:ring-primary focus-visible:outline-none"
                                >
                                    <option value="">
                                        {t('finance.common.selectCategory')}
                                    </option>
                                    {categories.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.name}
                                        </option>
                                    ))}
                                </select>
                                <Link
                                    href={
                                        finance.withdrawalCategories.index().url
                                    }
                                    className="flex h-12 w-12 items-center justify-center rounded-md border border-border bg-background text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground"
                                    title={t(
                                        'finance.withdrawals.manageCategories',
                                    )}
                                >
                                    <span className="material-symbols-outlined">
                                        settings
                                    </span>
                                </Link>
                            </div>
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label
                                htmlFor="withdrawal_date"
                                className="text-xs font-black tracking-widest text-muted-foreground uppercase"
                            >
                                {t('finance.common.date')}
                            </Label>
                            <Input
                                id="withdrawal_date"
                                type="date"
                                value={data.withdrawal_date}
                                onChange={(e) =>
                                    setData('withdrawal_date', e.target.value)
                                }
                                className="h-12 border-border bg-background text-foreground focus:ring-primary"
                                required
                            />
                        </div>

                        <div className="flex flex-col gap-2 md:col-span-2">
                            <Label
                                htmlFor="description"
                                className="text-xs font-black tracking-widest text-muted-foreground uppercase"
                            >
                                {t('finance.common.description')}
                            </Label>
                            <Input
                                id="description"
                                value={data.description}
                                onChange={(e) =>
                                    setData('description', e.target.value)
                                }
                                className="h-12 border-border bg-background text-foreground focus:ring-primary"
                                placeholder={t(
                                    'finance.withdrawals.descriptionPlaceholder',
                                )}
                                required
                            />
                            {errors.description && (
                                <span className="text-xs font-bold text-rose-500">
                                    {errors.description}
                                </span>
                            )}
                        </div>

                        <div className="flex flex-col gap-4 rounded-xl border border-border/30 bg-background/50 p-4 md:col-span-2">
                            <div className="flex items-center space-x-2">
                                <Checkbox
                                    id="is_recurring"
                                    checked={data.is_recurring}
                                    onCheckedChange={(checked) =>
                                        setData(
                                            'is_recurring',
                                            checked as boolean,
                                        )
                                    }
                                />
                                <Label
                                    htmlFor="is_recurring"
                                    className="cursor-pointer text-sm font-bold tracking-tight text-foreground uppercase"
                                >
                                    {t('finance.withdrawals.recurringService')}
                                </Label>
                            </div>

                            {data.is_recurring && (
                                <div className="grid animate-in grid-cols-1 gap-4 pt-2 duration-300 fade-in md:grid-cols-3">
                                    <div className="flex flex-col gap-2">
                                        <Label
                                            htmlFor="recurrence_frequency"
                                            className="text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                                        >
                                            {t(
                                                'finance.withdrawals.frequencyLabel',
                                            )}
                                        </Label>
                                        <select
                                            id="recurrence_frequency"
                                            value={data.recurrence_frequency}
                                            onChange={(e) =>
                                                setData(
                                                    'recurrence_frequency',
                                                    e.target.value,
                                                )
                                            }
                                            className="h-10 rounded-md border-border bg-background px-3 text-sm text-foreground"
                                        >
                                            <option value="monthly">
                                                {t(
                                                    'finance.withdrawals.frequencyMonthly',
                                                )}
                                            </option>
                                            <option value="weekly">
                                                {t(
                                                    'finance.withdrawals.frequencyWeekly',
                                                )}
                                            </option>
                                            <option value="yearly">
                                                {t(
                                                    'finance.withdrawals.frequencyYearly',
                                                )}
                                            </option>
                                        </select>
                                    </div>
                                    <div className="flex flex-col gap-2">
                                        <Label
                                            htmlFor="recurrence_day"
                                            className="text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                                        >
                                            {t('finance.withdrawals.day')}
                                        </Label>
                                        <Input
                                            id="recurrence_day"
                                            type="number"
                                            min="1"
                                            max="31"
                                            value={data.recurrence_day}
                                            onChange={(e) =>
                                                setData(
                                                    'recurrence_day',
                                                    e.target.value,
                                                )
                                            }
                                            className="h-10 border-border bg-background text-foreground"
                                        />
                                    </div>
                                    <div className="flex flex-col gap-2">
                                        <Label
                                            htmlFor="recurrence_end_date"
                                            className="text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                                        >
                                            {t(
                                                'finance.withdrawals.endDateOptional',
                                            )}
                                        </Label>
                                        <Input
                                            id="recurrence_end_date"
                                            type="date"
                                            value={data.recurrence_end_date}
                                            onChange={(e) =>
                                                setData(
                                                    'recurrence_end_date',
                                                    e.target.value,
                                                )
                                            }
                                            className="h-10 border-border bg-background text-foreground"
                                        />
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="flex flex-col gap-2 md:col-span-2">
                            <Label
                                htmlFor="notes"
                                className="text-xs font-black tracking-widest text-muted-foreground uppercase"
                            >
                                {t('finance.common.notesOptional')}
                            </Label>
                            <Textarea
                                id="notes"
                                value={data.notes}
                                onChange={(
                                    e: React.ChangeEvent<HTMLTextAreaElement>,
                                ) => setData('notes', e.target.value)}
                                className="min-h-[100px] border-border bg-background text-foreground focus:ring-primary"
                                placeholder={t(
                                    'finance.withdrawals.notesPlaceholder',
                                )}
                            />
                        </div>
                    </div>

                    <Button
                        disabled={processing}
                        className="glow-primary-lg mt-4 bg-primary px-8 py-6 text-base font-black text-primary-foreground hover:bg-primary/90"
                    >
                        {processing
                            ? t('finance.common.processing')
                            : t('finance.withdrawals.save')}
                    </Button>
                </form>
            </div>
        </>
    );
}
