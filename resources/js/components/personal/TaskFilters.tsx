import { router } from '@inertiajs/react';
import { Search, X } from 'lucide-react';
import { useState, useEffect } from 'react';
import {
    PRIORITY_LABEL_KEYS,
    PRIORITY_OPTIONS,
    TASK_STATUS_LABEL_KEYS,
    enumLabel,
} from '@/components/personal/labels';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useTranslation } from '@/lib/i18n';
import type { BoardColumn, PersonalProject } from '@/types/personal';

interface Props {
    filters: Record<string, any>;
    projects: PersonalProject[];
    columns: BoardColumn[];
}

export default function TaskFilters({ filters, projects, columns }: Props) {
    const { t } = useTranslation();
    const [search, setSearch] = useState(filters.search || '');

    useEffect(() => {
        const timer = setTimeout(() => {
            if (search !== (filters.search || '')) {
                router.get(
                    '/personal/tasks',
                    { ...filters, search: search || undefined },
                    { preserveState: true, replace: true },
                );
            }
        }, 300);
        return () => clearTimeout(timer);
    }, [search]);

    const update = (key: string, value: string | undefined) => {
        const next = { ...filters, [key]: value || undefined };
        // clean empty
        Object.keys(next).forEach((k) => {
            if (next[k] === '' || next[k] == null) delete next[k];
        });
        router.get('/personal/tasks', next, {
            preserveState: true,
            replace: true,
        });
    };

    const clearAll = () =>
        router.get('/personal/tasks', {}, { preserveState: true });

    const hasFilters = !!(
        filters.status ||
        filters.priority ||
        filters.project_id ||
        filters.search
    );

    return (
        <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
                <div className="relative max-w-sm min-w-48 flex-1">
                    <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                        placeholder={t('personal.filters.searchPlaceholder')}
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="h-9 border-border bg-card pl-8"
                    />
                </div>

                <Select
                    value={filters.status || 'all'}
                    onValueChange={(v) =>
                        update('status', v === 'all' ? undefined : v)
                    }
                >
                    <SelectTrigger className="h-9 w-36 border-border bg-card">
                        <SelectValue
                            placeholder={t('personal.fields.status')}
                        />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">
                            {t('personal.common.all')}
                        </SelectItem>
                        {columns.map((column) => (
                            <SelectItem key={column.id} value={column.key}>
                                {column.label}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>

                <Select
                    value={filters.priority || 'all'}
                    onValueChange={(v) =>
                        update('priority', v === 'all' ? undefined : v)
                    }
                >
                    <SelectTrigger className="h-9 w-32 border-border bg-card">
                        <SelectValue
                            placeholder={t('personal.fields.priority')}
                        />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">
                            {t('personal.filters.allPriorities')}
                        </SelectItem>
                        {PRIORITY_OPTIONS.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                                {t(option.labelKey)}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>

                <Select
                    value={
                        filters.project_id ? String(filters.project_id) : 'all'
                    }
                    onValueChange={(v) =>
                        update('project_id', v === 'all' ? undefined : v)
                    }
                >
                    <SelectTrigger className="h-9 w-40 border-border bg-card">
                        <SelectValue
                            placeholder={t('personal.fields.project')}
                        />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">
                            {t('personal.filters.allProjects')}
                        </SelectItem>
                        {projects.map((p) => (
                            <SelectItem key={p.id} value={String(p.id)}>
                                {p.name}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>

                {hasFilters && (
                    <Button variant="ghost" size="sm" onClick={clearAll}>
                        <X className="mr-1 h-3 w-3" />
                        {t('personal.filters.clear')}
                    </Button>
                )}
            </div>

            {hasFilters && (
                <div className="flex flex-wrap gap-1">
                    {filters.search && (
                        <Badge variant="secondary" className="gap-1">
                            {t('personal.filters.searchBadge', {
                                search: filters.search,
                            })}{' '}
                            <button onClick={() => update('search', undefined)}>
                                <X className="h-3 w-3" />
                            </button>
                        </Badge>
                    )}
                    {filters.status && (
                        <Badge variant="secondary" className="gap-1">
                            {t('personal.filters.statusBadge', {
                                status: enumLabel(
                                    t,
                                    TASK_STATUS_LABEL_KEYS,
                                    filters.status,
                                ),
                            })}{' '}
                            <button onClick={() => update('status', undefined)}>
                                <X className="h-3 w-3" />
                            </button>
                        </Badge>
                    )}
                    {filters.priority && (
                        <Badge variant="secondary" className="gap-1">
                            {t('personal.filters.priorityBadge', {
                                priority: enumLabel(
                                    t,
                                    PRIORITY_LABEL_KEYS,
                                    filters.priority,
                                ),
                            })}{' '}
                            <button
                                onClick={() => update('priority', undefined)}
                            >
                                <X className="h-3 w-3" />
                            </button>
                        </Badge>
                    )}
                </div>
            )}
        </div>
    );
}
