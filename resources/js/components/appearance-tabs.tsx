import type { LucideIcon } from 'lucide-react';
import { Monitor, Moon, Sun } from 'lucide-react';
import type { HTMLAttributes } from 'react';
import type { Appearance } from '@/hooks/use-appearance';
import { useAppearance } from '@/hooks/use-appearance';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import { cn } from '@/lib/utils';

export default function AppearanceToggleTab({
    className = '',
    ...props
}: HTMLAttributes<HTMLDivElement>) {
    const { t } = useTranslation();
    const { appearance, updateAppearance } = useAppearance();

    const tabs: {
        value: Appearance;
        icon: LucideIcon;
        labelKey: TranslationKey;
    }[] = [
        { value: 'light', icon: Sun, labelKey: 'settings.appearance.light' },
        { value: 'dark', icon: Moon, labelKey: 'settings.appearance.dark' },
        {
            value: 'system',
            icon: Monitor,
            labelKey: 'settings.appearance.system',
        },
    ];

    return (
        <div
            className={cn(
                'inline-flex gap-1 rounded-lg border border-border bg-card p-1',
                className,
            )}
            {...props}
        >
            {tabs.map(({ value, icon: Icon, labelKey }) => (
                <button
                    key={value}
                    onClick={() => updateAppearance(value)}
                    className={cn(
                        'flex items-center rounded-md px-3.5 py-1.5 text-sm font-bold transition-colors',
                        appearance === value
                            ? 'glow-primary bg-primary text-primary-foreground'
                            : 'text-muted-foreground hover:bg-background hover:text-foreground',
                    )}
                >
                    <Icon className="-ml-1 h-4 w-4" />
                    <span className="ml-1.5 text-sm">{t(labelKey)}</span>
                </button>
            ))}
        </div>
    );
}
