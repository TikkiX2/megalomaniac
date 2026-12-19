import { Head, Link } from '@inertiajs/react';
import { useTranslation } from '@/lib/i18n';
import type { CreditCard } from '@/types/finance';
import finance from '@/routes/finance';

interface Props {
    creditCards: CreditCard[];
}

export default function CreditCardsIndex({ creditCards }: Props) {
    const { t } = useTranslation();

    return (
        <>
            <Head title={t('finance.creditCards.metaTitle')} />
            <div className="mx-auto flex w-full max-w-7xl animate-in flex-col gap-8 p-6 duration-700 fade-in lg:p-8">
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                    <div>
                        <h2 className="text-3xl font-black tracking-tight text-foreground lg:text-4xl">
                            {t('finance.creditCards.title')}
                        </h2>
                        <p className="mt-1 text-base font-medium text-sky-300">
                            {t('finance.creditCards.description')}
                        </p>
                    </div>
                    <div className="flex gap-3">
                        <Link
                            href={finance.creditCards.create().url}
                            className="glow-primary-lg flex items-center gap-2 rounded-lg bg-primary px-5 py-2 text-sm font-black text-primary-foreground transition hover:bg-primary/90 active:scale-95"
                        >
                            <span
                                className="material-symbols-outlined font-bold"
                                style={{ fontSize: '20px' }}
                            >
                                add_card
                            </span>
                            {t('finance.creditCards.add')}
                        </Link>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {creditCards.length > 0 ? (
                        creditCards.map((card) => (
                            <div
                                key={card.id}
                                className="group relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-card to-background p-8 shadow-xl"
                            >
                                <div className="absolute -top-20 -right-20 h-64 w-64 rounded-full bg-primary/5 blur-3xl transition-colors duration-500 group-hover:bg-primary/10"></div>

                                <div className="relative z-10 flex h-full flex-col">
                                    <div className="mb-8 flex items-start justify-between">
                                        <div className="flex h-12 w-16 items-center justify-center rounded-lg border border-foreground/10 bg-foreground/5">
                                            <div className="h-8 w-10 rounded bg-muted opacity-50"></div>
                                        </div>
                                        <div className="flex flex-col text-right">
                                            <span className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                                {card.is_mine
                                                    ? t(
                                                          'finance.creditCards.personal',
                                                      )
                                                    : t(
                                                          'finance.creditCards.external',
                                                      )}
                                            </span>
                                            {card.owner && (
                                                <span className="text-xs font-bold text-foreground italic">
                                                    {card.owner.name}
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    <h3 className="mb-2 text-xl font-black text-foreground">
                                        {card.name}
                                    </h3>
                                    <div className="mb-8 flex items-center gap-3">
                                        <span className="text-lg font-bold tracking-widest text-muted-foreground">
                                            **** **** ****
                                        </span>
                                        <span className="text-lg font-black tracking-widest text-foreground">
                                            {card.last_four_digits || '0000'}
                                        </span>
                                    </div>

                                    <div className="mt-auto grid grid-cols-2 gap-4 border-t border-border/30 pt-4">
                                        <div className="flex flex-col">
                                            <span className="text-[8px] font-black tracking-widest text-muted-foreground uppercase">
                                                {t(
                                                    'finance.creditCards.interestRate',
                                                )}
                                            </span>
                                            <span className="text-sm font-black text-foreground">
                                                {card.interest_rate}%
                                            </span>
                                        </div>
                                        <div className="flex flex-col">
                                            <span className="text-[8px] font-black tracking-widest text-muted-foreground uppercase">
                                                {t('finance.creditCards.tax')}
                                            </span>
                                            <span className="text-sm font-black text-foreground">
                                                {card.tax_percentage}%
                                            </span>
                                        </div>
                                    </div>

                                    <div className="mt-6 flex justify-end gap-2">
                                        <Link
                                            href={
                                                finance.creditCards.edit(
                                                    card.id,
                                                ).url
                                            }
                                            className="rounded-lg p-2 text-muted-foreground transition-all hover:bg-foreground/5 hover:text-foreground"
                                        >
                                            <span className="material-symbols-outlined text-[20px]">
                                                edit
                                            </span>
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        ))
                    ) : (
                        <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border py-12 text-muted-foreground md:col-span-2 lg:col-span-3">
                            <span className="material-symbols-outlined mb-2 text-4xl">
                                credit_card_off
                            </span>
                            <p className="text-sm font-bold tracking-widest uppercase">
                                {t('finance.creditCards.empty')}
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </>
    );
}
