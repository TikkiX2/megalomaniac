import { X, Lightbulb, Dumbbell, ShoppingCart, DollarSign } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import { cn } from '@/lib/utils';

interface Suggestion {
    id: number;
    type: string;
    title: string;
    content: string;
    data: { action_url?: string } | null;
}

const typeConfig: Record<
    string,
    {
        labelKey: TranslationKey;
        icon: React.ElementType;
        variant: 'default' | 'secondary' | 'destructive' | 'outline';
    }
> = {
    workout_reminder: {
        labelKey: 'ai.suggestion.type.workoutReminder',
        icon: Dumbbell,
        variant: 'destructive',
    },
    workout_frequency: {
        labelKey: 'ai.suggestion.type.workoutFrequency',
        icon: Dumbbell,
        variant: 'default',
    },
    low_stock: {
        labelKey: 'ai.suggestion.type.lowStock',
        icon: ShoppingCart,
        variant: 'secondary',
    },
    budget_alert: {
        labelKey: 'ai.suggestion.type.budgetAlert',
        icon: DollarSign,
        variant: 'outline',
    },
};

interface SuggestionCardProps {
    suggestion: Suggestion;
    onDismiss: (id: number) => void;
}

export function SuggestionCard({ suggestion, onDismiss }: SuggestionCardProps) {
    const { t } = useTranslation();
    const [dismissing, setDismissing] = useState(false);
    const config = typeConfig[suggestion.type] ?? {
        labelKey: null,
        icon: Lightbulb,
        variant: 'secondary' as const,
    };
    const Icon = config.icon;

    const handleDismiss = async () => {
        setDismissing(true);
        try {
            const res = await fetch(
                `/ai/suggestions/${suggestion.id}/dismiss`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Requested-With': 'XMLHttpRequest',
                        'X-XSRF-TOKEN': decodeURIComponent(
                            document.cookie
                                .split('; ')
                                .find((c) => c.startsWith('XSRF-TOKEN='))
                                ?.split('=')[1] ?? '',
                        ),
                    },
                },
            );
            if (res.ok) {
                onDismiss(suggestion.id);
            }
        } catch {
            setDismissing(false);
        }
    };

    return (
        <div
            className={cn(
                'relative rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/30',
            )}
        >
            <Button
                variant="ghost"
                size="icon"
                onClick={handleDismiss}
                disabled={dismissing}
                className="absolute top-2 right-2 h-6 w-6 text-muted-foreground hover:text-foreground"
            >
                <X className="h-3.5 w-3.5" />
            </Button>

            <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10">
                    <Icon className="h-4 w-4 text-primary" />
                </div>
                <div className="min-w-0 flex-1 pr-6">
                    <div className="mb-1 flex items-center gap-2">
                        <Badge variant={config.variant} className="text-[10px]">
                            {config.labelKey
                                ? t(config.labelKey)
                                : suggestion.type}
                        </Badge>
                    </div>
                    <h4 className="mb-1 text-sm font-semibold text-foreground">
                        {suggestion.title}
                    </h4>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                        {suggestion.content}
                    </p>
                </div>
            </div>
        </div>
    );
}
