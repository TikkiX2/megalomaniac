import { Badge } from '@/components/ui/badge';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import type { PlanPreviewRule } from '@/types/today';
import { anchorLabel } from './DayItemRow';

interface Props {
    rules: PlanPreviewRule[];
}

const KIND_LABEL_KEYS: Record<string, TranslationKey> = {
    obligation: 'today.kind.obligation',
    task: 'today.kind.task',
    media: 'today.kind.media',
};

/**
 * Reglas que se materializarán en la fecha como vista previa: solo lectura,
 * sin checkbox. Todo se lee en gris porque todavía no son ítems del día.
 */
export default function RulePreviewList({ rules }: Props) {
    const { t } = useTranslation();

    const triggerLabel = (rule: PlanPreviewRule): string => {
        if (rule.after_rule_id !== null) {
            const target = rules.find(
                (candidate) => candidate.rule_id === rule.after_rule_id,
            );

            return target
                ? t('today.rule.afterTitle', { title: target.title })
                : t('today.rule.afterAnother');
        }

        return anchorLabel(rule.anchor, t);
    };

    const metaLine = (rule: PlanPreviewRule): string =>
        [
            triggerLabel(rule),
            rule.start_time?.slice(0, 5),
            rule.duration_min !== null
                ? t('today.common.durationMin', { count: rule.duration_min })
                : null,
        ]
            .filter((part): part is string => part !== null && part !== '')
            .join(' · ');

    return (
        <section className="flex flex-col gap-2">
            <h3 className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                {t('today.rulePreview.title')}
            </h3>

            {rules.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                    {t('today.rulePreview.empty')}
                </p>
            ) : (
                <div className="flex flex-col divide-y divide-border">
                    {rules.map((rule) => (
                        <div
                            key={rule.rule_id}
                            className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1"
                        >
                            <div className="flex min-w-0 flex-[1_1_14rem] flex-col gap-1">
                                <div className="flex min-w-0 items-center gap-2">
                                    <span className="min-w-0 truncate text-sm font-bold text-muted-foreground">
                                        {rule.title}
                                    </span>
                                    <Badge
                                        variant="outline"
                                        className="shrink-0 text-[10px] text-muted-foreground"
                                    >
                                        {KIND_LABEL_KEYS[rule.kind]
                                            ? t(KIND_LABEL_KEYS[rule.kind])
                                            : rule.kind}
                                    </Badge>
                                </div>
                                <p className="text-xs text-muted-foreground tabular-nums">
                                    {metaLine(rule)}
                                </p>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </section>
    );
}
