import { Head, Link } from '@inertiajs/react';
import {
    Activity,
    HeartPulse,
    Stethoscope,
    Tablets,
    Thermometer,
} from 'lucide-react';
import React from 'react';
import { ModuleAiButton } from '@/components/ai/module-ai-button';
import { translateLabel, type Translator } from '@/components/health/labels';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import health from '@/routes/health';

interface HealthConditionItem {
    name: string;
}

interface HealthMedicationItem {
    name: string;
    dose_amount: number | string | null;
    dose_unit: string | null;
}

interface HealthMeasurementItem {
    type: string;
    value: number | string;
    secondary_value: number | string | null;
    unit: string;
}

interface HealthSymptomItem {
    symptom: string;
    severity: string;
}

interface HealthSummary {
    active_conditions: HealthConditionItem[];
    active_medications: HealthMedicationItem[];
    last_measurements: HealthMeasurementItem[];
    recent_symptoms: HealthSymptomItem[];
}

const SEVERITY_KEYS: Record<string, TranslationKey> = {
    mild: 'health.severity.mild',
    moderate: 'health.severity.moderate',
    severe: 'health.severity.severe',
};

interface DashboardCard {
    titleKey: TranslationKey;
    icon: typeof Stethoscope;
    href: string;
    items: unknown[];
    render: (item: unknown, t: Translator) => string;
}

export default function HealthDashboard({
    summary,
}: {
    summary: HealthSummary;
}) {
    const { t } = useTranslation();
    const cards: DashboardCard[] = [
        {
            titleKey: 'health.dashboard.conditionsTitle',
            icon: Stethoscope,
            href: health.conditions.index().url,
            items: summary.active_conditions,
            render: (item) => (item as HealthConditionItem).name,
        },
        {
            titleKey: 'health.dashboard.medicationsTitle',
            icon: Tablets,
            href: health.medications.index().url,
            items: summary.active_medications,
            render: (item) => {
                const medication = item as HealthMedicationItem;
                return `${medication.name}${medication.dose_amount ? ` ${Number(medication.dose_amount)} ${medication.dose_unit ?? ''}` : ''}`;
            },
        },
        {
            titleKey: 'health.dashboard.measurementsTitle',
            icon: Activity,
            href: health.measurements.index().url,
            items: summary.last_measurements,
            render: (item) => {
                const measurement = item as HealthMeasurementItem;
                return `${measurement.type.replace(/_/g, ' ')}: ${Number(measurement.value)}${measurement.secondary_value ? `/${Number(measurement.secondary_value)}` : ''} ${measurement.unit}`;
            },
        },
        {
            titleKey: 'health.dashboard.symptomsTitle',
            icon: Thermometer,
            href: health.symptoms.index().url,
            items: summary.recent_symptoms,
            render: (item, translate) => {
                const symptom = item as HealthSymptomItem;
                return `${symptom.symptom} · ${translateLabel(SEVERITY_KEYS, symptom.severity, translate)}`;
            },
        },
    ];

    return (
        <>
            <Head title={t('health.dashboard.metaTitle')} />
            <div className="flex h-full animate-in flex-col gap-6 p-4 duration-700 fade-in md:p-6">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-foreground">
                            {t('health.dashboard.title')}
                        </h1>
                        <p className="text-muted-foreground">
                            {t('health.dashboard.description')}
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Link
                            href={health.chats.index().url}
                            className="text-sm font-bold text-primary hover:underline"
                        >
                            {t('health.dashboard.healthChats')}
                        </Link>
                        <ModuleAiButton module="health" />
                    </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    {cards.map((card) => (
                        <Card
                            key={card.titleKey}
                            className="border-border bg-card"
                        >
                            <CardHeader className="flex flex-row items-center justify-between pb-2">
                                <CardTitle className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t(card.titleKey)}
                                </CardTitle>
                                <card.icon className="h-4 w-4 text-primary" />
                            </CardHeader>
                            <CardContent className="flex flex-col gap-2">
                                {card.items.length === 0 ? (
                                    <p className="text-sm text-muted-foreground italic">
                                        {t('health.dashboard.noData')}
                                    </p>
                                ) : (
                                    card.items
                                        .slice(0, 4)
                                        .map((item, index) => (
                                            <p
                                                key={index}
                                                className="truncate text-sm text-foreground/90"
                                            >
                                                {card.render(item, t)}
                                            </p>
                                        ))
                                )}
                                <Link
                                    href={card.href}
                                    className="text-xs font-bold text-primary hover:underline"
                                >
                                    {t('health.dashboard.viewAll')}
                                </Link>
                            </CardContent>
                        </Card>
                    ))}
                </div>

                <div className="rounded-xl border border-dashed border-border bg-card p-6">
                    <div className="flex items-center gap-3">
                        <HeartPulse className="h-5 w-5 text-primary" />
                        <div>
                            <p className="text-sm font-bold text-foreground">
                                {t('health.dashboard.exclusiveChatsTitle')}
                            </p>
                            <p className="text-xs text-muted-foreground">
                                {t(
                                    'health.dashboard.exclusiveChatsDescription',
                                )}
                            </p>
                        </div>
                        <Badge
                            variant="outline"
                            className="ml-auto border-primary/30 text-[10px] font-black text-primary uppercase"
                        >
                            {t('health.dashboard.badge')}
                        </Badge>
                    </div>
                </div>
            </div>
        </>
    );
}
