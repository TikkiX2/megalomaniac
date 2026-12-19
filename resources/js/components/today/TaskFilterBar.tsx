import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import type { ActiveFilters, FilterOption } from '@/types/today';

/** Radix Select no acepta `value=""`; '__todos__' es el sentinel de "sin filtro" (imposible como etiqueta literal). */
const ALL = '__todos__';

const PRIORITIES: { value: string; labelKey: TranslationKey }[] = [
    { value: 'Low', labelKey: 'today.priority.low' },
    { value: 'Normal', labelKey: 'today.priority.normal' },
    { value: 'High', labelKey: 'today.priority.high' },
    { value: 'Urgent', labelKey: 'today.priority.urgent' },
];

const STATUSES: { value: string; labelKey: TranslationKey }[] = [
    { value: 'Pending', labelKey: 'today.status.pending' },
    { value: 'In Progress', labelKey: 'today.status.inProgress' },
];

const TYPES: { value: string; labelKey: TranslationKey }[] = [
    { value: 'personal', labelKey: 'today.type.personal' },
    { value: 'freelance', labelKey: 'today.type.freelance' },
];

export interface TaskFilterBarProps {
    filters: ActiveFilters;
    projects: FilterOption[];
    tags: string[];
    onChange: (next: ActiveFilters) => void;
    onClear: () => void;
}

export default function TaskFilterBar({
    filters,
    projects,
    tags,
    onChange,
    onClear,
}: TaskFilterBarProps) {
    const { t } = useTranslation();
    const hasActiveFilters =
        filters.project_id !== undefined ||
        !!filters.priority ||
        !!filters.status ||
        !!filters.tag ||
        !!filters.type;

    return (
        <div className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1">
                <span className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                    {t('today.filter.project')}
                </span>
                <Select
                    value={
                        filters.project_id !== undefined
                            ? String(filters.project_id)
                            : ALL
                    }
                    onValueChange={(v) =>
                        onChange({
                            ...filters,
                            project_id: v === ALL ? undefined : Number(v),
                        })
                    }
                >
                    <SelectTrigger
                        className="h-9 w-44 border-border bg-card"
                        aria-label={t('today.filter.byProject')}
                    >
                        <SelectValue placeholder={t('today.filter.project')} />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value={ALL}>
                            {t('today.filter.all')}
                        </SelectItem>
                        {projects.map((project) => (
                            <SelectItem
                                key={project.id}
                                value={String(project.id)}
                            >
                                {project.name}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>

            <div className="flex flex-col gap-1">
                <span className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                    {t('today.filter.priority')}
                </span>
                <Select
                    value={filters.priority ?? ALL}
                    onValueChange={(v) =>
                        onChange({
                            ...filters,
                            priority: v === ALL ? undefined : v,
                        })
                    }
                >
                    <SelectTrigger
                        className="h-9 w-36 border-border bg-card"
                        aria-label={t('today.filter.byPriority')}
                    >
                        <SelectValue placeholder={t('today.filter.priority')} />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value={ALL}>
                            {t('today.filter.all')}
                        </SelectItem>
                        {PRIORITIES.map((priority) => (
                            <SelectItem
                                key={priority.value}
                                value={priority.value}
                            >
                                {t(priority.labelKey)}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>

            <div className="flex flex-col gap-1">
                <span className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                    {t('today.filter.status')}
                </span>
                <Select
                    value={filters.status ?? ALL}
                    onValueChange={(v) =>
                        onChange({
                            ...filters,
                            status: v === ALL ? undefined : v,
                        })
                    }
                >
                    <SelectTrigger
                        className="h-9 w-36 border-border bg-card"
                        aria-label={t('today.filter.byStatus')}
                    >
                        <SelectValue placeholder={t('today.filter.status')} />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value={ALL}>
                            {t('today.filter.all')}
                        </SelectItem>
                        {STATUSES.map((status) => (
                            <SelectItem key={status.value} value={status.value}>
                                {t(status.labelKey)}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>

            <div className="flex flex-col gap-1">
                <span className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                    {t('today.filter.tag')}
                </span>
                <Select
                    value={filters.tag ?? ALL}
                    onValueChange={(v) =>
                        onChange({ ...filters, tag: v === ALL ? undefined : v })
                    }
                >
                    <SelectTrigger
                        className="h-9 w-36 border-border bg-card"
                        aria-label={t('today.filter.byTag')}
                    >
                        <SelectValue placeholder={t('today.filter.tag')} />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value={ALL}>
                            {t('today.filter.all')}
                        </SelectItem>
                        {tags.map((tag) => (
                            <SelectItem key={tag} value={tag}>
                                {tag}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>

            <div className="flex flex-col gap-1">
                <span className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                    {t('today.filter.type')}
                </span>
                <Select
                    value={filters.type ?? ALL}
                    onValueChange={(v) =>
                        onChange({
                            ...filters,
                            type: v === ALL ? undefined : v,
                        })
                    }
                >
                    <SelectTrigger
                        className="h-9 w-36 border-border bg-card"
                        aria-label={t('today.filter.byType')}
                    >
                        <SelectValue placeholder={t('today.filter.type')} />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value={ALL}>
                            {t('today.filter.all')}
                        </SelectItem>
                        {TYPES.map((type) => (
                            <SelectItem key={type.value} value={type.value}>
                                {t(type.labelKey)}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>

            {hasActiveFilters && (
                <Button variant="outline" size="sm" onClick={onClear}>
                    <X className="mr-1 h-3 w-3" />
                    {t('today.filter.clear')}
                </Button>
            )}
        </div>
    );
}
