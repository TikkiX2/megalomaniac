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
                        data-theme-picker
                        onClick={() => setTheme(entry.id)}
                        aria-pressed={selected}
                        className={cn(
                            'group rounded-xl border p-3 text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none',
                            selected
                                ? 'border-primary bg-primary/5 ring-2 ring-primary/30'
                                : 'border-border bg-card hover:border-primary/40',
                        )}
                    >
                        <span
                            className="block h-24 overflow-hidden rounded-lg border border-border/60"
                            style={{ backgroundColor: entry.preview.background }}
                        >
                            <span className="flex h-full flex-col gap-1.5 p-3">
                                <span
                                    className="block h-2 w-1/3 rounded-full"
                                    style={{
                                        backgroundColor: entry.preview.accent,
                                    }}
                                />
                                <span className="grid flex-1 grid-cols-3 gap-1.5">
                                    <span
                                        className="col-span-2 block rounded-md"
                                        style={{
                                            backgroundColor: entry.preview.card,
                                        }}
                                    />
                                    <span
                                        className="block rounded-md opacity-70"
                                        style={{
                                            backgroundColor: entry.preview.card,
                                        }}
                                    />
                                    <span
                                        className="col-span-3 block rounded-md opacity-50"
                                        style={{
                                            backgroundColor: entry.preview.card,
                                        }}
                                    />
                                </span>
                            </span>
                        </span>

                        <span className="mt-3 flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-foreground">
                                {entry.label}
                            </span>
                            {selected && (
                                <Check className="h-4 w-4 text-primary" />
                            )}
                        </span>
                        <span className="mt-1 block text-xs text-muted-foreground">
                            {entry.description}
                        </span>
                    </button>
                );
            })}
        </div>
    );
}
