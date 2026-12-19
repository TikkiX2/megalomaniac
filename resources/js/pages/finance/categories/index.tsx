import { Head, Link, useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useTranslation } from '@/lib/i18n';
import type { PurchaseCategory } from '@/types/finance';
import finance from '@/routes/finance';

interface Props {
    categories: (PurchaseCategory & { purchases_count: number })[];
}

export default function PurchaseCategoriesIndex({ categories }: Props) {
    const { t } = useTranslation();
    const { data, setData, post, processing, errors, reset } = useForm({
        name: '',
        icon: 'shopping_bag',
        color: '#ef4444',
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post(finance.categories.store().url, {
            onSuccess: () => reset(),
        });
    };

    return (
        <>
            <Head title={t('finance.categories.metaTitle')} />

            <div className="mx-auto flex w-full max-w-7xl animate-in flex-col gap-8 p-6 duration-700 fade-in slide-in-from-bottom-4 lg:p-8">
                <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                        <h1 className="text-3xl font-black tracking-tight text-foreground">
                            {t('finance.categories.title')}
                        </h1>
                        <p className="mt-1 font-medium text-muted-foreground">
                            {t('finance.categories.description')}
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-8 lg:grid-cols-4">
                    {/* Create Form */}
                    <div className="h-fit rounded-2xl border border-border bg-card p-6 shadow-xl">
                        <h2 className="mb-6 flex items-center gap-2 text-xl font-bold text-foreground">
                            <span className="material-symbols-outlined text-primary">
                                add_circle
                            </span>
                            {t('finance.categories.newCategory')}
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
                                        'finance.categories.namePlaceholder',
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
                                    htmlFor="icon"
                                    className="text-xs font-black tracking-widest text-muted-foreground uppercase"
                                >
                                    {t('finance.categories.iconLabel')}
                                </Label>
                                <Input
                                    id="icon"
                                    value={data.icon || ''}
                                    onChange={(e) =>
                                        setData('icon', e.target.value)
                                    }
                                    className="border-border bg-background font-mono text-foreground focus:ring-primary"
                                    placeholder={t(
                                        'finance.categories.iconPlaceholder',
                                    )}
                                />
                                {errors.icon && (
                                    <p className="text-xs text-rose-400">
                                        {errors.icon}
                                    </p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <Label
                                    htmlFor="color"
                                    className="text-xs font-black tracking-widest text-muted-foreground uppercase"
                                >
                                    {t('finance.common.color')}
                                </Label>
                                <div className="flex gap-2">
                                    <Input
                                        id="color"
                                        type="color"
                                        value={data.color || '#ef4444'}
                                        onChange={(e) =>
                                            setData('color', e.target.value)
                                        }
                                        className="h-10 w-12 cursor-pointer border-border bg-background p-1"
                                    />
                                    <Input
                                        value={data.color || '#ef4444'}
                                        onChange={(e) =>
                                            setData('color', e.target.value)
                                        }
                                        className="flex-1 border-border bg-background font-mono text-foreground"
                                    />
                                </div>
                                {errors.color && (
                                    <p className="text-xs text-rose-400">
                                        {errors.color}
                                    </p>
                                )}
                            </div>

                            <Button
                                type="submit"
                                disabled={processing}
                                className="glow-primary w-full bg-primary font-black text-primary-foreground hover:bg-primary/90"
                            >
                                {processing
                                    ? t('finance.common.creating')
                                    : t('finance.categories.create')}
                            </Button>
                        </form>
                    </div>

                    {/* Categories Grid */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-3 xl:grid-cols-3">
                        {categories.length === 0 ? (
                            <div className="col-span-full rounded-2xl border border-dashed border-border p-12 text-center text-muted-foreground">
                                <span className="material-symbols-outlined mb-2 text-4xl">
                                    category
                                </span>
                                <p>{t('finance.categories.empty')}</p>
                            </div>
                        ) : (
                            categories.map((c) => (
                                <div
                                    key={c.id}
                                    className="group relative overflow-hidden rounded-2xl border border-border bg-card/40 p-5 transition-all hover:border-primary/30 hover:bg-card/60"
                                >
                                    <div
                                        className="absolute top-0 left-0 h-full w-1"
                                        style={{
                                            backgroundColor:
                                                c.color || '#ef4444',
                                        }}
                                    />
                                    <div className="flex items-start justify-between">
                                        <div className="flex items-center gap-4">
                                            <div
                                                className="flex h-12 w-12 items-center justify-center rounded-xl border border-foreground/5"
                                                style={{
                                                    backgroundColor: `${c.color || '#ef4444'}20`,
                                                    color: c.color || '#ef4444',
                                                }}
                                            >
                                                <span className="material-symbols-outlined">
                                                    {c.icon || 'category'}
                                                </span>
                                            </div>
                                            <div>
                                                <h3 className="font-bold text-foreground transition-colors group-hover:text-primary">
                                                    {c.name}
                                                </h3>
                                                <p className="text-xs font-medium text-muted-foreground">
                                                    {t(
                                                        c.purchases_count === 1
                                                            ? 'finance.categories.transactionsCountOne'
                                                            : 'finance.categories.transactionsCountOther',
                                                        {
                                                            count: c.purchases_count,
                                                        },
                                                    )}
                                                </p>
                                            </div>
                                        </div>

                                        <Link
                                            href={
                                                finance.categories.destroy(c.id)
                                                    .url
                                            }
                                            method="delete"
                                            as="button"
                                            className="rounded-lg p-2 text-rose-500/50 opacity-0 transition-all group-hover:opacity-100 hover:bg-rose-500/10 hover:text-rose-400"
                                        >
                                            <span className="material-symbols-outlined text-[18px]">
                                                delete
                                            </span>
                                        </Link>
                                    </div>

                                    <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-foreground/5">
                                        <div
                                            className="h-full rounded-full opacity-30"
                                            style={{
                                                width: '100%',
                                                backgroundColor:
                                                    c.color || '#ef4444',
                                            }}
                                        />
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
        </>
    );
}
