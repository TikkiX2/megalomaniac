import { Head, Link, useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useTranslation } from '@/lib/i18n';
import type { SavingsReserve, Currency } from '@/types/finance';
import finance from '@/routes/finance';

interface Props {
    reserve: SavingsReserve;
    currencies: Currency[];
}

export default function SavingsReserveEdit({ reserve, currencies }: Props) {
    const { t } = useTranslation();
    const { data, setData, put, processing, errors } = useForm({
        name: reserve.name || '',
        goal_amount: reserve.goal_amount || '',
        target_date: reserve.target_date || '',
        description: reserve.description || '',
        color: reserve.color || '#e8b4b4',
        icon: reserve.icon || 'savings',
        is_active: !!reserve.is_active,
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        put(finance.savingsReserves.update(reserve.id).url);
    };

    return (
        <>
            <Head
                title={t('finance.savings.editMetaTitle', {
                    name: reserve.name,
                })}
            />
            <div className="mx-auto flex w-full max-w-2xl animate-in flex-col gap-8 p-6 duration-700 fade-in slide-in-from-bottom-4 lg:p-8">
                <div className="flex items-center gap-4">
                    <Link
                        href={finance.savingsReserves.show(reserve.id).url}
                        className="rounded-full p-2 text-muted-foreground transition-all hover:bg-foreground/5"
                    >
                        <span className="material-symbols-outlined">
                            arrow_back
                        </span>
                    </Link>
                    <div>
                        <h2 className="text-3xl font-black tracking-tight text-foreground">
                            {t('finance.savings.editTitle')}
                        </h2>
                        <p className="text-sm font-medium text-muted-foreground">
                            {t('finance.savings.editDescription')}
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
                                {t('finance.savings.nameLabel')}
                            </Label>
                            <Input
                                id="name"
                                value={data.name}
                                onChange={(e) =>
                                    setData('name', e.target.value)
                                }
                                className="h-12 border-border bg-background text-foreground focus:ring-primary"
                                placeholder={t(
                                    'finance.savings.namePlaceholder',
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
                                htmlFor="goal_amount"
                                className="text-xs font-black tracking-widest text-muted-foreground uppercase"
                            >
                                {t('finance.savings.goalOptional')}
                            </Label>
                            <Input
                                id="goal_amount"
                                type="number"
                                step="0.01"
                                value={data.goal_amount}
                                onChange={(e) =>
                                    setData('goal_amount', e.target.value)
                                }
                                className="h-12 border-border bg-background text-foreground focus:ring-primary"
                                placeholder="0.00"
                            />
                            {errors.goal_amount && (
                                <span className="text-xs font-bold text-rose-500">
                                    {errors.goal_amount}
                                </span>
                            )}
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label
                                htmlFor="target_date"
                                className="text-xs font-black tracking-widest text-muted-foreground uppercase"
                            >
                                {t('finance.savings.targetDateOptional')}
                            </Label>
                            <Input
                                id="target_date"
                                type="date"
                                value={data.target_date}
                                onChange={(e) =>
                                    setData('target_date', e.target.value)
                                }
                                className="h-12 border-border bg-background text-foreground focus:ring-primary"
                            />
                            {errors.target_date && (
                                <span className="text-xs font-bold text-rose-500">
                                    {errors.target_date}
                                </span>
                            )}
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label
                                htmlFor="color"
                                className="text-xs font-black tracking-widest text-muted-foreground uppercase"
                            >
                                {t('finance.savings.colorTag')}
                            </Label>
                            <div className="flex gap-2">
                                <Input
                                    id="color"
                                    type="color"
                                    value={data.color}
                                    onChange={(e) =>
                                        setData('color', e.target.value)
                                    }
                                    className="h-12 w-16 cursor-pointer border-border bg-background p-1"
                                />
                                <Input
                                    value={data.color}
                                    onChange={(e) =>
                                        setData('color', e.target.value)
                                    }
                                    className="h-12 flex-1 border-border bg-background text-foreground uppercase"
                                    maxLength={7}
                                />
                            </div>
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label
                                htmlFor="icon"
                                className="text-xs font-black tracking-widest text-muted-foreground uppercase"
                            >
                                {t('finance.savings.iconName')}
                            </Label>
                            <div className="relative">
                                <Input
                                    id="icon"
                                    value={data.icon}
                                    onChange={(e) =>
                                        setData('icon', e.target.value)
                                    }
                                    className="h-12 border-border bg-background pl-12 text-foreground focus:ring-primary"
                                    placeholder="savings"
                                />
                                <div className="absolute top-1/2 left-3 -translate-y-1/2 text-gray-400">
                                    <span className="material-symbols-outlined">
                                        {data.icon || 'savings'}
                                    </span>
                                </div>
                            </div>
                            <p className="text-[10px] text-gray-500">
                                {t('finance.savings.iconHint')}
                            </p>
                        </div>

                        <div className="flex flex-col gap-4 border-t border-border/50 pt-4 md:col-span-2">
                            <div className="flex items-center gap-3">
                                <Checkbox
                                    id="is_active"
                                    checked={data.is_active}
                                    onCheckedChange={(checked: boolean) =>
                                        setData('is_active', checked)
                                    }
                                />
                                <div className="flex flex-col gap-0.5">
                                    <Label
                                        htmlFor="is_active"
                                        className="cursor-pointer text-sm font-bold text-foreground"
                                    >
                                        {t('finance.savings.activeStatus')}
                                    </Label>
                                    <span className="text-xs text-muted-foreground">
                                        {t(
                                            'finance.savings.activeStatusDescription',
                                        )}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-col gap-2 md:col-span-2">
                            <Label
                                htmlFor="description"
                                className="text-xs font-black tracking-widest text-muted-foreground uppercase"
                            >
                                {t('finance.common.descriptionOptional')}
                            </Label>
                            <Textarea
                                id="description"
                                value={data.description}
                                onChange={(
                                    e: React.ChangeEvent<HTMLTextAreaElement>,
                                ) => setData('description', e.target.value)}
                                className="min-h-[100px] border-border bg-background text-foreground focus:ring-primary"
                                placeholder={t(
                                    'finance.savings.descriptionPlaceholder',
                                )}
                            />
                        </div>
                    </div>

                    <div className="mt-4 flex gap-4">
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={() => window.history.back()}
                            className="h-14 flex-1 font-bold text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
                        >
                            {t('finance.common.cancel')}
                        </Button>
                        <Button
                            disabled={processing}
                            className="glow-primary-lg h-14 flex-[2] bg-primary px-8 py-6 text-base font-black text-primary-foreground hover:bg-primary/90"
                        >
                            {processing
                                ? t('finance.common.savingChanges')
                                : t('finance.common.saveChanges')}
                        </Button>
                    </div>
                </form>
            </div>
        </>
    );
}
