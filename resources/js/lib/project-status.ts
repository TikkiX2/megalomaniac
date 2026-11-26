export const PROJECT_STATUSES = [
    { value: 'pending', label: 'Pendiente', color: 'amber' },
    { value: 'in_progress', label: 'En Progreso', color: 'primary' },
    { value: 'completed', label: 'Completado', color: 'emerald' },
    { value: 'cancelled', label: 'Cancelado', color: 'rose' },
    { value: 'maintenance', label: 'Mantenimiento', color: 'violet' },
    { value: 'postponed', label: 'Pospuesto', color: 'sky' },
] as const;

export type ProjectStatusValue = (typeof PROJECT_STATUSES)[number]['value'];

export const PERSONAL_PROJECT_STATUSES = PROJECT_STATUSES.filter((status) => status.value !== 'postponed');

export const FREELANCE_PROJECT_STATUSES = PROJECT_STATUSES;

const BADGE_CLASSES: Record<string, string> = {
    amber: 'bg-amber-500/20 text-amber-500 border-amber-500/20',
    primary: 'bg-primary/20 text-primary border-primary/20',
    emerald: 'bg-emerald-500/20 text-emerald-500 border-emerald-500/20',
    rose: 'bg-rose-500/20 text-rose-500 border-rose-500/20',
    violet: 'bg-violet-500/20 text-violet-500 border-violet-500/20',
    sky: 'bg-sky-500/20 text-sky-500 border-sky-500/20',
};

export function projectStatusLabel(value: string): string {
    return PROJECT_STATUSES.find((status) => status.value === value)?.label ?? value;
}

export function projectStatusBadgeClass(value: string): string {
    const color = PROJECT_STATUSES.find((status) => status.value === value)?.color;

    return color ? BADGE_CLASSES[color] : 'bg-muted text-muted-foreground';
}
