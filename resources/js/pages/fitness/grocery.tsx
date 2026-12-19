import { Head, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { AiInsightCard } from '@/components/ai/AiInsightCard';
import { ModuleAiButton } from '@/components/ai/module-ai-button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useTranslation } from '@/lib/i18n';
import groceryItems from '@/routes/grocery/items';

interface GroceryItem {
    id: number;
    name: string;
    category: string | null;
    current_stock: number;
    target_stock: number;
    unit: string | null;
    price: number | string | null;
    purchased_at: string | null;
}

interface PriceHistory {
    id: number;
    grocery_item_id: number;
    price: string;
    quantity: string;
    purchased_at: string;
    grocery_item: GroceryItem;
}

interface Props {
    items: GroceryItem[];
    categories: string[];
    history?: Record<string, PriceHistory[]>;
}

export default function GroceryPage({
    items,
    categories,
    history = {},
}: Props) {
    const { t, locale } = useTranslation();
    const dateLocale = locale === 'en' ? 'en-US' : 'es-ES';
    const [activeTab, setActiveTab] = useState<'inventory' | 'history'>(
        'inventory',
    );
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [isRestockModalOpen, setIsRestockModalOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState<string>('');
    const [editingItem, setEditingItem] = useState<GroceryItem | null>(null);
    const [groceryInsight, setGroceryInsight] = useState<string | null>(null);
    const [insightLoading, setInsightLoading] = useState(false);
    const [insightError, setInsightError] = useState<string | null>(null);
    const { data, setData, post, put, processing, reset, errors, clearErrors } =
        useForm({
            name: '',
            category: '',
            current_stock: 0,
            target_stock: 1,
            unit: 'pcs',
            price: '',
        });

    const [restockData, setRestockData] = useState<
        { id: number; quantity: number; price: number }[]
    >([]);

    const fetchInsight = async () => {
        setInsightError(null);
        setInsightLoading(true);
        try {
            const res = await fetch('/ai/insights/grocery');
            if (!res.ok) {
                setInsightError(t('fitness.grocery.insightError'));
                return;
            }
            const data = await res.json();
            if (!data.insight) {
                setInsightError(
                    data.message ?? t('fitness.grocery.insightError'),
                );
                return;
            }
            setGroceryInsight(data.insight);
        } catch {
            setInsightError(t('fitness.grocery.networkError'));
        } finally {
            setInsightLoading(false);
        }
    };

    const deficitItems = items.filter(
        (item) => item.current_stock < item.target_stock,
    );

    const openRestockModal = () => {
        setRestockData(
            deficitItems.map((item) => ({
                id: item.id,
                quantity: item.target_stock - item.current_stock,
                price: parseFloat(item.price?.toString() || '0') || 0,
            })),
        );
        setIsRestockModalOpen(true);
    };

    const handleRestockSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        router.post(
            '/grocery/bulk-restock',
            { items: restockData },
            {
                onSuccess: () => setIsRestockModalOpen(false),
            },
        );
    };

    const updateRestockItem = (
        index: number,
        field: 'quantity' | 'price',
        value: number,
    ) => {
        const newData = [...restockData];
        newData[index][field] = value;
        setRestockData(newData);
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingItem) {
            put(groceryItems.update.url(editingItem.id), {
                onSuccess: () => {
                    reset();
                    setIsAddModalOpen(false);
                    setEditingItem(null);
                },
            });
        } else {
            post(groceryItems.store.url(), {
                onSuccess: () => {
                    reset();
                    setIsAddModalOpen(false);
                },
            });
        }
    };

    const handleEdit = (item: GroceryItem) => {
        setEditingItem(item);
        setData({
            name: item.name,
            category: item.category || '',
            current_stock: item.current_stock,
            target_stock: item.target_stock,
            unit: item.unit || 'pcs',
            price: item.price?.toString() || '',
        });
        clearErrors();
        setIsAddModalOpen(true);
    };

    const handleAdd = () => {
        setEditingItem(null);
        reset();
        clearErrors();
        setIsAddModalOpen(true);
    };

    const handleConsume = (item: GroceryItem) => {
        if (item.current_stock > 0) {
            router.post(`/grocery/${item.id}/consume`);
        }
    };

    const handleDelete = (item: GroceryItem) => {
        if (confirm(t('fitness.grocery.confirmDelete'))) {
            router.delete(groceryItems.destroy.url(item.id));
        }
    };

    // Stats calculations
    const totalExpenditure = items.reduce(
        (acc, item) =>
            acc +
            (parseFloat(item.price?.toString() || '0') || 0) *
                item.current_stock,
        0,
    );
    const totalItems = items.length;
    const lowStockItems = items.filter(
        (i) => i.current_stock < i.target_stock,
    ).length;

    const filteredItems = items.filter((item) => {
        const matchesSearch =
            item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            item.category?.toLowerCase().includes(searchQuery.toLowerCase());

        // Split item categories by comma/space and check if selected category is present
        const itemCategories =
            item.category?.toLowerCase().split(/[\s,]+/) || [];
        const matchesCategory =
            !selectedCategory ||
            itemCategories.includes(selectedCategory.toLowerCase());

        return matchesSearch && matchesCategory;
    });

    const getCategoryIcon = (category: string | null) => {
        const cat = category?.toLowerCase() || '';
        if (cat.includes('produce') || cat.includes('veg')) return 'eco';
        if (cat.includes('protein') || cat.includes('meat')) return 'egg_alt';
        if (cat.includes('dairy')) return 'water_drop';
        if (cat.includes('grain')) return 'grain';
        return 'shopping_basket';
    };

    return (
        <>
            <Head title={t('fitness.grocery.metaTitle')} />
            <div className="mx-auto flex w-full max-w-[1200px] flex-1 animate-in flex-col gap-8 p-4 text-foreground duration-700 fade-in slide-in-from-bottom-4 md:p-6 lg:p-8">
                {/* Page Header */}
                <header className="flex flex-col flex-wrap justify-between gap-4 md:flex-row md:items-center">
                    <div className="flex flex-col gap-1">
                        <h1 className="text-2xl leading-none font-black tracking-tight text-foreground md:text-4xl">
                            {t('fitness.grocery.title')}
                        </h1>
                        <div className="mt-2 flex items-center gap-2 text-muted-foreground">
                            <button
                                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center p-1 transition-colors hover:text-foreground"
                                aria-label={t('fitness.grocery.previousMonth')}
                            >
                                <span className="material-symbols-outlined text-sm">
                                    arrow_back_ios
                                </span>
                            </button>
                            <span className="text-sm font-black tracking-widest uppercase">
                                {new Date().toLocaleDateString(dateLocale, {
                                    month: 'long',
                                    year: 'numeric',
                                })}
                            </span>
                            <button
                                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center p-1 transition-colors hover:text-foreground"
                                aria-label={t('fitness.grocery.nextMonth')}
                            >
                                <span className="material-symbols-outlined text-sm">
                                    arrow_forward_ios
                                </span>
                            </button>
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-3">
                        <ModuleAiButton
                            module="grocery"
                            className="min-h-[44px] w-full shrink-0 justify-center text-muted-foreground hover:text-primary sm:w-auto"
                        />
                        <button
                            onClick={fetchInsight}
                            disabled={insightLoading}
                            className="flex h-12 min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-border bg-card px-5 text-xs font-black tracking-widest text-foreground uppercase transition-all hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                        >
                            <span className="material-symbols-outlined text-lg">
                                psychology
                            </span>
                            {t('fitness.grocery.aiShoppingList')}
                        </button>
                        <button className="flex h-12 min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-border bg-card px-5 text-xs font-black tracking-widest text-foreground uppercase transition-all hover:bg-secondary sm:w-auto">
                            <span className="material-symbols-outlined text-lg">
                                download
                            </span>
                            {t('fitness.grocery.exportReport')}
                        </button>

                        <div className="no-scrollbar flex w-full overflow-x-auto rounded-xl border border-border bg-card p-1 sm:w-auto">
                            <button
                                onClick={() => setActiveTab('inventory')}
                                className={`min-h-[44px] rounded-lg px-6 py-2 text-xs font-black tracking-widest uppercase transition-all ${activeTab === 'inventory' ? 'bg-primary text-primary-foreground shadow-lg' : 'text-muted-foreground hover:text-foreground'}`}
                            >
                                {t('fitness.grocery.inventory')}
                            </button>
                            <button
                                onClick={() => {
                                    setActiveTab('history');
                                    router.visit('/grocery/history', {
                                        only: ['history'],
                                        preserveState: true,
                                    });
                                }}
                                className={`min-h-[44px] rounded-lg px-6 py-2 text-xs font-black tracking-widest uppercase transition-all ${activeTab === 'history' ? 'bg-primary text-primary-foreground shadow-lg' : 'text-muted-foreground hover:text-foreground'}`}
                            >
                                {t('fitness.grocery.history')}
                            </button>
                        </div>

                        <button
                            onClick={openRestockModal}
                            className="relative flex h-12 min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-border bg-card px-5 text-xs font-black tracking-widest text-foreground uppercase transition-all hover:bg-secondary sm:w-auto"
                        >
                            <span className="material-symbols-outlined text-lg">
                                shopping_cart_checkout
                            </span>
                            {t('fitness.grocery.completeShopping')}
                            {deficitItems.length > 0 && (
                                <span className="absolute -top-2 -right-2 flex size-6 items-center justify-center rounded-full border-2 border-background bg-rose-500 text-[10px] font-black text-white">
                                    {deficitItems.length}
                                </span>
                            )}
                        </button>

                        <Dialog
                            open={isRestockModalOpen}
                            onOpenChange={setIsRestockModalOpen}
                        >
                            <DialogContent className="max-h-[92dvh] overflow-y-auto rounded-2xl border-border bg-background p-8 text-foreground sm:max-w-[800px]">
                                <DialogHeader className="mb-6">
                                    <DialogTitle className="text-3xl font-black tracking-tight text-foreground uppercase">
                                        {t('fitness.grocery.restockTitle')}
                                    </DialogTitle>
                                    <DialogDescription className="mt-2 px-0 text-xs font-bold tracking-widest text-muted-foreground uppercase">
                                        {t('fitness.grocery.restockDesc')}
                                    </DialogDescription>
                                </DialogHeader>
                                <form
                                    onSubmit={handleRestockSubmit}
                                    className="grid gap-6"
                                >
                                    <div className="overflow-hidden rounded-xl border border-border">
                                        <table className="w-full text-left">
                                            <thead className="bg-card">
                                                <tr>
                                                    <th className="p-4 text-[10px] font-black tracking-[0.2em] text-muted-foreground uppercase">
                                                        {t(
                                                            'fitness.grocery.col.item',
                                                        )}
                                                    </th>
                                                    <th className="p-4 text-[10px] font-black tracking-[0.2em] text-muted-foreground uppercase">
                                                        {t(
                                                            'fitness.grocery.col.deficit',
                                                        )}
                                                    </th>
                                                    <th className="w-32 p-4 text-[10px] font-black tracking-[0.2em] text-muted-foreground uppercase">
                                                        {t(
                                                            'fitness.grocery.col.qtyBought',
                                                        )}
                                                    </th>
                                                    <th className="w-32 p-4 text-[10px] font-black tracking-[0.2em] text-muted-foreground uppercase">
                                                        {t(
                                                            'fitness.grocery.col.pricePaid',
                                                        )}
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-border">
                                                {restockData.map(
                                                    (data, index) => {
                                                        const item = items.find(
                                                            (i) =>
                                                                i.id ===
                                                                data.id,
                                                        );
                                                        if (!item) return null;
                                                        return (
                                                            <tr
                                                                key={item.id}
                                                                className="bg-background/50"
                                                            >
                                                                <td className="p-4 text-sm font-bold">
                                                                    {item.name}
                                                                </td>
                                                                <td className="p-4 font-bold text-rose-500">
                                                                    -
                                                                    {item.target_stock -
                                                                        item.current_stock}
                                                                </td>
                                                                <td className="p-4">
                                                                    <Input
                                                                        type="number"
                                                                        step="0.01"
                                                                        value={
                                                                            data.quantity
                                                                        }
                                                                        onChange={(
                                                                            e,
                                                                        ) =>
                                                                            updateRestockItem(
                                                                                index,
                                                                                'quantity',
                                                                                parseFloat(
                                                                                    e
                                                                                        .target
                                                                                        .value,
                                                                                ) ||
                                                                                    0,
                                                                            )
                                                                        }
                                                                        className="h-11 w-full border-border bg-card text-center text-base font-bold"
                                                                    />
                                                                </td>
                                                                <td className="p-4">
                                                                    <Input
                                                                        type="number"
                                                                        step="0.01"
                                                                        value={
                                                                            data.price
                                                                        }
                                                                        onChange={(
                                                                            e,
                                                                        ) =>
                                                                            updateRestockItem(
                                                                                index,
                                                                                'price',
                                                                                parseFloat(
                                                                                    e
                                                                                        .target
                                                                                        .value,
                                                                                ) ||
                                                                                    0,
                                                                            )
                                                                        }
                                                                        className="h-11 w-full border-border bg-card text-center text-base font-bold"
                                                                    />
                                                                </td>
                                                            </tr>
                                                        );
                                                    },
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                    <DialogFooter className="mt-4">
                                        <button
                                            type="submit"
                                            className="glow-primary-lg w-full rounded-xl bg-primary py-5 text-sm font-black tracking-widest text-primary-foreground uppercase transition-all hover:bg-destructive hover:text-destructive-foreground active:scale-95"
                                        >
                                            {t(
                                                'fitness.grocery.confirmRestock',
                                            )}
                                        </button>
                                    </DialogFooter>
                                </form>
                            </DialogContent>
                        </Dialog>

                        <Dialog
                            open={isAddModalOpen}
                            onOpenChange={(open) => {
                                if (!open) {
                                    setIsAddModalOpen(false);
                                    setEditingItem(null);
                                    reset();
                                } else {
                                    setIsAddModalOpen(true);
                                }
                            }}
                        >
                            <DialogTrigger asChild>
                                <button
                                    onClick={handleAdd}
                                    className="glow-primary-lg flex h-12 min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 text-xs font-black tracking-widest text-primary-foreground uppercase transition-all hover:scale-105 hover:bg-destructive hover:text-destructive-foreground active:scale-95 sm:w-auto"
                                >
                                    <span className="material-symbols-outlined text-xl font-black">
                                        add
                                    </span>
                                    {t('fitness.grocery.addItem')}
                                </button>
                            </DialogTrigger>
                            <DialogContent className="rounded-2xl border-border bg-background p-8 text-foreground sm:max-w-[450px]">
                                <DialogHeader className="mb-6">
                                    <DialogTitle className="text-3xl font-black tracking-tight text-foreground uppercase">
                                        {editingItem
                                            ? t('fitness.grocery.editItem')
                                            : t('fitness.grocery.addNewItem')}
                                    </DialogTitle>
                                    <DialogDescription className="mt-2 px-0 text-xs font-bold tracking-widest text-muted-foreground uppercase">
                                        {editingItem
                                            ? t('fitness.grocery.editDesc')
                                            : t('fitness.grocery.addDesc')}
                                    </DialogDescription>
                                </DialogHeader>
                                <form onSubmit={submit} className="grid gap-6">
                                    <div className="grid gap-2">
                                        <Label
                                            htmlFor="name"
                                            className="text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                                        >
                                            {t('fitness.grocery.itemName')}
                                        </Label>
                                        <Input
                                            id="name"
                                            value={data.name}
                                            onChange={(e) =>
                                                setData('name', e.target.value)
                                            }
                                            className="h-14 rounded-xl border-border bg-card px-4 text-lg font-bold text-foreground focus:ring-primary"
                                            placeholder={t(
                                                'fitness.grocery.namePlaceholder',
                                            )}
                                            required
                                        />
                                        {errors.name && (
                                            <div className="text-[10px] font-bold text-rose-500 uppercase">
                                                {errors.name}
                                            </div>
                                        )}
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="grid gap-2">
                                            <Label
                                                htmlFor="current_stock"
                                                className="text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                                            >
                                                {t(
                                                    'fitness.grocery.currentStock',
                                                )}
                                            </Label>
                                            <Input
                                                id="current_stock"
                                                type="number"
                                                step="0.01"
                                                value={data.current_stock}
                                                onChange={(e) =>
                                                    setData(
                                                        'current_stock',
                                                        parseFloat(
                                                            e.target.value,
                                                        ) || 0,
                                                    )
                                                }
                                                className="h-14 rounded-xl border-border bg-card px-4 text-lg font-bold text-foreground focus:ring-primary"
                                                required
                                            />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label
                                                htmlFor="target_stock"
                                                className="text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                                            >
                                                {t(
                                                    'fitness.grocery.targetStock',
                                                )}
                                            </Label>
                                            <Input
                                                id="target_stock"
                                                type="number"
                                                step="0.01"
                                                value={data.target_stock}
                                                onChange={(e) =>
                                                    setData(
                                                        'target_stock',
                                                        parseFloat(
                                                            e.target.value,
                                                        ) || 0,
                                                    )
                                                }
                                                className="h-14 rounded-xl border-border bg-card px-4 text-lg font-bold text-foreground focus:ring-primary"
                                                required
                                            />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label
                                                htmlFor="unit"
                                                className="text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                                            >
                                                {t('fitness.grocery.unit')}
                                            </Label>
                                            <Input
                                                id="unit"
                                                value={data.unit}
                                                onChange={(e) =>
                                                    setData(
                                                        'unit',
                                                        e.target.value,
                                                    )
                                                }
                                                className="h-14 rounded-xl border-border bg-card px-4 text-lg font-bold text-foreground focus:ring-primary"
                                                placeholder={t(
                                                    'fitness.grocery.unitPlaceholder',
                                                )}
                                            />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="grid gap-2">
                                            <Label
                                                htmlFor="category"
                                                className="text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                                            >
                                                {t('fitness.grocery.category')}
                                            </Label>
                                            <Input
                                                id="category"
                                                list="category-suggestions"
                                                value={data.category}
                                                onChange={(e) =>
                                                    setData(
                                                        'category',
                                                        e.target.value,
                                                    )
                                                }
                                                className="h-14 rounded-xl border-border bg-card px-4 text-lg font-bold text-foreground focus:ring-primary"
                                                placeholder={t(
                                                    'fitness.grocery.categoryPlaceholder',
                                                )}
                                            />
                                            <datalist id="category-suggestions">
                                                {categories.map((cat) => (
                                                    <option
                                                        key={cat}
                                                        value={cat}
                                                    />
                                                ))}
                                            </datalist>
                                        </div>
                                        <div className="grid gap-2">
                                            <Label
                                                htmlFor="price"
                                                className="text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                                            >
                                                {t('fitness.grocery.estPrice')}
                                            </Label>
                                            <Input
                                                id="price"
                                                type="number"
                                                step="0.01"
                                                value={data.price}
                                                onChange={(e) =>
                                                    setData(
                                                        'price',
                                                        e.target.value,
                                                    )
                                                }
                                                className="h-14 rounded-xl border-border bg-card px-4 text-lg font-bold text-foreground focus:ring-primary"
                                                placeholder="0.00"
                                            />
                                        </div>
                                    </div>
                                    <DialogFooter className="mt-4">
                                        <button
                                            type="submit"
                                            disabled={processing}
                                            className="glow-primary-lg w-full rounded-xl bg-primary py-5 text-sm font-black tracking-widest text-primary-foreground uppercase transition-all hover:bg-destructive hover:text-destructive-foreground active:scale-95 disabled:opacity-50"
                                        >
                                            {editingItem
                                                ? t(
                                                      'fitness.grocery.updateItem',
                                                  )
                                                : t(
                                                      'fitness.grocery.addToStock',
                                                  )}
                                        </button>
                                    </DialogFooter>
                                </form>
                            </DialogContent>
                        </Dialog>
                    </div>
                </header>

                {activeTab === 'inventory' ? (
                    <>
                        {/* Stats Cards */}
                        <section className="grid grid-cols-1 gap-6 md:grid-cols-3">
                            <div className="group relative overflow-hidden rounded-2xl border border-border bg-card p-8 shadow-xl">
                                <div className="absolute top-0 right-0 scale-125 p-6 opacity-10 transition-all duration-500 group-hover:rotate-12 group-hover:opacity-20">
                                    <span className="material-symbols-outlined text-7xl text-primary">
                                        payments
                                    </span>
                                </div>
                                <div className="relative z-10 flex flex-col gap-3">
                                    <p className="text-xs font-black tracking-[0.2em] text-muted-foreground uppercase">
                                        {t('fitness.grocery.totalExpenditure')}
                                    </p>
                                    <div className="flex items-end gap-3">
                                        <p className="text-4xl leading-none font-black text-foreground tabular-nums md:text-5xl">
                                            ${totalExpenditure.toFixed(2)}
                                        </p>
                                        <span className="flex items-center rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-[10px] font-black tracking-tighter text-primary uppercase">
                                            <span className="material-symbols-outlined mr-0.5 text-sm">
                                                trending_up
                                            </span>
                                            +12%
                                        </span>
                                    </div>
                                    <p className="mt-1 text-[10px] font-bold tracking-widest text-muted-foreground/40 uppercase">
                                        {t('fitness.grocery.reflected')}
                                    </p>
                                </div>
                            </div>
                            <div className="group relative overflow-hidden rounded-2xl border border-border bg-card p-8 shadow-xl">
                                <div className="absolute top-0 right-0 scale-125 p-6 text-foreground opacity-10 transition-all duration-500 group-hover:-rotate-12 group-hover:opacity-20">
                                    <span className="material-symbols-outlined text-7xl">
                                        shopping_basket
                                    </span>
                                </div>
                                <div className="relative z-10 flex flex-col gap-3 text-foreground">
                                    <p className="text-xs font-black tracking-[0.2em] text-muted-foreground uppercase">
                                        {t('fitness.grocery.totalItems')}
                                    </p>
                                    <p className="text-4xl leading-none font-black text-foreground tabular-nums md:text-5xl">
                                        {totalItems}
                                    </p>
                                    <p className="mt-1 text-[10px] font-bold tracking-widest text-muted-foreground/40 uppercase">
                                        {t('fitness.grocery.currentStockLevel')}
                                    </p>
                                </div>
                            </div>
                            <div className="group relative overflow-hidden rounded-2xl border border-border bg-card p-8 shadow-xl">
                                <div className="absolute top-0 right-0 scale-125 p-6 text-foreground opacity-10 transition-all duration-500 group-hover:rotate-6 group-hover:opacity-20">
                                    <span className="material-symbols-outlined text-7xl">
                                        analytics
                                    </span>
                                </div>
                                <div className="relative z-10 flex flex-col gap-3 text-foreground">
                                    <p className="text-xs font-black tracking-[0.2em] text-muted-foreground uppercase">
                                        {t('fitness.grocery.lowStockItems')}
                                    </p>
                                    <p className="text-4xl leading-none font-black text-foreground tabular-nums md:text-5xl">
                                        {lowStockItems}
                                    </p>
                                    <p className="mt-1 text-[10px] font-bold tracking-widest text-muted-foreground/40 uppercase">
                                        {t('fitness.grocery.needRestocking')}
                                    </p>
                                </div>
                            </div>
                        </section>

                        {/* AI Restock Suggestions */}
                        {(groceryInsight || insightLoading || insightError) && (
                            <AiInsightCard
                                title={t('fitness.grocery.aiRestock')}
                                insight={groceryInsight}
                                loading={insightLoading}
                                icon="shopping_cart"
                                onRequest={fetchInsight}
                                error={insightError}
                            />
                        )}

                        {Object.keys(history).length > 0 && (
                            <section className="rounded-2xl border border-border bg-card p-6">
                                <h3 className="mb-4 flex items-center gap-2 text-sm font-black tracking-widest text-foreground uppercase">
                                    <span className="material-symbols-outlined text-primary">
                                        trending_up
                                    </span>
                                    {t('fitness.grocery.priceHistory')}
                                </h3>
                                <div className="flex h-16 items-end gap-1">
                                    {Object.entries(history)
                                        .slice(0, 7)
                                        .map(([date, items]) => {
                                            const total = items.reduce(
                                                (s, i) =>
                                                    s +
                                                    parseFloat(i.price) *
                                                        parseFloat(i.quantity),
                                                0,
                                            );
                                            const max = Math.max(
                                                ...Object.values(history)
                                                    .flat()
                                                    .map(
                                                        (i) =>
                                                            parseFloat(
                                                                i.price,
                                                            ) *
                                                            parseFloat(
                                                                i.quantity,
                                                            ),
                                                    ),
                                                1,
                                            );
                                            const h = Math.max(
                                                8,
                                                (total / max) * 100,
                                            );
                                            return (
                                                <div
                                                    key={date}
                                                    className="flex flex-1 flex-col items-center gap-1"
                                                >
                                                    <div
                                                        className="w-full rounded-t bg-primary/80 transition-colors hover:bg-primary"
                                                        style={{
                                                            height: `${h}%`,
                                                        }}
                                                        title={`${new Date(date).toLocaleDateString(dateLocale)} $${total.toFixed(2)}`}
                                                    ></div>
                                                    <span className="text-[8px] font-bold text-muted-foreground">
                                                        {new Date(
                                                            date,
                                                        ).toLocaleDateString(
                                                            dateLocale,
                                                            {
                                                                month: 'short',
                                                                day: 'numeric',
                                                            },
                                                        )}
                                                    </span>
                                                </div>
                                            );
                                        })}
                                </div>
                            </section>
                        )}

                        {/* Receipt Upload Zone */}
                        {/* <section className="rounded-2xl border-2 border-dashed border-border hover:border-primary/50 bg-card/30 transition-all cursor-pointer group shadow-inner">
                            <div className="flex flex-col items-center justify-center py-12 px-4 text-center gap-5">
                                <div className="size-20 rounded-full bg-card border border-border flex items-center justify-center group-hover:scale-110 group-hover:border-primary/50 transition-all duration-500 shadow-lg">
                                    <span className="material-symbols-outlined text-4xl text-muted-foreground group-hover:text-primary transition-colors">receipt_long</span>
                                </div>
                                <div className="flex flex-col gap-1">
                                    <h3 className="text-foreground text-xl font-black tracking-tight uppercase">Upload Receipt</h3>
                                    <p className="text-muted-foreground text-xs font-bold uppercase tracking-widest opacity-60">Drag & drop or click to scan (AI Processing)</p>
                                </div>
                                <button className="text-[10px] font-black text-primary hover:text-foreground uppercase tracking-[0.2em] mt-2 transition-colors">Browse Files</button>
                            </div>
                        </section> */}

                        {/* Data Table Section */}
                        <section className="flex flex-col gap-6">
                            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                                <h2 className="text-2xl font-black tracking-tight text-foreground uppercase">
                                    {t('fitness.grocery.activeStock')}
                                </h2>
                                <div className="flex gap-3">
                                    <div className="relative">
                                        <span className="material-symbols-outlined absolute top-1/2 left-4 -translate-y-1/2 text-xl text-muted-foreground">
                                            search
                                        </span>
                                        <input
                                            className="w-full rounded-xl border border-border bg-card py-3.5 pr-6 pl-12 text-sm font-bold text-foreground transition-all outline-none placeholder:text-muted-foreground/30 focus:border-primary focus:ring-2 focus:ring-primary md:w-80"
                                            placeholder={t(
                                                'fitness.grocery.searchPlaceholder',
                                            )}
                                            type="text"
                                            value={searchQuery}
                                            onChange={(e) =>
                                                setSearchQuery(e.target.value)
                                            }
                                        />
                                    </div>
                                    <select
                                        value={selectedCategory}
                                        onChange={(e) =>
                                            setSelectedCategory(e.target.value)
                                        }
                                        className="cursor-pointer rounded-xl border border-border bg-card px-4 py-3.5 text-sm font-bold text-foreground transition-all outline-none focus:border-primary focus:ring-2 focus:ring-primary"
                                    >
                                        <option value="">
                                            {t('fitness.grocery.allCategories')}
                                        </option>
                                        {categories.map((cat) => (
                                            <option key={cat} value={cat}>
                                                {cat}
                                            </option>
                                        ))}
                                    </select>
                                    <button className="rounded-xl border border-border bg-card p-3.5 text-muted-foreground transition-all outline-none hover:bg-secondary hover:text-foreground">
                                        <span className="material-symbols-outlined text-2xl">
                                            filter_list
                                        </span>
                                    </button>
                                </div>
                            </div>

                            <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
                                {/* Mobile cards (<md): misma filteredItems, sin tabla */}
                                <div className="block divide-y divide-border md:hidden">
                                    {filteredItems.length > 0 ? (
                                        filteredItems.map((item) => (
                                            <div key={item.id} className="p-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-border bg-muted shadow-lg">
                                                        <span className="material-symbols-outlined text-xl text-foreground">
                                                            {getCategoryIcon(
                                                                item.category,
                                                            )}
                                                        </span>
                                                    </div>
                                                    <div className="min-w-0 flex-1">
                                                        <p className="truncate text-base font-bold text-foreground">
                                                            {item.name}
                                                        </p>
                                                        <span className="mt-1 inline-flex items-center rounded-lg bg-muted px-2.5 py-1 text-[10px] font-black tracking-widest text-primary uppercase ring-1 ring-border ring-inset">
                                                            {item.category ||
                                                                t(
                                                                    'fitness.grocery.other',
                                                                )}
                                                        </span>
                                                    </div>
                                                    <div className="shrink-0 text-right">
                                                        <p
                                                            className={`text-lg font-black tabular-nums ${item.current_stock < item.target_stock ? 'text-rose-500' : 'text-primary'}`}
                                                        >
                                                            {item.current_stock}
                                                            <span className="text-xs font-bold text-muted-foreground/50">
                                                                {' '}
                                                                /{' '}
                                                                {
                                                                    item.target_stock
                                                                }
                                                            </span>
                                                        </p>
                                                        <p className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                                            {item.unit} · $
                                                            {(
                                                                (parseFloat(
                                                                    item.price?.toString() ||
                                                                        '0',
                                                                ) || 0) *
                                                                item.current_stock
                                                            ).toFixed(2)}
                                                        </p>
                                                    </div>
                                                </div>
                                                {item.current_stock <
                                                    item.target_stock && (
                                                    <p className="mt-2 text-[10px] font-black tracking-widest text-rose-500 uppercase">
                                                        {t(
                                                            'fitness.grocery.lowStock',
                                                        )}
                                                    </p>
                                                )}
                                                <div className="mt-3 grid grid-cols-3 gap-2">
                                                    <button
                                                        onClick={() =>
                                                            handleConsume(item)
                                                        }
                                                        title={t(
                                                            'fitness.grocery.consumeOne',
                                                        )}
                                                        className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-lg border border-border bg-card text-[11px] font-black tracking-widest text-foreground uppercase transition-all hover:border-rose-500 hover:bg-rose-500/20 hover:text-rose-500"
                                                    >
                                                        <span className="material-symbols-outlined text-lg">
                                                            water_drop
                                                        </span>
                                                        {t(
                                                            'fitness.grocery.useOne',
                                                        )}
                                                    </button>
                                                    <button
                                                        onClick={() =>
                                                            handleEdit(item)
                                                        }
                                                        className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-lg border border-border text-[11px] font-black tracking-widest text-muted-foreground uppercase transition-all hover:bg-foreground/10 hover:text-foreground"
                                                    >
                                                        <span className="material-symbols-outlined text-lg">
                                                            edit
                                                        </span>
                                                        {t('common.edit')}
                                                    </button>
                                                    <button
                                                        onClick={() =>
                                                            handleDelete(item)
                                                        }
                                                        className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-lg border border-border text-[11px] font-black tracking-widest text-muted-foreground uppercase transition-all hover:bg-rose-500/10 hover:text-rose-500"
                                                    >
                                                        <span className="material-symbols-outlined text-lg">
                                                            delete
                                                        </span>
                                                        {t(
                                                            'fitness.grocery.del',
                                                        )}
                                                    </button>
                                                </div>
                                            </div>
                                        ))
                                    ) : (
                                        <p className="p-5 text-center text-foreground/50">
                                            {t('fitness.grocery.noItems')}
                                        </p>
                                    )}
                                </div>
                                <div className="hidden overflow-x-auto md:block">
                                    <table className="w-full border-collapse text-left">
                                        <thead>
                                            <tr className="border-b border-border bg-background/50">
                                                <th className="p-5 text-[10px] font-black tracking-[0.2em] text-muted-foreground uppercase">
                                                    {t(
                                                        'fitness.grocery.col.itemName',
                                                    )}
                                                </th>
                                                <th className="p-5 text-[10px] font-black tracking-[0.2em] text-muted-foreground uppercase">
                                                    {t(
                                                        'fitness.grocery.col.category',
                                                    )}
                                                </th>
                                                <th className="p-5 text-[10px] font-black tracking-[0.2em] text-muted-foreground uppercase">
                                                    {t(
                                                        'fitness.grocery.col.stockLevel',
                                                    )}
                                                </th>
                                                <th className="p-5 text-[10px] font-black tracking-[0.2em] text-muted-foreground uppercase">
                                                    {t(
                                                        'fitness.grocery.col.unit',
                                                    )}
                                                </th>
                                                <th className="p-5 text-[10px] font-black tracking-[0.2em] text-muted-foreground uppercase">
                                                    {t(
                                                        'fitness.grocery.col.estPrice',
                                                    )}
                                                </th>
                                                <th className="p-5 text-[10px] font-black tracking-[0.2em] text-muted-foreground uppercase">
                                                    {t(
                                                        'fitness.grocery.col.totalValue',
                                                    )}
                                                </th>
                                                <th className="p-5 text-right text-[10px] font-black tracking-[0.2em] text-muted-foreground uppercase">
                                                    {t(
                                                        'fitness.grocery.col.actions',
                                                    )}
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border">
                                            {filteredItems.length > 0 ? (
                                                filteredItems.map((item) => (
                                                    <tr
                                                        key={item.id}
                                                        className="group transition-colors hover:bg-white/[0.03]"
                                                    >
                                                        <td className="p-5">
                                                            <div className="flex items-center gap-4">
                                                                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-muted shadow-lg transition-transform group-hover:scale-110">
                                                                    <span className="material-symbols-outlined text-xl text-foreground">
                                                                        {getCategoryIcon(
                                                                            item.category,
                                                                        )}
                                                                    </span>
                                                                </div>
                                                                <span className="text-base font-bold text-foreground">
                                                                    {item.name}
                                                                </span>
                                                            </div>
                                                        </td>
                                                        <td className="p-5">
                                                            <span className="inline-flex items-center rounded-lg bg-muted px-3 py-1.5 text-[10px] font-black tracking-widest text-primary uppercase shadow-sm ring-1 ring-border ring-inset">
                                                                {item.category ||
                                                                    t(
                                                                        'fitness.grocery.other',
                                                                    )}
                                                            </span>
                                                        </td>
                                                        <td className="p-5">
                                                            <div className="flex items-center gap-3">
                                                                <span
                                                                    className={`text-xl font-black ${item.current_stock < item.target_stock ? 'text-rose-500' : 'text-primary'}`}
                                                                >
                                                                    {
                                                                        item.current_stock
                                                                    }
                                                                </span>
                                                                <span className="text-xs font-bold text-muted-foreground/50 uppercase">
                                                                    /{' '}
                                                                    {
                                                                        item.target_stock
                                                                    }
                                                                </span>
                                                            </div>
                                                            {item.current_stock <
                                                                item.target_stock && (
                                                                <span className="mt-1 block text-[10px] font-black tracking-widest text-rose-500 uppercase">
                                                                    {t(
                                                                        'fitness.grocery.lowStock',
                                                                    )}
                                                                </span>
                                                            )}
                                                        </td>
                                                        <td className="p-5 text-[10px] font-black tracking-wider text-muted-foreground uppercase">
                                                            {item.unit}
                                                        </td>
                                                        <td className="p-5 text-sm font-bold tracking-tight text-foreground">
                                                            $
                                                            {item.price ||
                                                                '0.00'}
                                                        </td>
                                                        <td className="p-5 text-lg font-black tracking-tight text-primary">
                                                            $
                                                            {(
                                                                (parseFloat(
                                                                    item.price?.toString() ||
                                                                        '0',
                                                                ) || 0) *
                                                                item.current_stock
                                                            ).toFixed(2)}
                                                        </td>
                                                        <td className="p-5 text-right">
                                                            <div className="flex justify-end gap-2">
                                                                <button
                                                                    onClick={() =>
                                                                        handleConsume(
                                                                            item,
                                                                        )
                                                                    }
                                                                    className="flex size-8 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-all hover:border-rose-500 hover:bg-rose-500/20 hover:text-rose-500"
                                                                    title={t(
                                                                        'fitness.grocery.consumeOne',
                                                                    )}
                                                                >
                                                                    <span className="material-symbols-outlined text-lg">
                                                                        water_drop
                                                                    </span>
                                                                </button>
                                                                <button
                                                                    onClick={() =>
                                                                        handleEdit(
                                                                            item,
                                                                        )
                                                                    }
                                                                    className="rounded-lg p-2 text-muted-foreground opacity-40 transition-all group-hover:opacity-100 hover:bg-foreground/10 hover:text-foreground"
                                                                >
                                                                    <span className="material-symbols-outlined text-xl">
                                                                        edit
                                                                    </span>
                                                                </button>
                                                                <button
                                                                    onClick={() =>
                                                                        handleDelete(
                                                                            item,
                                                                        )
                                                                    }
                                                                    className="rounded-lg p-2 text-muted-foreground opacity-40 transition-all group-hover:opacity-100 hover:bg-rose-500/10 hover:text-rose-500"
                                                                >
                                                                    <span className="material-symbols-outlined text-xl">
                                                                        delete
                                                                    </span>
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))
                                            ) : (
                                                <tr>
                                                    <td
                                                        colSpan={8}
                                                        className="p-5 text-center text-foreground/50"
                                                    >
                                                        {t(
                                                            'fitness.grocery.noItems',
                                                        )}
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                                <div className="flex items-center justify-between border-t border-border bg-background/30 p-5">
                                    <span className="text-[10px] font-black tracking-[0.2em] text-muted-foreground uppercase">
                                        {t('fitness.grocery.showing', {
                                            shown: filteredItems.length,
                                            total: items.length,
                                        })}
                                    </span>
                                    <div className="flex gap-2">
                                        <button
                                            disabled
                                            className="min-h-[44px] rounded-lg px-4 py-2 text-[10px] font-black tracking-widest text-muted-foreground uppercase transition-all hover:bg-foreground/5 disabled:opacity-30"
                                        >
                                            {t('fitness.grocery.prev')}
                                        </button>
                                        <button className="min-h-[44px] rounded-lg bg-primary px-4 py-2 text-[10px] font-black tracking-widest text-primary-foreground uppercase shadow-lg">
                                            1
                                        </button>
                                        <button
                                            disabled
                                            className="min-h-[44px] rounded-lg px-4 py-2 text-[10px] font-black tracking-widest text-muted-foreground uppercase transition-all hover:bg-foreground/5 disabled:opacity-30"
                                        >
                                            {t('fitness.grocery.next')}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </section>
                    </>
                ) : (
                    <div className="grid gap-6 pb-20">
                        {Object.entries(history).length === 0 ? (
                            <div className="rounded-3xl border border-border bg-card p-12 text-center">
                                <span className="material-symbols-outlined mb-4 text-6xl text-muted-foreground/20">
                                    history
                                </span>
                                <p className="text-lg font-black tracking-widest text-muted-foreground uppercase">
                                    {t('fitness.grocery.noHistory')}
                                </p>
                            </div>
                        ) : (
                            Object.entries(history).map(([date, items]) => {
                                const total = items.reduce(
                                    (sum, item) =>
                                        sum +
                                        parseFloat(item.price) *
                                            parseFloat(item.quantity),
                                    0,
                                );
                                return (
                                    <div
                                        key={date}
                                        className="overflow-hidden rounded-3xl border border-border bg-card shadow-xl"
                                    >
                                        <div className="flex items-center justify-between border-b border-border bg-background/50 p-6">
                                            <div className="flex items-center gap-4">
                                                <div className="flex size-12 items-center justify-center rounded-xl border border-border bg-muted">
                                                    <span className="material-symbols-outlined text-foreground">
                                                        receipt_long
                                                    </span>
                                                </div>
                                                <div>
                                                    <p className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                                        {t(
                                                            'fitness.grocery.dateOfPurchase',
                                                        )}
                                                    </p>
                                                    <p className="text-xl font-bold text-foreground">
                                                        {new Date(
                                                            date,
                                                        ).toLocaleDateString(
                                                            dateLocale,
                                                            {
                                                                weekday: 'long',
                                                                year: 'numeric',
                                                                month: 'long',
                                                                day: 'numeric',
                                                                hour: '2-digit',
                                                                minute: '2-digit',
                                                            },
                                                        )}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <p className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                                    {t(
                                                        'fitness.grocery.totalSpent',
                                                    )}
                                                </p>
                                                <p className="text-3xl font-black tracking-tight text-primary">
                                                    ${total.toFixed(2)}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="p-6">
                                            <table className="w-full text-left">
                                                <thead className="bg-background/30">
                                                    <tr>
                                                        <th className="p-3 text-[10px] font-black tracking-[0.2em] text-muted-foreground uppercase">
                                                            {t(
                                                                'fitness.grocery.col.item',
                                                            )}
                                                        </th>
                                                        <th className="p-3 text-center text-[10px] font-black tracking-[0.2em] text-muted-foreground uppercase">
                                                            {t(
                                                                'fitness.grocery.col.qty',
                                                            )}
                                                        </th>
                                                        <th className="p-3 text-right text-[10px] font-black tracking-[0.2em] text-muted-foreground uppercase">
                                                            {t(
                                                                'fitness.grocery.col.price',
                                                            )}
                                                        </th>
                                                        <th className="p-3 text-right text-[10px] font-black tracking-[0.2em] text-muted-foreground uppercase">
                                                            {t(
                                                                'fitness.grocery.col.subtotal',
                                                            )}
                                                        </th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-border/50">
                                                    {items.map((item) => (
                                                        <tr
                                                            key={item.id}
                                                            className="hover:bg-white/[0.02]"
                                                        >
                                                            <td className="p-3 text-sm font-bold text-foreground">
                                                                {
                                                                    item
                                                                        .grocery_item
                                                                        .name
                                                                }
                                                            </td>
                                                            <td className="p-3 text-center text-sm font-bold text-foreground">
                                                                {item.quantity}
                                                            </td>
                                                            <td className="p-3 text-right text-xs font-bold text-muted-foreground">
                                                                $
                                                                {parseFloat(
                                                                    item.price,
                                                                ).toFixed(2)}
                                                            </td>
                                                            <td className="p-3 text-right text-sm font-black text-foreground">
                                                                $
                                                                {(
                                                                    parseFloat(
                                                                        item.price,
                                                                    ) *
                                                                    parseFloat(
                                                                        item.quantity,
                                                                    )
                                                                ).toFixed(2)}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                )}
            </div>
        </>
    );
}
