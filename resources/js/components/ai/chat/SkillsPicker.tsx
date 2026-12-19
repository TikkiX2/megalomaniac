import { Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useTranslation } from '@/lib/i18n';

export function SkillsPicker({
    skills,
    selected,
    onChange,
    disabled,
}: {
    skills: { key: string; name: string }[];
    selected: string[];
    onChange: (keys: string[]) => void;
    disabled?: boolean;
}) {
    const { t } = useTranslation();
    const label =
        selected.length > 0
            ? t('ai.skills.selectedLabel', { count: selected.length })
            : t('ai.skills.label');

    const toggle = (key: string) => {
        onChange(
            selected.includes(key)
                ? selected.filter((skill) => skill !== key)
                : [...selected, key],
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
                    aria-label={t('ai.skills.choose')}
                    className="h-8 gap-1.5 px-2 text-xs text-muted-foreground"
                >
                    <Sparkles className="h-3.5 w-3.5" />
                    {label}
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-64">
                <DropdownMenuLabel>
                    {t('ai.skills.turnTitle')}
                </DropdownMenuLabel>
                {skills.length === 0 ? (
                    <DropdownMenuItem disabled>
                        {t('ai.skills.empty')}
                    </DropdownMenuItem>
                ) : (
                    skills.map((skill) => (
                        <DropdownMenuCheckboxItem
                            key={skill.key}
                            checked={selected.includes(skill.key)}
                            onSelect={(event) => {
                                event.preventDefault();
                                toggle(skill.key);
                            }}
                        >
                            {skill.name}
                        </DropdownMenuCheckboxItem>
                    ))
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
