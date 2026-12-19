import { Head, Link, useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useTranslation } from '@/lib/i18n';
import type { WithdrawalCategory } from '@/types/finance';
import finance from '@/routes/finance';

interface Props {
    categories: (WithdrawalCategory & { withdrawals_count: number })[];
}

export default function WithdrawalCategoriesIndex({ categories }: Props) {
    const { t } = useTranslation();
    const { data, setData, post, processing, errors, reset } = useForm({
        name: '',
        color: '#e8b4b4',
        icon: '',
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post(finance.withdrawalCategories.store().url, {
            onSuccess: () => reset(),
        });
    };

    return (
        <>
            <Head title={t('finance.withdrawalCategories.metaTitle')} />
            <div className="mx-auto flex w-full max-w-7xl animate-in flex-col gap-8 p-6 duration-700 fade-in lg:p-8">
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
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
                            <h2 className="text-3xl font-black tracking-tight text-foreground lg:text-4xl">
                                {t('finance.withdrawalCategories.title')}
                            </h2>
                            <p className="mt-1 text-base font-medium text-muted-foreground">
                                {t('finance.withdrawalCategories.description')}
                            </p>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
                    {/* Create Form */}
                    <div className="h-fit rounded-2xl border border-border bg-card p-6 shadow-xl">
                        <h3 className="mb-6 text-sm font-black tracking-widest text-foreground uppercase">
                            {t('finance.withdrawalCategories.addCategory')}
                        </h3>
                        <form
                            onSubmit={handleSubmit}
                            className="flex flex-col gap-4"
                        >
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
                                        'finance.withdrawalCategories.namePlaceholder',
                                    )}
                                    required
                                />
                                {errors.name && (
                                    <span className="text-[10px] font-bold text-rose-500">
                                        {errors.name}
                                    </span>
                                )}
                            </div>
                            <div className="flex flex-col gap-1.5">
                                <Label
                                    htmlFor="color"
                                    className="text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                                >
                                    {t('finance.common.color')}
                                </Label>
                                <div className="flex gap-2">
                                    <Input
                                        id="color"
                                        type="color"
                                        value={data.color}
                                        onChange={(e) =>
                                            setData('color', e.target.value)
                                        }
                                        className="h-10 w-16 cursor-pointer border-border bg-background p-1"
                                        required
                                    />
                                    <Input
                                        value={data.color}
                                        onChange={(e) =>
                                            setData('color', e.target.value)
                                        }
                                        className="h-10 border-border bg-background text-foreground uppercase"
                                        maxLength={7}
                                    />
                                </div>
                            </div>
                            <Button
                                disabled={processing}
                                className="mt-2 bg-primary font-black text-primary-foreground hover:bg-primary/90"
                            >
                                {processing
                                    ? '...'
                                    : t('finance.withdrawalCategories.create')}
                            </Button>
                        </form>
                    </div>

                    {/* Categories List */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-2">
                        {categories.map((category) => (
                            <div
                                key={category.id}
                                className="group relative overflow-hidden rounded-xl border border-border bg-card p-4 transition-all hover:border-primary/30"
                            >
                                <div className="mb-2 flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div
                                            className="flex h-10 w-10 items-center justify-center rounded-lg shadow-lg"
                                            style={{
                                                backgroundColor: category.color,
                                            }}
                                        >
                                            <span className="material-symbols-outlined font-bold text-foreground">
                                                {category.icon || 'category'}
                                            </span>
                                        </div>
                                        <div>
                                            <h4 className="font-bold text-foreground">
                                                {category.name}
                                            </h4>
                                            <p className="text-xs font-medium text-muted-foreground">
                                                {t(
                                                    category.withdrawals_count ===
                                                        1
                                                        ? 'finance.withdrawalCategories.withdrawalsCountOne'
                                                        : 'finance.withdrawalCategories.withdrawalsCountOther',
                                                    {
                                                        count: category.withdrawals_count,
                                                    },
                                                )}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center">
                                        <Link
                                            href={
                                                finance.withdrawalCategories.destroy(
                                                    category.id,
                                                ).url
                                            }
                                            method="delete"
                                            as="button"
                                            className="p-2 text-rose-500 opacity-0 transition-opacity group-hover:opacity-100 hover:text-rose-400"
                                        >
                                            <span className="material-symbols-outlined text-[20px]">
                                                delete
                                            </span>
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </>
    );
}
