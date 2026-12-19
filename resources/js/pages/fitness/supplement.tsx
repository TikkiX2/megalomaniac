import { Head, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { useTranslation } from '@/lib/i18n';

interface Supplement {
    id: number;
    name: string;
    brand: string | null;
    dosage_amount: string | null;
    frequency: string | null;
    stock_quantity: number;
    low_stock_threshold: number;
    image_url: string | null;
}

interface Props {
    supplements: Supplement[];
    recentLogs: any[];
}

export default function SupplementPage({ supplements, recentLogs }: Props) {
    const { t, locale } = useTranslation();
    const dateLocale = locale === 'en' ? 'en-US' : 'es-ES';
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingSupplement, setEditingSupplement] =
        useState<Supplement | null>(null);

    const { data, setData, post, put, processing, errors, reset } = useForm({
        name: '',
        brand: '',
        dosage_amount: '',
        frequency: '',
        stock_quantity: 0,
        low_stock_threshold: 5,
        image_url: '',
    });

    const handleOpenModal = (supplement: Supplement | null = null) => {
        if (supplement) {
            setEditingSupplement(supplement);
            setData({
                name: supplement.name,
                brand: supplement.brand || '',
                dosage_amount: supplement.dosage_amount || '',
                frequency: supplement.frequency || '',
                stock_quantity: supplement.stock_quantity,
                low_stock_threshold: supplement.low_stock_threshold,
                image_url: supplement.image_url || '',
            });
        } else {
            setEditingSupplement(null);
            reset();
        }
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setEditingSupplement(null);
        reset();
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingSupplement) {
            put(`/supplements/items/${editingSupplement.id}`, {
                onSuccess: () => handleCloseModal(),
            });
        } else {
            post('/supplements/items', {
                onSuccess: () => handleCloseModal(),
            });
        }
    };

    const handleDelete = (id: number) => {
        if (confirm(t('fitness.supplement.confirmDelete'))) {
            router.delete(`/supplements/items/${id}`);
        }
    };

    const handleLogIntake = (id: number) => {
        router.post(
            `/supplements/${id}/log`,
            {},
            {
                preserveScroll: true,
            },
        );
    };

    const stackStrength =
        supplements.length > 0
            ? Math.round(
                  (supplements.filter(
                      (s) => s.stock_quantity > s.low_stock_threshold,
                  ).length /
                      supplements.length) *
                      100,
              )
            : 100;

    return (
        <>
            <Head title={t('fitness.supplement.metaTitle')} />
            <div className="mx-auto max-w-7xl animate-in p-6 text-foreground duration-700 fade-in slide-in-from-bottom-4">
                <header className="mb-10 flex items-end justify-between">
                    <div>
                        <h1 className="text-4xl leading-none font-black tracking-tight text-foreground">
                            {t('fitness.supplement.title')}
                        </h1>
                        <p className="mt-2 text-xs font-medium tracking-widest text-muted-foreground uppercase">
                            {t('fitness.supplement.subtitle')}
                        </p>
                    </div>
                    <button
                        onClick={() => handleOpenModal()}
                        className="glow-primary rounded-xl bg-primary px-6 py-2.5 text-sm font-black text-primary-foreground transition-all hover:bg-primary/90 active:scale-95"
                    >
                        {t('fitness.supplement.add')}
                    </button>
                </header>

                <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                    <div className="flex flex-col gap-6 lg:col-span-8">
                        <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xl">
                            <div className="border-b border-border bg-foreground/5 p-6">
                                <h2 className="text-lg leading-none font-black text-foreground">
                                    {t('fitness.supplement.inventoryStack')}
                                </h2>
                            </div>
                            <div className="divide-y divide-border">
                                {supplements.map((supp) => (
                                    <div
                                        key={supp.id}
                                        className="group flex items-center justify-between p-6 transition-all hover:bg-foreground/5"
                                    >
                                        <div className="flex items-center gap-5">
                                            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-background transition-colors group-hover:border-primary/40">
                                                <span className="material-symbols-outlined text-[28px] text-primary">
                                                    pill
                                                </span>
                                            </div>
                                            <div>
                                                <p className="text-xl font-black text-foreground transition-colors group-hover:text-primary">
                                                    {supp.name}
                                                </p>
                                                <p className="text-xs font-bold tracking-tight text-muted-foreground uppercase">
                                                    {supp.brand ||
                                                        t(
                                                            'fitness.supplement.premiumStack',
                                                        )}{' '}
                                                    • {supp.dosage_amount}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-8">
                                            <div className="hidden text-right sm:block">
                                                <p
                                                    className={`text-lg font-black ${supp.stock_quantity <= supp.low_stock_threshold ? 'text-rose-500' : 'text-primary'}`}
                                                >
                                                    {supp.stock_quantity}{' '}
                                                    <span className="text-xs font-bold text-muted-foreground">
                                                        {t(
                                                            'fitness.supplement.left',
                                                        )}
                                                    </span>
                                                </p>
                                                <p className="text-[10px] font-bold tracking-tighter text-muted-foreground uppercase">
                                                    {t(
                                                        'fitness.supplement.currentStock',
                                                    )}
                                                </p>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <button
                                                    onClick={() =>
                                                        handleLogIntake(supp.id)
                                                    }
                                                    className="rounded-xl border border-border bg-background px-5 py-2.5 text-[11px] font-black tracking-widest text-foreground uppercase transition-all hover:border-primary/50 active:scale-95"
                                                >
                                                    {t(
                                                        'fitness.supplement.logIntake',
                                                    )}
                                                </button>
                                                <button
                                                    onClick={() =>
                                                        handleOpenModal(supp)
                                                    }
                                                    className="p-2 text-muted-foreground transition-colors hover:text-primary"
                                                >
                                                    <span className="material-symbols-outlined text-xl">
                                                        edit
                                                    </span>
                                                </button>
                                                <button
                                                    onClick={() =>
                                                        handleDelete(supp.id)
                                                    }
                                                    className="p-2 text-muted-foreground transition-colors hover:text-rose-500"
                                                >
                                                    <span className="material-symbols-outlined text-xl">
                                                        delete
                                                    </span>
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </section>
                    </div>

                    <div className="lg:col-span-4">
                        <section className="sticky top-8 rounded-2xl border border-border bg-card p-6 shadow-xl">
                            <div className="mb-8 flex items-center justify-between">
                                <h2 className="text-lg leading-none font-black text-foreground">
                                    {t('fitness.supplement.recentActivity')}
                                </h2>
                                <span className="material-symbols-outlined text-primary">
                                    history
                                </span>
                            </div>
                            <ul className="space-y-6">
                                {recentLogs.length > 0 ? (
                                    recentLogs.map((log) => (
                                        <li
                                            key={log.id}
                                            className="relative pl-6 before:absolute before:top-2 before:bottom-2 before:left-0 before:w-[2px] before:rounded-full before:bg-primary"
                                        >
                                            <p className="text-sm font-bold text-foreground">
                                                {log.supplement?.name}
                                            </p>
                                            <p className="mt-1 text-[10px] font-black tracking-wider text-muted-foreground uppercase">
                                                {new Date(
                                                    log.taken_at,
                                                ).toLocaleString(dateLocale, {
                                                    hour: '2-digit',
                                                    minute: '2-digit',
                                                    month: 'short',
                                                    day: 'numeric',
                                                })}
                                            </p>
                                        </li>
                                    ))
                                ) : (
                                    <div className="py-20 text-center opacity-40">
                                        <span className="material-symbols-outlined mb-2 text-5xl">
                                            event_busy
                                        </span>
                                        <p className="text-[10px] font-bold tracking-widest uppercase">
                                            {t('fitness.supplement.noRecent')}
                                        </p>
                                    </div>
                                )}
                            </ul>

                            <div className="mt-8 border-t border-border pt-8">
                                <div className="rounded-xl border border-border bg-background p-4">
                                    <p className="mb-1 text-xs font-black tracking-widest text-muted-foreground uppercase">
                                        {t('fitness.supplement.stackStrength')}
                                    </p>
                                    <div className="text-2xl leading-none font-black text-foreground">
                                        {stackStrength}%
                                    </div>
                                    <div className="mt-3 h-1 w-full rounded-full bg-card">
                                        <div
                                            className="h-full rounded-full bg-primary"
                                            style={{
                                                width: `${stackStrength}%`,
                                            }}
                                        ></div>
                                    </div>
                                </div>
                            </div>
                        </section>
                    </div>
                </div>
            </div>

            {/* Supplement Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
                    <div className="flex max-h-[90vh] w-full max-w-2xl animate-in flex-col overflow-hidden rounded-3xl border border-border bg-background shadow-2xl duration-300 zoom-in-95 fade-in">
                        <div className="flex items-center justify-between border-b border-border bg-card p-6">
                            <h3 className="text-2xl font-black text-foreground">
                                {editingSupplement
                                    ? t('fitness.supplement.editTitle')
                                    : t('fitness.supplement.addTitle')}
                            </h3>
                            <button
                                onClick={handleCloseModal}
                                className="text-muted-foreground transition-colors hover:text-foreground"
                            >
                                <span className="material-symbols-outlined">
                                    close
                                </span>
                            </button>
                        </div>

                        <form
                            onSubmit={handleSubmit}
                            className="flex-1 space-y-6 overflow-y-auto p-6 md:p-8"
                        >
                            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                                <div className="space-y-2">
                                    <label className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                                        {t('fitness.supplement.name')}
                                    </label>
                                    <input
                                        type="text"
                                        value={data.name}
                                        onChange={(e) =>
                                            setData('name', e.target.value)
                                        }
                                        className="w-full rounded-xl border border-border bg-card px-4 py-3 text-foreground transition-all outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                                        placeholder={t(
                                            'fitness.supplement.namePlaceholder',
                                        )}
                                        required
                                    />
                                    {errors.name && (
                                        <p className="mt-1 text-xs text-red-400">
                                            {errors.name}
                                        </p>
                                    )}
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                                        {t('fitness.supplement.brand')}
                                    </label>
                                    <input
                                        type="text"
                                        value={data.brand}
                                        onChange={(e) =>
                                            setData('brand', e.target.value)
                                        }
                                        className="w-full rounded-xl border border-border bg-card px-4 py-3 text-foreground transition-all outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                                        placeholder={t(
                                            'fitness.supplement.brandPlaceholder',
                                        )}
                                    />
                                    {errors.brand && (
                                        <p className="mt-1 text-xs text-red-400">
                                            {errors.brand}
                                        </p>
                                    )}
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                                        {t('fitness.supplement.dosage')}
                                    </label>
                                    <input
                                        type="text"
                                        value={data.dosage_amount}
                                        onChange={(e) =>
                                            setData(
                                                'dosage_amount',
                                                e.target.value,
                                            )
                                        }
                                        className="w-full rounded-xl border border-border bg-card px-4 py-3 text-foreground transition-all outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                                        placeholder={t(
                                            'fitness.supplement.dosagePlaceholder',
                                        )}
                                    />
                                    {errors.dosage_amount && (
                                        <p className="mt-1 text-xs text-red-400">
                                            {errors.dosage_amount}
                                        </p>
                                    )}
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                                        {t('fitness.supplement.frequency')}
                                    </label>
                                    <input
                                        type="text"
                                        value={data.frequency}
                                        onChange={(e) =>
                                            setData('frequency', e.target.value)
                                        }
                                        className="w-full rounded-xl border border-border bg-card px-4 py-3 text-foreground transition-all outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                                        placeholder={t(
                                            'fitness.supplement.frequencyPlaceholder',
                                        )}
                                    />
                                    {errors.frequency && (
                                        <p className="mt-1 text-xs text-red-400">
                                            {errors.frequency}
                                        </p>
                                    )}
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                                        {t('fitness.supplement.currentStock')}
                                    </label>
                                    <input
                                        type="number"
                                        value={data.stock_quantity}
                                        onChange={(e) =>
                                            setData(
                                                'stock_quantity',
                                                parseInt(e.target.value),
                                            )
                                        }
                                        className="w-full rounded-xl border border-border bg-card px-4 py-3 text-foreground transition-all outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                                        required
                                    />
                                    {errors.stock_quantity && (
                                        <p className="mt-1 text-xs text-red-400">
                                            {errors.stock_quantity}
                                        </p>
                                    )}
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                                        {t('fitness.supplement.lowStockAlert')}
                                    </label>
                                    <input
                                        type="number"
                                        value={data.low_stock_threshold}
                                        onChange={(e) =>
                                            setData(
                                                'low_stock_threshold',
                                                parseInt(e.target.value),
                                            )
                                        }
                                        className="w-full rounded-xl border border-border bg-card px-4 py-3 text-foreground transition-all outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                                        required
                                    />
                                    {errors.low_stock_threshold && (
                                        <p className="mt-1 text-xs text-red-400">
                                            {errors.low_stock_threshold}
                                        </p>
                                    )}
                                </div>
                            </div>
                        </form>

                        <div className="flex justify-end gap-3 border-t border-border bg-card p-6">
                            <button
                                type="button"
                                onClick={handleCloseModal}
                                className="rounded-xl px-6 py-2 font-bold text-muted-foreground transition-colors hover:text-foreground"
                            >
                                {t('common.cancel')}
                            </button>
                            <button
                                onClick={handleSubmit}
                                disabled={processing}
                                className="hover:bg-primary-hover rounded-xl bg-primary px-8 py-2 font-black text-primary-foreground shadow-lg transition-all hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {processing
                                    ? t('fitness.supplement.saving')
                                    : editingSupplement
                                      ? t('fitness.supplement.update')
                                      : t('common.save')}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
