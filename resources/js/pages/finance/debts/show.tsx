import { Head, Link, useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import type { Debt } from '@/types/finance';
import finance from '@/routes/finance';

interface Props {
    debt: Debt;
}

const DEBT_STATUS_KEYS: Record<string, TranslationKey> = {
    paid: 'finance.debts.statusPaid',
    partial: 'finance.debts.statusPartial',
    pending: 'finance.debts.statusPending',
};

export default function DebtShow({ debt }: Props) {
    const { t, locale } = useTranslation();
    const { data, setData, post, processing, errors, reset } = useForm({
        amount: '',
        payment_date: new Date().toISOString().split('T')[0],
        notes: '',
    });

    const isPaid = debt.status === 'paid';
    const isOverdue =
        debt.due_date && new Date(debt.due_date) < new Date() && !isPaid;
    const statusKey =
        DEBT_STATUS_KEYS[debt.status] ?? 'finance.debts.statusPending';

    const handlePayment = (e: React.FormEvent) => {
        e.preventDefault();
        post(finance.debts.payments.store(debt.id).url, {
            onSuccess: () => reset('amount', 'notes'),
        });
    };

    return (
        <>
            <Head
                title={t('finance.debts.showMetaTitle', {
                    name:
                        debt.purchase?.description ||
                        t('finance.debts.detailFallback'),
                })}
            />

            <div className="mx-auto flex w-full max-w-5xl animate-in flex-col gap-8 p-6 duration-700 fade-in slide-in-from-bottom-4 lg:p-8">
                {/* Header */}
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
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
                            <h2 className="text-3xl font-black tracking-tight text-foreground lg:text-4xl">
                                {t('finance.debts.detailTitle')}
                            </h2>
                            <p className="text-sm font-medium text-muted-foreground">
                                {debt.purchase ? (
                                    <>
                                        {t('finance.debts.linkedToLabel')}{' '}
                                        <span className="font-bold text-primary">
                                            {debt.purchase.description}
                                        </span>
                                    </>
                                ) : (
                                    <span className="italic">
                                        {t('finance.debts.manualRecord')}
                                    </span>
                                )}
                            </p>
                        </div>
                    </div>

                    <div
                        className={`flex items-center gap-2 rounded-full border px-4 py-1.5 text-[10px] font-black tracking-widest uppercase ${
                            isPaid
                                ? 'border-primary/20 bg-primary/10 text-primary'
                                : isOverdue
                                  ? 'animate-pulse border-rose-400/20 bg-rose-500/10 text-rose-400'
                                  : 'border-orange-400/20 bg-orange-500/10 text-orange-400'
                        }`}
                    >
                        <span className="material-symbols-outlined text-[14px]">
                            {isPaid
                                ? 'check_circle'
                                : isOverdue
                                  ? 'warning'
                                  : 'pending'}
                        </span>
                        {t(statusKey)}{' '}
                        {isOverdue && t('finance.debts.overdueSuffix')}
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
                    {/* Main Info */}
                    <div className="space-y-8 lg:col-span-2">
                        {/* Highlights Grid */}
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <div className="flex flex-col gap-1 rounded-2xl border border-border bg-card p-5 ring-1 ring-foreground/5">
                                <span className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('finance.debts.remaining')}
                                </span>
                                <span className="text-2xl font-black text-rose-400">
                                    {debt.currency?.symbol}{' '}
                                    {parseFloat(
                                        debt.remaining_amount as any,
                                    ).toLocaleString(locale)}
                                </span>
                            </div>
                            <div className="flex flex-col gap-1 rounded-2xl border border-border bg-card p-5 ring-1 ring-foreground/5">
                                <span className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('finance.debts.totalDebt')}
                                </span>
                                <span className="text-2xl font-black text-foreground">
                                    {debt.currency?.symbol}{' '}
                                    {parseFloat(
                                        debt.total_amount as any,
                                    ).toLocaleString(locale)}
                                </span>
                            </div>
                            <div className="flex flex-col gap-1 rounded-2xl border border-border bg-card p-5 ring-1 ring-foreground/5">
                                <span className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('finance.debts.nextDueDate')}
                                </span>
                                <span
                                    className={`text-2xl font-black ${isOverdue ? 'text-rose-500' : 'text-primary'}`}
                                >
                                    {debt.due_date
                                        ? new Date(
                                              debt.due_date,
                                          ).toLocaleDateString(locale)
                                        : t('finance.debts.notAvailable')}
                                </span>
                            </div>
                        </div>

                        {/* Details Card */}
                        <div className="rounded-2xl border border-border bg-card/50 p-6 backdrop-blur-sm">
                            <h3 className="mb-6 flex items-center gap-2 text-lg font-black text-foreground">
                                <span className="material-symbols-outlined text-primary">
                                    info
                                </span>
                                {t('finance.debts.breakdown')}
                            </h3>
                            <div className="grid grid-cols-2 gap-x-12 gap-y-6">
                                <div>
                                    <Label className="mb-1 block text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                        {t('finance.debts.principal')}
                                    </Label>
                                    <span className="text-base font-bold text-foreground">
                                        {debt.currency?.symbol}{' '}
                                        {parseFloat(
                                            debt.original_amount as any,
                                        ).toLocaleString(locale)}
                                    </span>
                                </div>
                                <div>
                                    <Label className="mb-1 block text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                        {t('finance.debts.interest')}
                                    </Label>
                                    <span className="text-base font-bold text-foreground">
                                        {debt.currency?.symbol}{' '}
                                        {parseFloat(
                                            debt.interest_amount as any,
                                        ).toLocaleString(locale)}
                                    </span>
                                </div>
                                <div>
                                    <Label className="mb-1 block text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                        {t('finance.debts.tax')}
                                    </Label>
                                    <span className="text-base font-bold text-foreground">
                                        {debt.currency?.symbol}{' '}
                                        {parseFloat(
                                            debt.tax_amount as any,
                                        ).toLocaleString(locale)}
                                    </span>
                                </div>
                                <div>
                                    <Label className="mb-1 block text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                        {t('finance.debts.creditCard')}
                                    </Label>
                                    {debt.credit_card ? (
                                        <Link
                                            href={
                                                finance.creditCards.show(
                                                    debt.credit_card_id || 0,
                                                ).url
                                            }
                                            className="text-base font-bold text-primary hover:underline"
                                        >
                                            {debt.credit_card.name} (****{' '}
                                            {debt.credit_card.last_four_digits})
                                        </Link>
                                    ) : (
                                        <span className="text-sm font-bold text-gray-400 italic">
                                            {t('finance.debts.noneDirect')}
                                        </span>
                                    )}
                                </div>
                                <div className="col-span-2">
                                    <Label className="mb-1 block text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                        {t('finance.common.notes')}
                                    </Label>
                                    <p className="text-sm leading-relaxed font-medium text-foreground/80 italic">
                                        {debt.notes ||
                                            t('finance.debts.noNotes')}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Payments Timeline */}
                        <div className="space-y-4">
                            <h3 className="flex items-center gap-2 text-lg font-black text-foreground">
                                <span className="material-symbols-outlined text-primary">
                                    history
                                </span>
                                {t('finance.debts.paymentHistory')}
                            </h3>

                            <div className="space-y-3">
                                {debt.payments?.length === 0 ? (
                                    <div className="rounded-xl border border-dashed border-border p-8 text-center font-medium text-muted-foreground italic">
                                        {t('finance.debts.noPayments')}
                                    </div>
                                ) : (
                                    debt.payments?.map((p) => (
                                        <div
                                            key={p.id}
                                            className="flex items-center justify-between rounded-xl border border-border bg-card p-4 transition-all hover:bg-foreground/5"
                                        >
                                            <div className="flex items-center gap-4">
                                                <div className="flex h-10 w-10 items-center justify-center rounded-full border border-primary/20 bg-primary/10 text-primary">
                                                    <span className="material-symbols-outlined text-[20px]">
                                                        payments
                                                    </span>
                                                </div>
                                                <div>
                                                    <div className="text-sm font-black text-foreground">
                                                        {new Date(
                                                            p.payment_date,
                                                        ).toLocaleDateString(
                                                            locale,
                                                        )}
                                                    </div>
                                                    <div className="text-[10px] text-muted-foreground italic">
                                                        {p.notes ||
                                                            t(
                                                                'finance.debts.directPayment',
                                                            )}
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <div className="text-base font-black text-primary">
                                                    +{debt.currency?.symbol}
                                                    {parseFloat(
                                                        p.amount as any,
                                                    ).toLocaleString(locale)}
                                                </div>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Sidebar / Actions */}
                    <div className="space-y-6">
                        {!isPaid && (
                            <div className="rounded-2xl border border-border bg-card p-6 shadow-xl ring-2 ring-primary/5">
                                <h3 className="mb-6 flex items-center gap-2 text-lg font-bold text-foreground">
                                    <span className="material-symbols-outlined text-primary">
                                        add_circle
                                    </span>
                                    {t('finance.debts.addPayment')}
                                </h3>
                                <form
                                    onSubmit={handlePayment}
                                    className="space-y-5"
                                >
                                    <div className="space-y-2">
                                        <Label
                                            htmlFor="amount"
                                            className="text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                                        >
                                            {t('finance.debts.paymentAmount')}
                                        </Label>
                                        <div className="relative">
                                            <span className="absolute top-1/2 left-3 -translate-y-1/2 font-bold text-muted-foreground">
                                                {debt.currency?.symbol}
                                            </span>
                                            <Input
                                                id="amount"
                                                type="number"
                                                step="0.01"
                                                max={debt.remaining_amount}
                                                value={data.amount}
                                                onChange={(e) =>
                                                    setData(
                                                        'amount',
                                                        e.target.value,
                                                    )
                                                }
                                                className="h-12 border-border bg-background pl-10 font-black text-foreground focus:ring-primary"
                                                placeholder="0.00"
                                                required
                                            />
                                        </div>
                                        {errors.amount && (
                                            <p className="text-xs font-bold text-rose-500">
                                                {errors.amount}
                                            </p>
                                        )}
                                    </div>

                                    <div className="space-y-2">
                                        <Label
                                            htmlFor="payment_date"
                                            className="text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                                        >
                                            {t('finance.common.date')}
                                        </Label>
                                        <Input
                                            id="payment_date"
                                            type="date"
                                            value={data.payment_date}
                                            onChange={(e) =>
                                                setData(
                                                    'payment_date',
                                                    e.target.value,
                                                )
                                            }
                                            className="h-12 border-border bg-background text-foreground focus:ring-primary"
                                            required
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <Label
                                            htmlFor="notes"
                                            className="text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                                        >
                                            {t('finance.common.notesOptional')}
                                        </Label>
                                        <Input
                                            id="notes"
                                            value={data.notes}
                                            onChange={(e) =>
                                                setData('notes', e.target.value)
                                            }
                                            className="border-border bg-background text-foreground focus:ring-primary"
                                            placeholder={t(
                                                'finance.debts.paymentNotesPlaceholder',
                                            )}
                                        />
                                    </div>

                                    <Button
                                        disabled={processing}
                                        className="glow-primary-lg w-full bg-primary py-6 text-base font-black text-primary-foreground hover:bg-primary/90"
                                    >
                                        {processing
                                            ? t('finance.common.recording')
                                            : t('finance.debts.recordPayment')}
                                    </Button>

                                    <Button
                                        type="button"
                                        onClick={() =>
                                            setData(
                                                'amount',
                                                debt.remaining_amount.toString(),
                                            )
                                        }
                                        className="w-full border border-border bg-background py-4 text-[10px] font-black tracking-widest text-muted-foreground uppercase transition-all hover:bg-foreground/5"
                                    >
                                        {t('finance.debts.payInFull')}
                                    </Button>
                                </form>
                            </div>
                        )}

                        <div className="rounded-2xl border border-border bg-white/[0.02] p-6">
                            <h4 className="mb-4 text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                {t('finance.debts.adviceTitle')}
                            </h4>
                            <p className="text-xs leading-relaxed text-muted-foreground italic">
                                "
                                {isPaid
                                    ? t('finance.debts.advicePaid')
                                    : t('finance.debts.adviceUnpaid')}
                                "
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
