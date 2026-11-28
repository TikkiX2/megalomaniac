import { Head, Link, useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import finance from '@/routes/finance';

export default function CreditCardCreate() {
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
            <Head title="Add Credit Card" />
            <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 p-6 lg:p-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
                <div className="flex items-center gap-4">
                    <Link href={finance.creditCards.index().url} className="rounded-full p-2 hover:bg-foreground/5 text-muted-foreground transition-all">
                        <span className="material-symbols-outlined">arrow_back</span>
                    </Link>
                    <div>
                        <h2 className="text-3xl font-black tracking-tight text-foreground">Add Credit Card</h2>
                        <p className="text-sm font-medium text-muted-foreground">Configure your financial tools.</p>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="flex flex-col gap-6 rounded-2xl bg-card border border-border p-8 shadow-xl">
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                        <div className="flex flex-col gap-2 md:col-span-2">
                            <Label htmlFor="name" className="text-xs font-black uppercase tracking-widest text-muted-foreground">Card Name</Label>
                            <Input
                                id="name"
                                value={data.name}
                                onChange={e => setData('name', e.target.value)}
                                className="bg-background border-border text-foreground focus:ring-primary h-12"
                                placeholder="E.g. Visa Signature, BBVA Mastercard..."
                                required
                            />
                            {errors.name && <span className="text-xs font-bold text-rose-500">{errors.name}</span>}
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="last_four_digits" className="text-xs font-black uppercase tracking-widest text-muted-foreground">Last 4 Digits</Label>
                            <Input
                                id="last_four_digits"
                                maxLength={4}
                                value={data.last_four_digits}
                                onChange={e => setData('last_four_digits', e.target.value)}
                                className="bg-background border-border text-foreground focus:ring-primary h-12"
                                placeholder="1234"
                            />
                        </div>

                        <div className="flex items-center space-x-2 pt-6">
                            <Checkbox
                                id="is_mine"
                                checked={data.is_mine}
                                onCheckedChange={(checked) => setData('is_mine', checked as boolean)}
                            />
                            <Label htmlFor="is_mine" className="text-sm font-bold text-foreground cursor-pointer uppercase tracking-tight">Personal Card (Mine)</Label>
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="interest_rate" className="text-xs font-black uppercase tracking-widest text-muted-foreground">Interest Rate (%)</Label>
                            <Input
                                id="interest_rate"
                                type="number"
                                step="0.01"
                                value={data.interest_rate}
                                onChange={e => setData('interest_rate', e.target.value)}
                                className="bg-background border-border text-foreground focus:ring-primary h-12"
                            />
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="tax_percentage" className="text-xs font-black uppercase tracking-widest text-muted-foreground">Tax Percentage (%)</Label>
                            <Input
                                id="tax_percentage"
                                type="number"
                                step="0.01"
                                value={data.tax_percentage}
                                onChange={e => setData('tax_percentage', e.target.value)}
                                className="bg-background border-border text-foreground focus:ring-primary h-12"
                            />
                        </div>

                        <div className="flex flex-col gap-4 md:col-span-2 rounded-xl bg-background/50 p-4 border border-border/30">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center space-x-2">
                                    <Checkbox
                                        id="apply_interest"
                                        checked={data.apply_interest}
                                        onCheckedChange={(checked) => setData('apply_interest', checked as boolean)}
                                    />
                                    <Label htmlFor="apply_interest" className="text-xs font-bold text-foreground cursor-pointer uppercase tracking-tight">Apply Interest to Debts</Label>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <Checkbox
                                        id="apply_tax"
                                        checked={data.apply_tax}
                                        onCheckedChange={(checked) => setData('apply_tax', checked as boolean)}
                                    />
                                    <Label htmlFor="apply_tax" className="text-xs font-bold text-foreground cursor-pointer uppercase tracking-tight">Apply Tax to Debts</Label>
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-col gap-2 md:col-span-2">
                            <Label htmlFor="notes" className="text-xs font-black uppercase tracking-widest text-muted-foreground">Notes</Label>
                            <textarea
                                id="notes"
                                value={data.notes}
                                onChange={e => setData('notes', e.target.value)}
                                className="flex min-h-[80px] w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary"
                                placeholder="Extra info about this card..."
                            />
                        </div>
                    </div>

                    <Button
                        disabled={processing}
                        className="mt-4 bg-primary px-8 py-6 text-base font-black text-primary-foreground hover:bg-primary/90 glow-primary-lg"
                    >
                        {processing ? 'Processing...' : 'Save Card'}
                    </Button>
                </form>
            </div>
        </>
    );
}

