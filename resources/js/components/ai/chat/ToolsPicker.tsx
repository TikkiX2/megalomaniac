import { SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import type { ToolPolicy } from '@/types/chat';

const TOOL_GROUP_KEYS: Record<string, TranslationKey> = {
    tasks: 'ai.tools.group.tasks',
    workout: 'ai.tools.group.workout',
    finance: 'ai.tools.group.finance',
    nutrition: 'ai.tools.group.nutrition',
    grocery: 'ai.tools.group.grocery',
    supplements: 'ai.tools.group.supplements',
    freelance: 'ai.tools.group.freelance',
    people: 'ai.tools.group.people',
    health: 'ai.tools.group.health',
    journal: 'ai.tools.group.journal',
    actions: 'ai.tools.group.actions',
    integrations: 'ai.tools.group.integrations',
    agents: 'ai.tools.group.agents',
    skills: 'ai.tools.group.skills',
    memory: 'ai.tools.group.memory',
    web: 'ai.tools.group.web',
};

export function ToolsPicker({
    groups,
    policy,
    onChange,
    disabled,
    activeGroups,
}: {
    groups: { key: string; label: string }[];
    policy: ToolPolicy;
    onChange: (policy: ToolPolicy) => void;
    disabled?: boolean;
    activeGroups?: string[];
}) {
    const { t } = useTranslation();
    const label =
        policy.mode === 'manual'
            ? t('ai.tools.pickerLabelManual', { count: policy.groups.length })
            : t('ai.tools.pickerLabelAuto');

    const toggle = (key: string) => {
        const current =
            policy.mode === 'manual'
                ? policy.groups
                : (activeGroups ?? ['memory']);
        const next = current.includes(key)
            ? current.filter((group) => group !== key)
            : [...current, key];

        onChange(
            next.length > 0
                ? { mode: 'manual', groups: next }
                : { mode: 'auto', groups: [] },
        );
    };

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={disabled}
                    aria-label={t('ai.tools.choose')}
                    className="h-8 gap-1.5 px-2 text-xs text-muted-foreground"
                >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    {label}
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
                <DropdownMenuLabel>{t('ai.tools.menuTitle')}</DropdownMenuLabel>
                <DropdownMenuItem
                    onSelect={() => onChange({ mode: 'auto', groups: [] })}
                >
                    {policy.mode === 'auto' ? '✓ ' : ''}
                    {t('ai.tools.autoOption')}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {groups.map((group) => (
                    <DropdownMenuCheckboxItem
                        key={group.key}
                        checked={
                            policy.mode === 'manual' &&
                            policy.groups.includes(group.key)
                        }
                        onSelect={(event) => {
                            event.preventDefault();
                            toggle(group.key);
                        }}
                    >
                        {TOOL_GROUP_KEYS[group.key]
                            ? t(TOOL_GROUP_KEYS[group.key])
                            : group.label}
                    </DropdownMenuCheckboxItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
