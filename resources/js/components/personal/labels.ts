import type { TranslationKey, TranslationReplacements } from '@/lib/i18n';

export type Translate = (
    key: TranslationKey,
    replacements?: TranslationReplacements,
) => string;

export const PRIORITY_LABEL_KEYS: Record<string, TranslationKey> = {
    Low: 'personal.priorities.low',
    Normal: 'personal.priorities.normal',
    High: 'personal.priorities.high',
    Urgent: 'personal.priorities.urgent',
};

export const PRIORITY_OPTIONS: { value: string; labelKey: TranslationKey }[] = [
    { value: 'Low', labelKey: 'personal.priorities.low' },
    { value: 'Normal', labelKey: 'personal.priorities.normal' },
    { value: 'High', labelKey: 'personal.priorities.high' },
    { value: 'Urgent', labelKey: 'personal.priorities.urgent' },
];

export const PROJECT_STATUS_LABEL_KEYS: Record<string, TranslationKey> = {
    pending: 'personal.projectStatuses.pending',
    in_progress: 'personal.projectStatuses.inProgress',
    completed: 'personal.projectStatuses.completed',
    cancelled: 'personal.projectStatuses.cancelled',
    maintenance: 'personal.projectStatuses.maintenance',
    postponed: 'personal.projectStatuses.postponed',
};

export const TASK_STATUS_LABEL_KEYS: Record<string, TranslationKey> = {
    Pending: 'personal.taskStatuses.pending',
    'To Do': 'personal.taskStatuses.pending',
    'In Progress': 'personal.taskStatuses.inProgress',
    Done: 'personal.taskStatuses.done',
    Completed: 'personal.taskStatuses.completed',
    Completada: 'personal.taskStatuses.completed',
    Cancelled: 'personal.taskStatuses.cancelled',
    Postponed: 'personal.taskStatuses.postponed',
};

export const VIEW_LABEL_KEYS: Record<string, TranslationKey> = {
    table: 'personal.views.table',
    kanban: 'personal.views.kanban',
    calendar: 'personal.views.calendar',
    list: 'personal.views.list',
    gallery: 'personal.views.gallery',
    timeline: 'personal.views.timeline',
};

export const VIEW_OPTIONS: { value: string; labelKey: TranslationKey }[] = [
    { value: 'table', labelKey: 'personal.views.table' },
    { value: 'kanban', labelKey: 'personal.views.kanban' },
    { value: 'calendar', labelKey: 'personal.views.calendar' },
    { value: 'list', labelKey: 'personal.views.list' },
    { value: 'gallery', labelKey: 'personal.views.gallery' },
    { value: 'timeline', labelKey: 'personal.views.timeline' },
];

export function enumLabel(
    t: Translate,
    keys: Record<string, TranslationKey>,
    value: string | null | undefined,
    fallback = '',
): string {
    if (!value) {
        return fallback;
    }

    const key = keys[value];

    return key ? t(key) : value;
}
