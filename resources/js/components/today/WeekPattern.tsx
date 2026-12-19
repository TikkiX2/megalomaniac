import { router } from '@inertiajs/react';
import { ChevronDown, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { csrfHeaders } from '@/lib/csrf';
import { firstErrorMessage } from '@/lib/first-error-message';
import { useTranslation } from '@/lib/i18n';
import type { PlanRule, WeekdayPattern } from '@/types/today';
import { anchorLabel } from './DayItemRow';
import PlanRuleDialog from './PlanRuleDialog';
import WeekRuleCard from './week/WeekRuleCard';

interface Props {
    weekdays: WeekdayPattern[];
    rules: PlanRule[];
}

/** Lunes a domingo: el backend manda 0 (domingo) primero. */
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

const ADD_CLASS =
    'flex h-11 shrink-0 items-center gap-0.5 rounded-lg px-1.5 text-[10px] font-black text-muted-foreground transition hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:text-xs';

const CHEVRON_CLASS =
    'flex h-11 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:hidden';

/** Se evalúa en cada request: la cookie XSRF rota en cada respuesta. */
const jsonHeaders = () => ({
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...csrfHeaders(),
});

/**
 * Plantilla semanal: una columna por día (lunes→domingo) con sus reglas, en el
 * mismo orden y grilla que el tablero de planificar. En móvil cada día es un
 * acordeón; en escritorio las siete columnas se ven siempre.
 *
 * Solo edita reglas: no hay arrastre ni destinos del pool, y las ocurrencias ya
 * generadas no se tocan (eliminar desactiva la regla).
 */
export default function WeekPattern({ weekdays, rules }: Props) {
    const { t, locale } = useTranslation();
    const [dialog, setDialog] = useState<{
        weekday: number;
        rule: PlanRule | null;
    } | null>(null);
    const [busyRuleId, setBusyRuleId] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);
    // En móvil arrancan abiertos los días con reglas; el escritorio los muestra siempre.
    const [openDays, setOpenDays] = useState<number[]>(() =>
        weekdays
            .filter((day) => day.rules.length > 0)
            .map((day) => day.weekday),
    );

    const reload = () =>
        router.reload({ only: ['weekdays', 'rules', 'days', 'pool'] });

    /**
     * Los endpoints de reglas responden `back()` (302), así que `response.ok`
     * nunca dice la verdad con `redirect: 'manual'`: solo un 4xx/5xx es un
     * fallo. Antes se ignoraba la respuesta y un toggle rechazado se veía como
     * si nada hubiera pasado.
     */
    const runAction = async (
        rule: PlanRule,
        action: () => Promise<Response>,
    ) => {
        setBusyRuleId(rule.id);
        setError(null);

        try {
            const response = await action();

            if (response.status >= 400) {
                setError(
                    await firstErrorMessage(
                        response,
                        t('today.weekPattern.saveError'),
                    ),
                );

                return;
            }

            reload();
        } catch {
            setError(t('today.weekPattern.saveError'));
        } finally {
            setBusyRuleId(null);
        }
    };

    const toggle = (rule: PlanRule) =>
        runAction(rule, () =>
            fetch(`/today/week/rules/${rule.id}/toggle`, {
                method: 'POST',
                headers: jsonHeaders(),
                redirect: 'manual',
            }),
        );

    const deactivate = (rule: PlanRule) => {
        if (
            !window.confirm(
                t('today.weekPattern.deactivateConfirm', {
                    title: rule.title,
                }),
            )
        ) {
            return;
        }

        return runAction(rule, () =>
            fetch(`/today/week/rules/${rule.id}`, {
                method: 'DELETE',
                headers: jsonHeaders(),
                redirect: 'manual',
            }),
        );
    };

    const triggerLabel = (rule: PlanRule): string => {
        if (rule.after_rule_id !== null) {
            const target = rules.find(
                (candidate) => candidate.id === rule.after_rule_id,
            );

            return target
                ? t('today.rule.afterTitle', { title: target.title })
                : t('today.rule.afterAnother');
        }

        return anchorLabel(rule.anchor, t);
    };

    const toggleDay = (weekday: number) => {
        setOpenDays((previous) =>
            previous.includes(weekday)
                ? previous.filter((day) => day !== weekday)
                : [...previous, weekday],
        );
    };

    const sections = [...weekdays].sort(
        (a, b) => DAY_ORDER.indexOf(a.weekday) - DAY_ORDER.indexOf(b.weekday),
    );

    return (
        <section
            aria-labelledby="week-template-title"
            className="flex flex-col gap-3"
        >
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <h2
                    id="week-template-title"
                    className="text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                >
                    {t('today.weekPattern.title')}
                </h2>
                <p className="text-[10px] text-muted-foreground">
                    {t('today.weekPattern.description')}
                </p>
            </div>

            {error !== null && (
                <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-2 py-1.5">
                    {/* El `alert` va en el texto: envolver los botones haría
                        que el lector anunciara el aviso completo. */}
                    <p
                        role="alert"
                        className="min-w-0 flex-1 text-[11px] font-bold text-foreground"
                    >
                        {error}
                    </p>
                    <button
                        type="button"
                        onClick={() => setError(null)}
                        aria-label={t('today.weekPattern.dismissErrorAria')}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded text-muted-foreground transition hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none"
                    >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                </div>
            )}

            <div
                role="region"
                aria-label={t('today.weekPattern.columnsAria')}
                tabIndex={0}
                className="min-w-0 overflow-x-auto pb-1 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
                <div className="grid grid-cols-1 gap-2 md:min-w-[980px] md:grid-cols-7">
                    {sections.map((day) => {
                        const panelId = `week-template-day-${day.weekday}`;
                        const headingId = `${panelId}-title`;
                        const open = openDays.includes(day.weekday);
                        const dayLabel =
                            locale === 'es'
                                ? day.label.toLowerCase()
                                : day.label;

                        return (
                            <section
                                key={day.weekday}
                                aria-labelledby={headingId}
                                data-week-template-day={day.weekday}
                                className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-card/40 p-2 md:min-h-72"
                            >
                                <header className="flex items-center justify-between gap-1">
                                    <div className="flex min-w-0 items-center gap-1">
                                        <h3
                                            id={headingId}
                                            className="min-w-0 truncate text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                                        >
                                            {day.label}
                                        </h3>
                                        <span className="shrink-0 text-[10px] font-bold text-muted-foreground tabular-nums md:hidden">
                                            {day.rules.length === 1
                                                ? t(
                                                      'today.weekPattern.ruleCountOne',
                                                  )
                                                : t(
                                                      'today.weekPattern.ruleCountMany',
                                                      {
                                                          count: day.rules
                                                              .length,
                                                      },
                                                  )}
                                        </span>
                                    </div>

                                    <div className="flex shrink-0 items-center gap-0.5">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setDialog({
                                                    weekday: day.weekday,
                                                    rule: null,
                                                })
                                            }
                                            aria-label={t(
                                                'today.weekPattern.addRuleAria',
                                                { day: dayLabel },
                                            )}
                                            className={ADD_CLASS}
                                        >
                                            <Plus
                                                className="h-3 w-3"
                                                aria-hidden="true"
                                            />
                                            {t('today.weekPattern.rule')}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                toggleDay(day.weekday)
                                            }
                                            aria-expanded={open}
                                            aria-controls={panelId}
                                            aria-label={t(
                                                open
                                                    ? 'today.weekPattern.hideRulesAria'
                                                    : 'today.weekPattern.showRulesAria',
                                                { day: dayLabel },
                                            )}
                                            className={CHEVRON_CLASS}
                                        >
                                            <ChevronDown
                                                className={`h-3.5 w-3.5 transition ${
                                                    open ? 'rotate-180' : ''
                                                }`}
                                                aria-hidden="true"
                                            />
                                        </button>
                                    </div>
                                </header>

                                <div
                                    id={panelId}
                                    className={`flex min-h-16 flex-col gap-1.5 ${
                                        open ? '' : 'hidden md:flex'
                                    }`}
                                >
                                    {day.rules.length === 0 ? (
                                        <p className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-border/70 px-2 py-3 text-center text-[10px] font-bold text-muted-foreground">
                                            {t('today.weekPattern.noRules')}
                                        </p>
                                    ) : (
                                        day.rules.map((rule) => (
                                            <WeekRuleCard
                                                key={rule.id}
                                                rule={rule}
                                                trigger={triggerLabel(rule)}
                                                busy={busyRuleId === rule.id}
                                                onEdit={() =>
                                                    setDialog({
                                                        weekday: day.weekday,
                                                        rule,
                                                    })
                                                }
                                                onToggle={() => toggle(rule)}
                                                onDelete={() =>
                                                    deactivate(rule)
                                                }
                                            />
                                        ))
                                    )}
                                </div>
                            </section>
                        );
                    })}
                </div>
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
        </section>
    );
}
