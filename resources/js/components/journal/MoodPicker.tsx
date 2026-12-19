import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import { cn } from '@/lib/utils';

export const MOODS = [
    { value: 1, labelKey: 'journal.mood.level1' },
    { value: 2, labelKey: 'journal.mood.level2' },
    { value: 3, labelKey: 'journal.mood.level3' },
    { value: 4, labelKey: 'journal.mood.level4' },
    { value: 5, labelKey: 'journal.mood.level5' },
] as const satisfies readonly { value: number; labelKey: TranslationKey }[];

export type MoodValue = (typeof MOODS)[number]['value'];

interface MoodPickerProps {
    value: number | null;
    onChange: (value: number | null) => void;
}

export default function MoodPicker({ value, onChange }: MoodPickerProps) {
    const { t } = useTranslation();

    return (
        <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label={t('journal.mood.ariaLabel')}
        >
            {MOODS.map((mood) => {
                const active = value === mood.value;

                return (
                    <button
                        key={mood.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onChange(active ? null : mood.value)}
                        className={cn(
                            'min-h-11 rounded-full border px-3 text-xs font-black tracking-widest uppercase transition-colors outline-none focus-visible:ring-3 focus-visible:ring-primary/40',
                            active
                                ? 'border-primary bg-primary/15 text-primary ring-2 ring-primary/40'
                                : 'border-border text-muted-foreground hover:border-primary/40 hover:text-foreground/90',
                        )}
                    >
                        {t(mood.labelKey)}
                    </button>
                );
            })}
        </div>
    );
}
