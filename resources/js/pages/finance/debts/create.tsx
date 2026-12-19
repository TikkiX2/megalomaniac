import { Head, Link, useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useTranslation } from '@/lib/i18n';
import type { CreditCard, Currency } from '@/types/finance';
import finance from '@/routes/finance';

interface Props {
    creditCards: CreditCard[];
    currencies: Currency[];
}

export default function DebtCreate({ creditCards, currencies }: Props) {
    const { t } = useTranslation();
    const { data, setData, post, processing, errors } = useForm({
        original_amount: '',
        currency_id: currencies[0]?.id || '',
        credit_card_id: '',
        due_date: '',
        notes: '',
        // purchase_id: '', // Optional: usually linked from purchase
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post(finance.debts.store().url);
    };

    return (
        <>
            <Head title={t('finance.debts.createMetaTitle')} />
            <div className="mx-auto flex w-full max-w-2xl animate-in flex-col gap-8 p-6 duration-700 fade-in slide-in-from-bottom-4 lg:p-8">
                <div className="flex items-center gap-4">
                    <Link
                        href={finance.debts.index().url}
                        className="rounded-full p-2 text-muted-foreground transition-all hover:bg-foreground/5"
                    >
                        <span className="material-symbols-outlined">
                            arrow_back
                        </span>
                    </Link>
                    <div>
                        <h2 className="text-3xl font-black tracking-tight text-foreground">
                            {t('finance.debts.createTitle')}
                        </h2>
                        <p className="text-sm font-medium text-orange-400">
                            {t('finance.debts.createDescription')}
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
                                htmlFor="original_amount"
                                className="text-xs font-black tracking-widest text-muted-foreground uppercase"
                            >
                                {t('finance.debts.principalAmount')}
                            </Label>
                            <Input
                                id="original_amount"
                                type="number"
                                step="0.01"
                                value={data.original_amount}
                                onChange={(e) =>
                                    setData('original_amount', e.target.value)
                                }
                                className="h-12 border-border bg-background text-foreground focus:ring-primary"
                                placeholder="0.00"
                                required
                            />
                            {errors.original_amount && (
                                <span className="text-xs font-bold text-rose-500">
                                    {errors.original_amount}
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
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label
                                htmlFor="credit_card_id"
                                className="text-xs font-black tracking-widest text-muted-foreground uppercase"
                            >
                                {t('finance.debts.creditCardOptional')}
                            </Label>
                            <select
                                id="credit_card_id"
                                value={data.credit_card_id}
                                onChange={(e) =>
                                    setData('credit_card_id', e.target.value)
                                }
                                className="flex h-12 w-full rounded-md border border-border bg-background px-3 py-1 text-sm text-foreground shadow-sm transition-colors focus-visible:ring-1 focus-visible:ring-primary focus-visible:outline-none"
                            >
                                <option value="">
                                    {t('finance.debts.directDebtOption')}
                                </option>
                                {creditCards.map((cc) => (
                                    <option key={cc.id} value={cc.id}>
                                        {cc.name} (**** {cc.last_four_digits})
                                    </option>
                                ))}
                            </select>
                            {errors.credit_card_id && (
                                <span className="text-xs font-bold text-rose-500">
                                    {errors.credit_card_id}
                                </span>
                            )}
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label
                                htmlFor="due_date"
                                className="text-xs font-black tracking-widest text-muted-foreground uppercase"
                            >
                                {t('finance.debts.nextDueDate')}
                            </Label>
                            <Input
                                id="due_date"
                                type="date"
                                value={data.due_date}
                                onChange={(e) =>
                                    setData('due_date', e.target.value)
                                }
                                className="h-12 border-border bg-background text-foreground focus:ring-primary"
                            />
                        </div>

                        <div className="flex flex-col gap-2 md:col-span-2">
                            <Label
                                htmlFor="notes"
                                className="text-xs font-black tracking-widest text-muted-foreground uppercase"
                            >
                                {t('finance.common.notes')}
                            </Label>
                            <textarea
                                id="notes"
                                value={data.notes || ''}
                                onChange={(e) =>
                                    setData('notes', e.target.value)
                                }
                                className="flex min-h-[100px] w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground shadow-sm focus-visible:ring-1 focus-visible:ring-primary focus-visible:outline-none"
                                placeholder={t(
                                    'finance.debts.notesPlaceholder',
                                )}
                            />
                        </div>
                    </div>

                    <div className="rounded-xl border border-orange-500/10 bg-orange-500/5 p-4">
                        <p className="text-[10px] font-medium text-muted-foreground italic">
                            {data.credit_card_id
                                ? t('finance.debts.interestHintCard')
                                : t('finance.debts.interestHintNoCard')}
                        </p>
                    </div>

                    <Button
                        disabled={processing}
                        className="glow-primary-lg mt-4 bg-primary px-8 py-6 text-base font-black text-primary-foreground hover:bg-primary/90"
                    >
                        {processing
                            ? t('finance.common.processing')
                            : t('finance.debts.save')}
                    </Button>
                </form>
            </div>
        </>
    );
}
