import { router } from '@inertiajs/react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { csrfHeaders } from '@/lib/csrf';
import type { PlanRule, WeekdayPattern } from '@/types/today';
import { ANCHOR_LABELS } from './DayItemRow';
import PlanRuleDialog from './PlanRuleDialog';

interface Props {
    weekdays: WeekdayPattern[];
    rules: PlanRule[];
}

/** Lunes a domingo: el backend manda 0 (domingo) primero. */
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

const KIND_LABELS: Record<string, string> = {
    obligation: 'Obligación',
    task: 'Tarea',
    media: 'Media',
};

const ACTION_CLASS = 'flex h-11 items-center rounded-lg px-2 text-xs font-bold text-muted-foreground transition hover:text-foreground';

/** Se evalúa en cada request: la cookie XSRF rota en cada respuesta. */
const jsonHeaders = () => ({ 'Content-Type': 'application/json', Accept: 'application/json', ...csrfHeaders() });

/**
 * Editor del patrón semanal: una sección por día con sus reglas en orden.
 * Eliminar desactiva la regla (las ocurrencias ya generadas se conservan).
 */
export default function WeekPattern({ weekdays, rules }: Props) {
    const [dialog, setDialog] = useState<{ weekday: number; rule: PlanRule | null } | null>(null);

    const reload = () => router.reload({ only: ['weekdays', 'rules', 'days', 'pool'] });

    const toggle = async (rule: PlanRule) => {
        await fetch(`/today/week/rules/${rule.id}/toggle`, {
            method: 'POST',
            headers: jsonHeaders(),
            redirect: 'manual',
        });
        reload();
    };

    const deactivate = async (rule: PlanRule) => {
        if (!window.confirm(`¿Desactivar "${rule.title}"? Deja de repetirse; las ocurrencias ya generadas se conservan.`)) {
            return;
        }

        await fetch(`/today/week/rules/${rule.id}`, { method: 'DELETE', headers: jsonHeaders(), redirect: 'manual' });
        reload();
    };

    const triggerLabel = (rule: PlanRule): string => {
        if (rule.after_rule_id !== null) {
            const target = rules.find((candidate) => candidate.id === rule.after_rule_id);

            return target ? `después de ${target.title}` : 'después de otra regla';
        }

        return ANCHOR_LABELS[rule.anchor] ?? rule.anchor;
    };

    const metaLine = (rule: PlanRule): string =>
        [triggerLabel(rule), rule.start_time?.slice(0, 5), rule.duration_min !== null ? `${rule.duration_min} min` : null]
            .filter((part): part is string => part !== null && part !== '')
            .join(' · ');

    const sections = [...weekdays].sort((a, b) => DAY_ORDER.indexOf(a.weekday) - DAY_ORDER.indexOf(b.weekday));

    return (
        <>
            <div className="flex flex-col gap-6">
                {sections.map((day) => (
                    <section key={day.weekday} className="flex flex-col gap-2">
                        <header className="flex items-center justify-between gap-3">
                            <h3 className="text-xs font-black uppercase tracking-widest text-muted-foreground">{day.label}</h3>
                            <button
                                type="button"
                                onClick={() => setDialog({ weekday: day.weekday, rule: null })}
                                aria-label={`Agregar regla al ${day.label.toLowerCase()}`}
                                className="flex h-11 items-center rounded-lg px-2 text-xs font-black text-muted-foreground transition hover:text-primary"
                            >
                                + Regla
                            </button>
                        </header>

                        {day.rules.length === 0 ? (
                            <p className="text-xs text-muted-foreground">Sin reglas.</p>
                        ) : (
                            <div className="flex flex-col divide-y divide-border">
                                {day.rules.map((rule) => (
                                    <div key={rule.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1">
                                        <div className="flex min-w-0 flex-[1_1_14rem] flex-col gap-1">
                                            <div className="flex min-w-0 items-center gap-2">
                                                <span
                                                    className={`min-w-0 truncate text-sm font-bold ${
                                                        rule.active ? 'text-foreground' : 'text-muted-foreground line-through'
                                                    }`}
                                                >
                                                    {rule.title}
                                                </span>
                                                <Badge variant="secondary" className="shrink-0 text-[10px]">
                                                    {KIND_LABELS[rule.kind] ?? rule.kind}
                                                </Badge>
                                            </div>
                                            <p className="text-xs tabular-nums text-muted-foreground">{metaLine(rule)}</p>
                                        </div>

                                        <div className="flex shrink-0 items-center gap-0.5">
                                            <button
                                                type="button"
                                                onClick={() => setDialog({ weekday: day.weekday, rule })}
                                                aria-label={`Editar ${rule.title}`}
                                                className={ACTION_CLASS}
                                            >
                                                Editar
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => toggle(rule)}
                                                aria-label={`${rule.active ? 'Desactivar' : 'Activar'} ${rule.title}`}
                                                className={ACTION_CLASS}
                                            >
                                                {rule.active ? 'Desactivar' : 'Activar'}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => deactivate(rule)}
                                                aria-label={`Eliminar ${rule.title}`}
                                                className={ACTION_CLASS}
                                            >
                                                Eliminar
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                ))}
            </div>

            {dialog && (
                <PlanRuleDialog
                    open
                    onOpenChange={(open) => {
                        if (!open) {
                            setDialog(null);
                        }
                    }}
                    rule={dialog.rule}
                    weekdays={[dialog.weekday]}
                    rules={rules}
                />
            )}
        </>
    );
}
