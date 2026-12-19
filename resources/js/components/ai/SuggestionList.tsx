import { Loader2 } from 'lucide-react';
import { useState, useEffect } from 'react';
import { SuggestionCard } from '@/components/ai/SuggestionCard';
import { useTranslation } from '@/lib/i18n';

interface Suggestion {
    id: number;
    type: string;
    title: string;
    content: string;
    data: { action_url?: string } | null;
}

interface SuggestionListProps {
    className?: string;
}

export function SuggestionList({ className }: SuggestionListProps) {
    const { t } = useTranslation();
    const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetch('/ai/suggestions')
            .then((res) => (res.ok ? res.json() : []))
            .then((data) => setSuggestions(data))
            .catch(() => {})
            .finally(() => setLoading(false));
    }, []);

    const handleDismiss = (id: number) => {
        setSuggestions((prev) => prev.filter((s) => s.id !== id));
    };

    if (loading) {
        return (
            <div className="rounded-2xl border border-border bg-card p-6 shadow-lg">
                <div className="mb-4 flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                        <span className="material-symbols-outlined text-[20px]">
                            lightbulb
                        </span>
                    </span>
                    <h3 className="text-sm font-black tracking-widest text-foreground uppercase">
                        {t('ai.suggestions.title')}
                    </h3>
                </div>
                <div className="flex items-center justify-center gap-3 py-4">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    <span className="text-xs font-bold text-muted-foreground">
                        {t('ai.suggestions.loading')}
                    </span>
                </div>
            </div>
        );
    }

    if (suggestions.length === 0) {
        return null;
    }

    return (
        <div className={className}>
            <div className="mb-4 flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                    <span className="material-symbols-outlined text-[20px]">
                        lightbulb
                    </span>
                </span>
                <div>
                    <h3 className="text-sm font-black tracking-widest text-foreground uppercase">
                        {t('ai.suggestions.title')}
                    </h3>
                    <p className="text-[11px] font-bold text-muted-foreground">
                        {t(
                            suggestions.length === 1
                                ? 'ai.suggestions.activeOne'
                                : 'ai.suggestions.activeOther',
                            { count: suggestions.length },
                        )}
                    </p>
                </div>
            </div>
            <div className="flex flex-col gap-3">
                {suggestions.map((s) => (
                    <SuggestionCard
                        key={s.id}
                        suggestion={s}
                        onDismiss={handleDismiss}
                    />
                ))}
            </div>
        </div>
    );
}
