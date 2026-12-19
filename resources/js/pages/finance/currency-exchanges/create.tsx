import { Head, useForm, Link } from '@inertiajs/react';
import * as React from 'react';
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
import { Textarea } from '@/components/ui/textarea';
import { useTranslation } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type {
    Currency,
    IncomeSource,
    WithdrawalCategory,
    SavingsReserve,
} from '@/types/finance';
import finance from '@/routes/finance';

interface Props {
    currencies: Currency[];
    incomeSources: IncomeSource[];
    withdrawalCategories: WithdrawalCategory[];
    savingsReserves: SavingsReserve[];
}

export default function CreateExchange({
    currencies,
    incomeSources,
    withdrawalCategories,
    savingsReserves,
}: Props) {
    const { t } = useTranslation();
    const [targetType, setTargetType] = React.useState<'balance' | 'reserve'>(
        'balance',
    );

    const { data, setData, post, processing, errors } = useForm({
        from_currency_id: '',
        to_currency_id: '',
        to_reserve_id: '',
        from_amount: '',
        to_amount: '',
        exchange_date: new Date().toISOString().split('T')[0],
        notes: '',
        withdrawal_category_id: '',
        income_source_id: '',
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post(finance.currencyExchanges.store().url);
    };

    // Calculate effective rate if both amounts are present
    const effectiveRate = React.useMemo(() => {
        const from = parseFloat(data.from_amount);
        const to = parseFloat(data.to_amount);
        if (from > 0 && to > 0) {
            return (to / from).toFixed(4);
        }
        return null;
    }, [data.from_amount, data.to_amount]);

    // Update currency when reserve changes
    React.useEffect(() => {
        if (targetType === 'reserve' && data.to_reserve_id) {
            const reserve = savingsReserves.find(
                (r) => r.id.toString() === data.to_reserve_id,
            );
            if (reserve) {
                setData('to_currency_id', reserve.currency_id.toString());
            }
        }
    }, [data.to_reserve_id, targetType]);

    return (
        <>
            <Head title={t('finance.currencyExchanges.createMetaTitle')} />
            <div className="mx-auto max-w-2xl p-6 lg:p-8">
                <div className="mb-8 flex items-center justify-between">
                    <div>
                        <h2 className="text-2xl font-black tracking-tight text-foreground uppercase">
                            {t('finance.currencyExchanges.createTitle')}
                        </h2>
                        <p className="text-sm font-medium text-muted-foreground">
                            {t('finance.currencyExchanges.createDescription')}
                        </p>
                    </div>
                    <Link
                        href={finance.dashboard().url}
                        className="text-xs font-bold tracking-widest text-muted-foreground uppercase transition-colors hover:text-foreground"
                    >
                        {t('finance.common.cancel')}
                    </Link>
                </div>

                <form
                    onSubmit={handleSubmit}
                    className="space-y-6 rounded-2xl border border-border bg-card p-8 shadow-xl"
                >
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                        {/* FROM Section */}
                        <div className="space-y-4">
                            <div className="flex items-center gap-2">
                                <span className="material-symbols-outlined text-sm text-rose-400">
                                    account_balance_wallet
                                </span>
                                <h3 className="text-[10px] font-black tracking-[0.2em] text-rose-400 uppercase">
                                    {t('finance.currencyExchanges.outflow')}
                                </h3>
                            </div>

                            <div className="space-y-2">
                                <Label
                                    htmlFor="from_currency_id"
                                    className="text-xs font-bold tracking-wider text-muted-foreground uppercase"
                                >
                                    {t(
                                        'finance.currencyExchanges.sourceCurrency',
                                    )}
                                </Label>
                                <Select
                                    value={data.from_currency_id}
                                    onValueChange={(value) =>
                                        setData('from_currency_id', value)
                                    }
                                >
                                    <SelectTrigger
                                        id="from_currency_id"
                                        className="border-border bg-background text-foreground focus:ring-primary"
                                    >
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
                                                {c.code} - {c.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {errors.from_currency_id && (
                                    <p className="text-[10px] font-bold text-rose-400 uppercase">
                                        {errors.from_currency_id}
                                    </p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <Label
                                    htmlFor="from_amount"
                                    className="text-xs font-bold tracking-wider text-muted-foreground uppercase"
                                >
                                    {t('finance.currencyExchanges.amountSent')}
                                </Label>
                                <Input
                                    id="from_amount"
                                    type="number"
                                    step="0.01"
                                    value={data.from_amount}
                                    onChange={(e) =>
                                        setData('from_amount', e.target.value)
                                    }
                                    className="h-10 border-border bg-background text-foreground focus:ring-primary"
                                    placeholder="0.00"
                                />
                                {errors.from_amount && (
                                    <p className="text-[10px] font-bold text-rose-400 uppercase">
                                        {errors.from_amount}
                                    </p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <Label
                                    htmlFor="withdrawal_category_id"
                                    className="text-xs font-bold tracking-wider text-muted-foreground uppercase"
                                >
                                    {t(
                                        'finance.currencyExchanges.categoryOptional',
                                    )}
                                </Label>
                                <Select
                                    value={data.withdrawal_category_id}
                                    onValueChange={(value) =>
                                        setData('withdrawal_category_id', value)
                                    }
                                >
                                    <SelectTrigger
                                        id="withdrawal_category_id"
                                        className="border-border bg-background text-foreground focus:ring-primary"
                                    >
                                        <SelectValue
                                            placeholder={t(
                                                'finance.common.selectCategory',
                                            )}
                                        />
                                    </SelectTrigger>
                                    <SelectContent className="border-border bg-card text-foreground">
                                        {withdrawalCategories.map((c) => (
                                            <SelectItem
                                                key={c.id}
                                                value={c.id.toString()}
                                            >
                                                {c.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        {/* TO Section */}
                        <div className="space-y-4">
                            <div className="flex items-center gap-2">
                                <span className="material-symbols-outlined text-sm text-primary">
                                    savings
                                </span>
                                <h3 className="text-[10px] font-black tracking-[0.2em] text-primary uppercase">
                                    {t('finance.currencyExchanges.inflow')}
                                </h3>
                            </div>

                            {/* Target Type Toggle */}
                            <div className="grid grid-cols-2 gap-2 rounded-lg border border-border/50 bg-background p-1">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setTargetType('balance');
                                        setData('to_reserve_id', '');
                                    }}
                                    className={cn(
                                        'rounded-md px-3 py-1.5 text-[10px] font-black tracking-widest uppercase transition-all',
                                        targetType === 'balance'
                                            ? 'bg-primary text-primary-foreground shadow-lg'
                                            : 'text-muted-foreground hover:bg-foreground/5',
                                    )}
                                >
                                    {t('finance.currencyExchanges.balance')}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setTargetType('reserve')}
                                    className={cn(
                                        'rounded-md px-3 py-1.5 text-[10px] font-black tracking-widest uppercase transition-all',
                                        targetType === 'reserve'
                                            ? 'bg-primary text-primary-foreground shadow-lg'
                                            : 'text-muted-foreground hover:bg-foreground/5',
                                    )}
                                >
                                    {t('finance.currencyExchanges.reserve')}
                                </button>
                            </div>

                            {targetType === 'reserve' ? (
                                <div className="space-y-2">
                                    <Label
                                        htmlFor="to_reserve_id"
                                        className="text-xs font-bold tracking-wider text-muted-foreground uppercase"
                                    >
                                        {t(
                                            'finance.currencyExchanges.targetReserve',
                                        )}
                                    </Label>
                                    <Select
                                        value={data.to_reserve_id}
                                        onValueChange={(value) =>
                                            setData('to_reserve_id', value)
                                        }
                                    >
                                        <SelectTrigger
                                            id="to_reserve_id"
                                            className="border-border bg-background text-foreground focus:ring-primary"
                                        >
                                            <SelectValue
                                                placeholder={t(
                                                    'finance.common.selectReserve',
                                                )}
                                            />
                                        </SelectTrigger>
                                        <SelectContent className="border-border bg-card text-foreground">
                                            {savingsReserves.map((r) => (
                                                <SelectItem
                                                    key={r.id}
                                                    value={r.id.toString()}
                                                >
                                                    {r.name} ({r.currency?.code}
                                                    )
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    {errors.to_reserve_id && (
                                        <p className="text-[10px] font-bold text-rose-400 uppercase">
                                            {errors.to_reserve_id}
                                        </p>
                                    )}
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    <Label
                                        htmlFor="to_currency_id"
                                        className="text-xs font-bold tracking-wider text-muted-foreground uppercase"
                                    >
                                        {t(
                                            'finance.currencyExchanges.targetCurrency',
                                        )}
                                    </Label>
                                    <Select
                                        value={data.to_currency_id}
                                        onValueChange={(value) =>
                                            setData('to_currency_id', value)
                                        }
                                    >
                                        <SelectTrigger
                                            id="to_currency_id"
                                            className="border-border bg-background text-foreground focus:ring-primary"
                                        >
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
                                                    {c.code} - {c.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    {errors.to_currency_id && (
                                        <p className="text-[10px] font-bold text-rose-400 uppercase">
                                            {errors.to_currency_id}
                                        </p>
                                    )}
                                </div>
                            )}

                            <div className="space-y-2">
                                <Label
                                    htmlFor="to_amount"
                                    className="text-xs font-bold tracking-wider text-muted-foreground uppercase"
                                >
                                    {t(
                                        'finance.currencyExchanges.amountReceived',
                                    )}
                                </Label>
                                <Input
                                    id="to_amount"
                                    type="number"
                                    step="0.01"
                                    value={data.to_amount}
                                    onChange={(e) =>
                                        setData('to_amount', e.target.value)
                                    }
                                    className="h-10 border-border bg-background text-foreground focus:ring-primary"
                                    placeholder="0.00"
                                />
                                {errors.to_amount && (
                                    <p className="text-[10px] font-bold text-rose-400 uppercase">
                                        {errors.to_amount}
                                    </p>
                                )}
                            </div>

                            {targetType === 'balance' && (
                                <div className="space-y-2">
                                    <Label
                                        htmlFor="income_source_id"
                                        className="text-xs font-bold tracking-wider text-muted-foreground uppercase"
                                    >
                                        {t(
                                            'finance.currencyExchanges.sourceOptional',
                                        )}
                                    </Label>
                                    <Select
                                        value={data.income_source_id}
                                        onValueChange={(value) =>
                                            setData('income_source_id', value)
                                        }
                                    >
                                        <SelectTrigger
                                            id="income_source_id"
                                            className="border-border bg-background text-foreground focus:ring-primary"
                                        >
                                            <SelectValue
                                                placeholder={t(
                                                    'finance.common.selectSource',
                                                )}
                                            />
                                        </SelectTrigger>
                                        <SelectContent className="border-border bg-card text-foreground">
                                            {incomeSources.map((s) => (
                                                <SelectItem
                                                    key={s.id}
                                                    value={s.id.toString()}
                                                >
                                                    {s.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="space-y-4 border-t border-border/50 pt-6">
                        <div className="flex items-center justify-between">
                            <div className="space-y-1">
                                <Label
                                    htmlFor="exchange_date"
                                    className="text-xs font-bold tracking-wider text-muted-foreground uppercase"
                                >
                                    {t(
                                        'finance.currencyExchanges.exchangeDate',
                                    )}
                                </Label>
                                <Input
                                    id="exchange_date"
                                    type="date"
                                    value={data.exchange_date}
                                    onChange={(e) =>
                                        setData('exchange_date', e.target.value)
                                    }
                                    className="border-border bg-background text-foreground focus:ring-primary"
                                />
                                {errors.exchange_date && (
                                    <p className="text-[10px] font-bold text-rose-400 uppercase">
                                        {errors.exchange_date}
                                    </p>
                                )}
                            </div>

                            {effectiveRate && (
                                <div className="text-right">
                                    <span className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                        {t(
                                            'finance.currencyExchanges.effectiveRate',
                                        )}
                                    </span>
                                    <div className="text-lg font-black text-primary">
                                        1 : {effectiveRate}
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="space-y-2">
                            <Label
                                htmlFor="notes"
                                className="text-xs font-bold tracking-wider text-muted-foreground uppercase"
                            >
                                {t('finance.common.notes')}
                            </Label>
                            <Textarea
                                id="notes"
                                value={data.notes}
                                onChange={(
                                    e: React.ChangeEvent<HTMLTextAreaElement>,
                                ) => setData('notes', e.target.value)}
                                className="min-h-[80px] border-border bg-background text-foreground focus:ring-primary"
                                placeholder={t(
                                    'finance.currencyExchanges.notesPlaceholder',
                                )}
                            />
                        </div>
                    </div>

                    <Button
                        type="submit"
                        disabled={processing}
                        className="glow-primary-lg w-full bg-primary py-6 font-black tracking-[0.2em] text-primary-foreground uppercase hover:bg-primary/90"
                    >
                        {processing
                            ? t('finance.common.recording')
                            : t('finance.currencyExchanges.submit')}
                    </Button>
                </form>
            </div>
        </>
    );
}
