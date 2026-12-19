import { Head, useForm, Link, router } from '@inertiajs/react';
import {
    Plus,
    Trash,
    ArrowLeft,
    Save,
    Calculator,
    Calendar as CalendarIcon,
    Sparkles,
    Loader2,
} from 'lucide-react';
import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    CardFooter,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { csrfHeaders } from '@/lib/csrf';
import { useTranslation } from '@/lib/i18n';
import freelance from '@/routes/freelance';

interface QuoteFormProps {
    quote?: any;
    clients: any[];
    projects: any[];
    currencies: any[];
}

export default function QuoteForm({
    quote,
    clients,
    projects,
    currencies,
}: QuoteFormProps) {
    const { t, locale } = useTranslation();
    const dateLocale = locale === 'en' ? 'en-US' : 'es-ES';
    const isEditing = !!quote;
    const [aiLoading, setAiLoading] = useState(false);
    const [aiError, setAiError] = useState<string | null>(null);

    const { data, setData, post, put, processing, errors } = useForm({
        client_id: quote?.client_id || '',
        project_id: quote?.project_id || '',
        currency_id:
            quote?.currency_id ||
            (currencies.length > 0 ? currencies[0].id : ''),
        quote_number:
            quote?.quote_number ||
            `COT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
        status: quote?.status || 'draft',
        issue_date: quote?.issue_date || new Date().toISOString().split('T')[0],
        expiry_date: quote?.expiry_date || '',
        notes: quote?.notes || '',
        items: quote?.items || [
            {
                description: '',
                hours: 1,
                hourly_rate: 0,
                subtotal: 0,
                order: 1,
            },
        ],
        total_amount: quote?.total_amount || 0,
    });

    const addItem = () => {
        setData('items', [
            ...data.items,
            {
                description: '',
                hours: 1,
                hourly_rate: 0,
                subtotal: 0,
                order: data.items.length + 1,
            },
        ]);
    };

    const removeItem = (index: number) => {
        const newItems = [...data.items];
        newItems.splice(index, 1);
        setData('items', newItems);
    };

    const updateItem = (index: number, field: string, value: any) => {
        const newItems = [...data.items];
        newItems[index] = { ...newItems[index], [field]: value };

        if (field === 'hours' || field === 'hourly_rate') {
            newItems[index].subtotal =
                (newItems[index].hours || 0) *
                (newItems[index].hourly_rate || 0);
        }

        setData('items', newItems);
    };

    useEffect(() => {
        const total = data.items.reduce(
            (sum: number, item: any) => sum + (Number(item.subtotal) || 0),
            0,
        );
        setData('total_amount', total);
    }, [data.items]);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (isEditing) {
            put(freelance.quotes.update(quote.id).url);
        } else {
            post(freelance.quotes.store().url);
        }
    };

    const handleAiAssist = async () => {
        setAiLoading(true);
        setAiError(null);

        const clientName =
            clients.find((c) => c.id.toString() === data.client_id.toString())
                ?.name || '';
        const projectDescription =
            data.items
                .map((item: any) => item.description)
                .filter(Boolean)
                .join(', ') || 'General project work';

        try {
            const response = await fetch('/ai/generate-quote', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...csrfHeaders(),
                },
                body: JSON.stringify({
                    client_name: clientName,
                    project_description: projectDescription,
                    project_type: '',
                }),
            });

            if (!response.ok) {
                throw new Error('Failed to get AI suggestions');
            }

            const result = await response.json();

            if (result.suggestion) {
                if (
                    result.suggestion.items &&
                    Array.isArray(result.suggestion.items)
                ) {
                    const newItems = result.suggestion.items.map(
                        (item: any, index: number) => ({
                            description: item.description || '',
                            hours: item.hours || 1,
                            hourly_rate: item.hourly_rate || 0,
                            subtotal:
                                (item.hours || 1) * (item.hourly_rate || 0),
                            order: index + 1,
                        }),
                    );
                    setData('items', newItems);
                }
                if (result.suggestion.summary) {
                    setData('notes', result.suggestion.summary);
                }
            } else if (result.message) {
                setAiError(result.message);
            }
        } catch (err) {
            setAiError(t('freelance.quotes.form.aiUnavailable'));
        } finally {
            setAiLoading(false);
        }
    };

    return (
        <>
            <Head
                title={
                    isEditing
                        ? t('freelance.quotes.form.editTitle')
                        : t('freelance.quotes.new')
                }
            />

            <div className="mx-auto flex h-full w-full max-w-4xl animate-in flex-col gap-6 p-4 pb-20 duration-700 fade-in md:p-6">
                <div className="flex items-center gap-4">
                    <Button
                        variant="outline"
                        size="icon"
                        asChild
                        className="border-border bg-card text-muted-foreground hover:bg-foreground/5"
                    >
                        <Link href={freelance.quotes.index().url}>
                            <ArrowLeft className="h-4 w-4" />
                        </Link>
                    </Button>
                    <h1 className="text-2xl font-bold tracking-tight text-foreground">
                        {isEditing
                            ? t('freelance.quotes.form.editHeading', {
                                  number: quote.quote_number,
                              })
                            : t('freelance.quotes.new')}
                    </h1>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={handleAiAssist}
                        disabled={aiLoading}
                        className="ml-auto border-border bg-card font-bold text-muted-foreground hover:bg-foreground/5"
                    >
                        {aiLoading ? (
                            <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                {t('freelance.quotes.form.generating')}
                            </>
                        ) : (
                            <>
                                <Sparkles className="mr-2 h-4 w-4" />
                                {t('freelance.quotes.form.aiAssist')}
                            </>
                        )}
                    </Button>
                </div>
                {aiError && (
                    <div className="rounded-lg border border-orange-500/20 bg-orange-500/10 p-3 text-sm text-orange-400">
                        {aiError}
                    </div>
                )}

                <form onSubmit={submit} className="space-y-6">
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                        <Card className="border-border bg-card text-foreground md:col-span-2">
                            <CardHeader>
                                <CardTitle className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                                    {t('freelance.quotes.form.itemsTitle')}
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                {data.items.map((item: any, index: number) => (
                                    <div
                                        key={index}
                                        className="space-y-3 rounded-lg border border-border bg-background p-4"
                                    >
                                        <div className="flex items-center justify-between">
                                            <span className="text-[10px] font-black text-muted-foreground uppercase">
                                                {t(
                                                    'freelance.quotes.form.item',
                                                    { number: index + 1 },
                                                )}
                                            </span>
                                            {data.items.length > 1 && (
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-6 w-6 text-rose-400 hover:bg-rose-500/10"
                                                    onClick={() =>
                                                        removeItem(index)
                                                    }
                                                >
                                                    <Trash className="h-3.5 w-3.5" />
                                                </Button>
                                            )}
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-bold text-foreground/60 uppercase">
                                                {t(
                                                    'freelance.quotes.form.description',
                                                )}
                                            </Label>
                                            <Input
                                                value={item.description}
                                                onChange={(e) =>
                                                    updateItem(
                                                        index,
                                                        'description',
                                                        e.target.value,
                                                    )
                                                }
                                                className="border-border bg-card"
                                                placeholder={t(
                                                    'freelance.quotes.form.descriptionPlaceholder',
                                                )}
                                            />
                                        </div>
                                        <div className="grid grid-cols-3 gap-4">
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-bold text-foreground/60 uppercase">
                                                    {t(
                                                        'freelance.quotes.form.hours',
                                                    )}
                                                </Label>
                                                <Input
                                                    type="number"
                                                    value={item.hours}
                                                    onChange={(e) =>
                                                        updateItem(
                                                            index,
                                                            'hours',
                                                            parseFloat(
                                                                e.target.value,
                                                            ),
                                                        )
                                                    }
                                                    className="border-border bg-card"
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-bold text-foreground/60 uppercase">
                                                    {t(
                                                        'freelance.quotes.form.hourlyRate',
                                                    )}
                                                </Label>
                                                <Input
                                                    type="number"
                                                    value={item.hourly_rate}
                                                    onChange={(e) =>
                                                        updateItem(
                                                            index,
                                                            'hourly_rate',
                                                            parseFloat(
                                                                e.target.value,
                                                            ),
                                                        )
                                                    }
                                                    className="border-border bg-card"
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-bold text-muted-foreground uppercase">
                                                    {t(
                                                        'freelance.quotes.form.subtotal',
                                                    )}
                                                </Label>
                                                <div className="flex h-10 items-center rounded-md border border-border bg-card px-3 font-bold text-primary">
                                                    $
                                                    {Number(
                                                        item.subtotal,
                                                    ).toLocaleString(
                                                        dateLocale,
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="w-full border-dashed border-border text-muted-foreground hover:bg-foreground/5"
                                    onClick={addItem}
                                >
                                    <Plus className="mr-2 h-4 w-4" />{' '}
                                    {t('freelance.quotes.form.addItem')}
                                </Button>
                            </CardContent>
                        </Card>

                        <div className="space-y-6">
                            <Card className="border-border bg-card text-foreground">
                                <CardHeader>
                                    <CardTitle className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                                        {t('freelance.quotes.form.info')}
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="space-y-2">
                                        <Label className="text-foreground/80">
                                            {t(
                                                'freelance.quotes.form.clientLabel',
                                            )}
                                        </Label>
                                        <Select
                                            value={data.client_id.toString()}
                                            onValueChange={(v) =>
                                                setData('client_id', v)
                                            }
                                        >
                                            <SelectTrigger className="border-border bg-background">
                                                <SelectValue
                                                    placeholder={t(
                                                        'freelance.quotes.form.selectClient',
                                                    )}
                                                />
                                            </SelectTrigger>
                                            <SelectContent className="border-border bg-card text-foreground">
                                                {clients.map((c) => (
                                                    <SelectItem
                                                        key={c.id}
                                                        value={c.id.toString()}
                                                    >
                                                        {c.name}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        {errors.client_id && (
                                            <p className="text-xs text-rose-400">
                                                {errors.client_id}
                                            </p>
                                        )}
                                    </div>

                                    <div className="space-y-2">
                                        <Label className="text-foreground/80">
                                            {t(
                                                'freelance.quotes.form.currencyLabel',
                                            )}
                                        </Label>
                                        <Select
                                            value={data.currency_id.toString()}
                                            onValueChange={(v) =>
                                                setData('currency_id', v)
                                            }
                                        >
                                            <SelectTrigger className="border-border bg-background">
                                                <SelectValue
                                                    placeholder={t(
                                                        'freelance.quotes.form.currencyPlaceholder',
                                                    )}
                                                />
                                            </SelectTrigger>
                                            <SelectContent className="border-border bg-card text-foreground">
                                                {currencies.map((c) => (
                                                    <SelectItem
                                                        key={c.id}
                                                        value={c.id.toString()}
                                                    >
                                                        {c.code} ({c.symbol})
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    <div className="space-y-2">
                                        <Label className="text-foreground/80">
                                            {t(
                                                'freelance.quotes.form.quoteNumber',
                                            )}
                                        </Label>
                                        <Input
                                            value={data.quote_number}
                                            onChange={(e) =>
                                                setData(
                                                    'quote_number',
                                                    e.target.value,
                                                )
                                            }
                                            className="border-border bg-background"
                                        />
                                    </div>

                                    <div className="grid grid-cols-1 gap-4">
                                        <div className="space-y-2">
                                            <Label className="text-foreground/80">
                                                {t(
                                                    'freelance.quotes.form.issueDate',
                                                )}
                                            </Label>
                                            <Input
                                                type="date"
                                                value={data.issue_date}
                                                onChange={(e) =>
                                                    setData(
                                                        'issue_date',
                                                        e.target.value,
                                                    )
                                                }
                                                className="border-border bg-background"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-foreground/80">
                                                {t(
                                                    'freelance.quotes.form.expiryDate',
                                                )}
                                            </Label>
                                            <Input
                                                type="date"
                                                value={data.expiry_date}
                                                onChange={(e) =>
                                                    setData(
                                                        'expiry_date',
                                                        e.target.value,
                                                    )
                                                }
                                                className="border-border bg-background"
                                            />
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card className="glow-primary-lg border-primary/20 bg-background text-foreground">
                                <CardContent className="p-6">
                                    <div className="flex flex-col gap-2">
                                        <span className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                            {t(
                                                'freelance.common.totalBudgeted',
                                            )}
                                        </span>
                                        <div className="text-3xl font-black text-primary">
                                            {currencies.find(
                                                (c) =>
                                                    c.id.toString() ===
                                                    data.currency_id.toString(),
                                            )?.symbol || '$'}{' '}
                                            {data.total_amount.toLocaleString(
                                                dateLocale,
                                            )}
                                        </div>
                                    </div>
                                    <Button
                                        type="submit"
                                        disabled={processing}
                                        className="glow-primary mt-6 w-full bg-primary font-black tracking-widest text-primary-foreground uppercase"
                                    >
                                        <Save className="mr-2 h-4 w-4" />
                                        {isEditing
                                            ? t('freelance.quotes.form.update')
                                            : t('common.save')}
                                    </Button>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </form>
            </div>
        </>
    );
}
