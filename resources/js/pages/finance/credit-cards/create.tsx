import { Head, Link, useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useTranslation } from '@/lib/i18n';
import finance from '@/routes/finance';

export default function CreditCardCreate() {
    const { t } = useTranslation();
    const { data, setData, post, processing, errors } = useForm({
        name: '',
        last_four_digits: '',
        interest_rate: '0',
        tax_percentage: '0',
        apply_interest: true,
        apply_tax: true,
        is_mine: true,
        owner_id: null,
        notes: '',
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post(finance.creditCards.store().url);
    };

    return (
        <>
            <Head title={t('finance.creditCards.createMetaTitle')} />
            <div className="mx-auto flex w-full max-w-2xl animate-in flex-col gap-8 p-6 duration-700 fade-in slide-in-from-bottom-4 lg:p-8">
                <div className="flex items-center gap-4">
                    <Link
                        href={finance.creditCards.index().url}
                        className="rounded-full p-2 text-muted-foreground transition-all hover:bg-foreground/5"
                    >
                        <span className="material-symbols-outlined">
                            arrow_back
                        </span>
                    </Link>
                    <div>
                        <h2 className="text-3xl font-black tracking-tight text-foreground">
                            {t('finance.creditCards.createTitle')}
                        </h2>
                        <p className="text-sm font-medium text-muted-foreground">
                            {t('finance.creditCards.createDescription')}
                        </p>
                    </div>
                </div>

                <form
                    onSubmit={handleSubmit}
                    className="flex flex-col gap-6 rounded-2xl border border-border bg-card p-8 shadow-xl"
                >
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                        <div className="flex flex-col gap-2 md:col-span-2">
                            <Label
                                htmlFor="name"
                                className="text-xs font-black tracking-widest text-muted-foreground uppercase"
                            >
                                {t('finance.creditCards.cardNameLabel')}
                            </Label>
                            <Input
                                id="name"
                                value={data.name}
                                onChange={(e) =>
                                    setData('name', e.target.value)
                                }
                                className="h-12 border-border bg-background text-foreground focus:ring-primary"
                                placeholder={t(
                                    'finance.creditCards.cardNamePlaceholder',
                                )}
                                required
                            />
                            {errors.name && (
                                <span className="text-xs font-bold text-rose-500">
                                    {errors.name}
                                </span>
                            )}
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label
                                htmlFor="last_four_digits"
                                className="text-xs font-black tracking-widest text-muted-foreground uppercase"
                            >
                                {t('finance.creditCards.lastFourLabel')}
                            </Label>
                            <Input
                                id="last_four_digits"
                                maxLength={4}
                                value={data.last_four_digits}
                                onChange={(e) =>
                                    setData('last_four_digits', e.target.value)
                                }
                                className="h-12 border-border bg-background text-foreground focus:ring-primary"
                                placeholder="1234"
                            />
                        </div>

                        <div className="flex items-center space-x-2 pt-6">
                            <Checkbox
                                id="is_mine"
                                checked={data.is_mine}
                                onCheckedChange={(checked) =>
                                    setData('is_mine', checked as boolean)
                                }
                            />
                            <Label
                                htmlFor="is_mine"
                                className="cursor-pointer text-sm font-bold tracking-tight text-foreground uppercase"
                            >
                                {t('finance.creditCards.isMine')}
                            </Label>
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label
                                htmlFor="interest_rate"
                                className="text-xs font-black tracking-widest text-muted-foreground uppercase"
                            >
                                {t('finance.creditCards.interestRatePercent')}
                            </Label>
                            <Input
                                id="interest_rate"
                                type="number"
                                step="0.01"
                                value={data.interest_rate}
                                onChange={(e) =>
                                    setData('interest_rate', e.target.value)
                                }
                                className="h-12 border-border bg-background text-foreground focus:ring-primary"
                            />
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label
                                htmlFor="tax_percentage"
                                className="text-xs font-black tracking-widest text-muted-foreground uppercase"
                            >
                                {t('finance.creditCards.taxPercent')}
                            </Label>
                            <Input
                                id="tax_percentage"
                                type="number"
                                step="0.01"
                                value={data.tax_percentage}
                                onChange={(e) =>
                                    setData('tax_percentage', e.target.value)
                                }
                                className="h-12 border-border bg-background text-foreground focus:ring-primary"
                            />
                        </div>

                        <div className="flex flex-col gap-4 rounded-xl border border-border/30 bg-background/50 p-4 md:col-span-2">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center space-x-2">
                                    <Checkbox
                                        id="apply_interest"
                                        checked={data.apply_interest}
                                        onCheckedChange={(checked) =>
                                            setData(
                                                'apply_interest',
                                                checked as boolean,
                                            )
                                        }
                                    />
                                    <Label
                                        htmlFor="apply_interest"
                                        className="cursor-pointer text-xs font-bold tracking-tight text-foreground uppercase"
                                    >
                                        {t('finance.creditCards.applyInterest')}
                                    </Label>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <Checkbox
                                        id="apply_tax"
                                        checked={data.apply_tax}
                                        onCheckedChange={(checked) =>
                                            setData(
                                                'apply_tax',
                                                checked as boolean,
                                            )
                                        }
                                    />
                                    <Label
                                        htmlFor="apply_tax"
                                        className="cursor-pointer text-xs font-bold tracking-tight text-foreground uppercase"
                                    >
                                        {t('finance.creditCards.applyTax')}
                                    </Label>
                                </div>
                            </div>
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
                                value={data.notes}
                                onChange={(e) =>
                                    setData('notes', e.target.value)
                                }
                                className="flex min-h-[80px] w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground shadow-sm focus-visible:ring-1 focus-visible:ring-primary focus-visible:outline-none"
                                placeholder={t(
                                    'finance.creditCards.notesPlaceholder',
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
                            : t('finance.creditCards.save')}
                    </Button>
                </form>
            </div>
        </>
    );
}
