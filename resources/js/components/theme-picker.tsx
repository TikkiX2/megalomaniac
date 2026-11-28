import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { THEMES } from '@/themes/registry';
import { useTheme } from '@/themes/theme-provider';

export default function ThemePicker() {
    const { theme, setTheme } = useTheme();

    return (
        <div className="grid gap-4 sm:grid-cols-2">
            {THEMES.map((entry) => {
                const selected = theme === entry.id;

                return (
                    <button
                        key={entry.id}
                        type="button"
                        onClick={() => setTheme(entry.id)}
                        aria-pressed={selected}
                        className={cn(
                            'group rounded-xl border p-3 text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none',
                            selected
                                ? 'border-primary bg-primary/5 ring-2 ring-primary/30'
                                : 'border-border bg-card hover:border-primary/40',
                        )}
                    >
                        <div
                            className="h-24 overflow-hidden rounded-lg border border-border/60"
                            style={{ backgroundColor: entry.preview.background }}
                        >
                            <div className="flex h-full flex-col gap-1.5 p-3">
                                <div
                                    className="h-2 w-1/3 rounded-full"
                                    style={{
                                        backgroundColor: entry.preview.accent,
                                    }}
                                />
                                <div className="grid flex-1 grid-cols-3 gap-1.5">
                                    <div
                                        className="col-span-2 rounded-md"
                                        style={{
                                            backgroundColor: entry.preview.card,
                                        }}
                                    />
                                    <div
                                        className="rounded-md opacity-70"
                                        style={{
                                            backgroundColor: entry.preview.card,
                                        }}
                                    />
                                    <div
                                        className="col-span-3 rounded-md opacity-50"
                                        style={{
                                            backgroundColor: entry.preview.card,
                                        }}
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-foreground">
                                {entry.label}
                            </span>
                            {selected && (
                                <Check className="h-4 w-4 text-primary" />
                            )}
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                            {entry.description}
                        </p>
                    </button>
                );
            })}
        </div>
    );
}
