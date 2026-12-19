import type { ReactNode } from 'react';
import { useTranslation } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { MediaCounts, MediaOption, MediaTypeValue } from '@/types/media';
import { typeIcon } from './shared';

interface MediaTabsProps {
    types: MediaOption<MediaTypeValue>[];
    counts: MediaCounts;
    value: MediaTypeValue | null;
    onChange: (type: MediaTypeValue | null) => void;
}

/**
 * Type tabs with whole-library counters. Counts ignore the active filters on
 * the server, so a tab never changes its number while filtering.
 */
export default function MediaTabs({
    types,
    counts,
    value,
    onChange,
}: MediaTabsProps) {
    const { t } = useTranslation();

    return (
        <div
            role="group"
            aria-label={t('media.tabs.filterType')}
            className="flex [scrollbar-width:none] gap-2 overflow-x-auto pb-1 [&::-webkit-scrollbar]:hidden"
        >
            <TabButton
                active={value === null}
                label={t('media.tabs.all')}
                count={counts.total}
                onClick={() => onChange(null)}
            />

            {types.map((type) => {
                const Icon = typeIcon[type.value];

                return (
                    <TabButton
                        key={type.value}
                        active={value === type.value}
                        label={type.label}
                        count={counts.by_type[type.value] ?? 0}
                        icon={<Icon aria-hidden className="h-3.5 w-3.5" />}
                        onClick={() => onChange(type.value)}
                    />
                );
            })}
        </div>
    );
}

interface TabButtonProps {
    active: boolean;
    label: string;
    count: number;
    icon?: ReactNode;
    onClick: () => void;
}

function TabButton({ active, label, count, icon, onClick }: TabButtonProps) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-pressed={active}
            className={cn(
                'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none',
                active
                    ? 'glow-primary border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground',
            )}
        >
            {icon}
            {label}
            <span
                className={cn(
                    'rounded-full px-1.5 text-[10px] font-black',
                    active
                        ? 'bg-background text-foreground'
                        : 'bg-muted text-foreground/80',
                )}
            >
                {count}
            </span>
        </button>
    );
}
