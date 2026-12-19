import { Heart, Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useTranslation } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type {
    MediaCounts,
    MediaFilters,
    MediaOption,
    MediaStatusValue,
    MediaTagOption,
    MediaViewMode,
} from '@/types/media';
import { viewModes } from './shared';

interface MediaToolbarProps {
    filters: MediaFilters;
    statuses: MediaOption<MediaStatusValue>[];
    /** Tags of the library, each with the entries behind it. */
    tags: MediaTagOption[];
    counts: MediaCounts;
    search: string;
    view: MediaViewMode;
    onSearchChange: (value: string) => void;
    onViewChange: (view: MediaViewMode) => void;
    onStatusChange: (status: MediaStatusValue | null) => void;
    onFavoriteChange: (favorite: boolean) => void;
    onTagChange: (tag: number | null) => void;
}

/**
 * Status chips, the debounced search box, the tag filter and the four view
 * buttons.
 *
 * The search input is local state owned by the page: this component only
 * reports every keystroke and the 300 ms debounce lives in the page.
 */
export default function MediaToolbar({
    filters,
    statuses,
    tags,
    counts,
    search,
    view,
    onSearchChange,
    onViewChange,
    onStatusChange,
    onFavoriteChange,
    onTagChange,
}: MediaToolbarProps) {
    const { t } = useTranslation();

    return (
        <div className="space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                    <div className="relative w-full sm:max-w-xs">
                        <label htmlFor="media-search" className="sr-only">
                            {t('media.toolbar.searchLabel')}
                        </label>
                        <Search
                            aria-hidden
                            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                        />
                        <Input
                            id="media-search"
                            type="search"
                            value={search}
                            onChange={(event) =>
                                onSearchChange(event.target.value)
                            }
                            placeholder={t('media.toolbar.searchPlaceholder')}
                            aria-describedby="media-search-hint"
                            className="h-9 border-border bg-card pr-9 pl-9 text-sm placeholder:text-muted-foreground/70 [&::-webkit-search-cancel-button]:hidden"
                        />
                        <span id="media-search-hint" className="sr-only">
                            {t('media.toolbar.searchHint')}
                        </span>
                        {search !== '' && (
                            <button
                                type="button"
                                onClick={() => onSearchChange('')}
                                aria-label={t('media.search.clear')}
                                className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-1 text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
                            >
                                <X aria-hidden className="h-3.5 w-3.5" />
                            </button>
                        )}
                    </div>

                    {/* Tags only exist once an entry carries one: without
                        options the filter has nothing to offer. */}
                    {tags.length > 0 && (
                        <Select
                            value={
                                filters.tag === null
                                    ? 'all'
                                    : String(filters.tag)
                            }
                            onValueChange={(value) =>
                                onTagChange(
                                    value === 'all' ? null : Number(value),
                                )
                            }
                        >
                            <SelectTrigger
                                aria-label={t('media.toolbar.filterTag')}
                                className="h-9 w-full border-border bg-card text-sm sm:w-52"
                            >
                                <SelectValue
                                    placeholder={t('media.toolbar.allTags')}
                                />
                            </SelectTrigger>
                            <SelectContent className="border-border">
                                <SelectItem value="all">
                                    {t('media.toolbar.allTags')}
                                </SelectItem>
                                {tags.map((tag) => (
                                    <SelectItem
                                        key={tag.id}
                                        value={String(tag.id)}
                                    >
                                        {tag.name} ({tag.count})
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    )}
                </div>

                <div
                    role="group"
                    aria-label={t('media.toolbar.changeView')}
                    className="flex items-center gap-1 self-start rounded-lg border border-border bg-card p-1 sm:self-auto"
                >
                    {viewModes.map((mode) => {
                        const Icon = mode.icon;
                        const active = view === mode.value;
                        const label = t(mode.labelKey);

                        return (
                            <button
                                key={mode.value}
                                type="button"
                                onClick={() => onViewChange(mode.value)}
                                aria-pressed={active}
                                aria-label={t('media.toolbar.viewAria', {
                                    view: label,
                                })}
                                title={label}
                                className={cn(
                                    'inline-flex h-7 w-8 items-center justify-center rounded-md transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none',
                                    active
                                        ? 'bg-primary text-primary-foreground'
                                        : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                                )}
                            >
                                <Icon aria-hidden className="h-4 w-4" />
                            </button>
                        );
                    })}
                </div>
            </div>

            <div
                role="group"
                aria-label={t('media.toolbar.filterStatus')}
                className="flex [scrollbar-width:none] gap-2 overflow-x-auto pb-1 [&::-webkit-scrollbar]:hidden"
            >
                <Chip
                    active={filters.status === null}
                    label={t('media.toolbar.allStatuses')}
                    count={counts.total}
                    onClick={() => onStatusChange(null)}
                />

                {statuses.map((status) => (
                    <Chip
                        key={status.value}
                        active={filters.status === status.value}
                        label={status.label}
                        count={counts.by_status[status.value] ?? 0}
                        onClick={() => onStatusChange(status.value)}
                    />
                ))}

                <button
                    type="button"
                    onClick={() => onFavoriteChange(!filters.favorite)}
                    aria-pressed={filters.favorite}
                    className={cn(
                        'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none',
                        filters.favorite
                            ? 'border-primary bg-primary/20 text-primary'
                            : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground',
                    )}
                >
                    <Heart
                        aria-hidden
                        className={cn(
                            'h-3.5 w-3.5',
                            filters.favorite && 'fill-primary',
                        )}
                    />
                    {t('media.toolbar.favorites')}
                </button>
            </div>
        </div>
    );
}

interface ChipProps {
    active: boolean;
    label: string;
    count: number;
    onClick: () => void;
}

function Chip({ active, label, count, onClick }: ChipProps) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-pressed={active}
            className={cn(
                'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none',
                active
                    ? 'border-primary bg-primary/20 text-primary'
                    : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground',
            )}
        >
            {label}
            <span className="rounded-full bg-background/50 px-1.5 text-[10px] font-black text-foreground/80">
                {count}
            </span>
        </button>
    );
}
