import { Check } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { THEMES } from '@/themes/registry';
import { useTheme } from '@/themes/theme-provider';
import type { ThemeDefinition } from '@/themes/types';

function ThemePreview({ entry }: { entry: ThemeDefinition }) {
    const { t } = useTranslation();

    if (entry.previewStyle === 'editorial') {
        return (
            <span
                className="flex h-full flex-col justify-center gap-2 px-4"
                style={{ backgroundColor: entry.preview.background }}
            >
                <span
                    className="font-serif text-2xl leading-none font-semibold tracking-tight"
                    style={{ color: '#1a1614' }}
                >
                    {t('settings.themes.preview.magazine')}
                </span>
                <span
                    className="block h-px w-full"
                    style={{ backgroundColor: '#1a1614' }}
                />
                <span
                    className="block h-px w-2/3"
                    style={{ backgroundColor: entry.preview.accent }}
                />
            </span>
        );
    }

    if (entry.previewStyle === 'w98') {
        return (
            <span
                className="flex h-full items-stretch"
                style={{ backgroundColor: entry.preview.background }}
            >
                <span
                    className="mt-3 ml-3 flex flex-1 flex-col border-2 border-white border-r-black border-b-black"
                    style={{ backgroundColor: entry.preview.card }}
                >
                    <span
                        className="block h-3"
                        style={{
                            background:
                                'linear-gradient(90deg, #000080 0%, #1084d0 100%)',
                        }}
                    />
                    <span className="flex flex-1 flex-col gap-1.5 p-2">
                        <span
                            className="block h-1.5 w-1/2"
                            style={{ backgroundColor: '#000080' }}
                        />
                        <span
                            className="block flex-1 border border-[#808080] bg-white"
                            aria-hidden="true"
                        />
                    </span>
                </span>
                <span className="mt-3 mr-1 flex w-5 flex-col justify-end pb-3">
                    <span className="block h-3 w-full bg-[#c0c0c0] shadow-[inset_1px_1px_0_#fff]" />
                </span>
            </span>
        );
    }

    if (entry.previewStyle === 'rack') {
        return (
            <span
                className="flex h-full flex-col gap-2 p-3"
                style={{
                    background:
                        'repeating-linear-gradient(90deg, rgba(255,255,255,0.03) 0 1px, transparent 1px 3px), #1a1a1c',
                }}
            >
                <span className="flex items-center gap-2">
                    <span
                        className="block size-2 rounded-full"
                        style={{
                            backgroundColor: entry.preview.accent,
                            boxShadow: '0 0 6px rgba(232,163,61,0.85)',
                        }}
                    />
                    <span
                        className="block h-1.5 w-16"
                        style={{ backgroundColor: '#ede6d8', opacity: 0.55 }}
                    />
                    <span
                        className="ml-auto block size-5 rounded-full border border-black/60"
                        style={{
                            background:
                                'radial-gradient(circle at 32% 28%, #55555d 0%, #303036 60%)',
                        }}
                    />
                </span>
                <span
                    className="block h-px w-full"
                    style={{ backgroundColor: '#3a3a3f' }}
                />
                <span className="flex gap-1.5">
                    <span
                        className="block h-4 flex-1"
                        style={{
                            backgroundColor: entry.preview.accent,
                            opacity: 0.85,
                        }}
                    />
                    <span
                        className="block h-4 flex-1"
                        style={{ backgroundColor: entry.preview.card }}
                    />
                    <span
                        className="block h-4 flex-1"
                        style={{ backgroundColor: entry.preview.card }}
                    />
                </span>
            </span>
        );
    }

    return (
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
    );
}

export default function ThemePicker() {
    const { t } = useTranslation();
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
                            style={{
                                backgroundColor: entry.preview.background,
                            }}
                        >
                            <ThemePreview entry={entry} />
                        </span>

                        <span className="mt-3 flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-foreground">
                                {t(entry.labelKey)}
                            </span>
                            {selected && (
                                <Check className="h-4 w-4 text-primary" />
                            )}
                        </span>
                        <span className="mt-1 block text-xs text-muted-foreground">
                            {t(entry.descriptionKey)}
                        </span>
                    </button>
                );
            })}
        </div>
    );
}
