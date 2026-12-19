import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { csrfHeaders } from '@/lib/csrf';
import { useTranslation } from '@/lib/i18n';

interface PromptItem {
    connection_id: number;
    connection_name: string;
    name: string;
    title: string | null;
    description: string | null;
    arguments: { name: string; description?: string; required?: boolean }[];
}

export function PromptsMenu({
    onInsert,
    disabled,
}: {
    onInsert: (text: string) => void;
    disabled?: boolean;
}) {
    const { t } = useTranslation();
    const [prompts, setPrompts] = useState<PromptItem[] | null>(null);
    const [loading, setLoading] = useState(false);

    const load = async () => {
        setLoading(true);

        try {
            const response = await fetch('/ai/mcp-prompts', {
                headers: {
                    'X-Requested-With': 'XMLHttpRequest',
                    Accept: 'application/json',
                },
            });
            const payload = await response.json();
            setPrompts(payload.prompts ?? []);
        } catch {
            setPrompts([]);
        } finally {
            setLoading(false);
        }
    };

    const use = async (prompt: PromptItem) => {
        const args: Record<string, string> = {};

        for (const argument of prompt.arguments ?? []) {
            const value = window.prompt(
                `${argument.description ?? argument.name}${argument.required ? ' *' : ''}`,
            );

            if (value === null) {
                return;
            }

            if (value !== '') {
                args[argument.name] = value;
            }
        }

        const response = await fetch('/ai/mcp-prompts/render', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
                ...csrfHeaders(),
            },
            body: JSON.stringify({
                connection_id: prompt.connection_id,
                name: prompt.name,
                arguments: args,
            }),
        });

        const payload = await response.json();

        if (payload.ok && payload.text) {
            onInsert(payload.text);
        } else {
            window.alert(payload.error ?? t('ai.prompts.renderError'));
        }
    };

    return (
        <DropdownMenu
            onOpenChange={(open) => {
                if (open && prompts === null) {
                    void load();
                }
            }}
        >
            <DropdownMenuTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={disabled}
                    aria-label={t('ai.prompts.ariaLabel')}
                    className="h-8 gap-1.5 px-2 text-xs text-muted-foreground"
                >
                    <Sparkles className="h-3.5 w-3.5" />
                    {t('ai.prompts.trigger')}
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-64">
                <DropdownMenuLabel>{t('ai.prompts.title')}</DropdownMenuLabel>
                {loading && (
                    <DropdownMenuItem disabled>
                        {t('ai.prompts.loading')}
                    </DropdownMenuItem>
                )}
                {!loading && (prompts?.length ?? 0) === 0 && (
                    <DropdownMenuItem disabled>
                        {t('ai.prompts.empty')}
                    </DropdownMenuItem>
                )}
                {prompts?.map((prompt) => (
                    <DropdownMenuItem
                        key={`${prompt.connection_id}:${prompt.name}`}
                        onSelect={() => void use(prompt)}
                    >
                        <span className="flex flex-col">
                            <span className="font-bold">
                                {prompt.title ?? prompt.name}
                            </span>
                            <span className="text-xs text-muted-foreground">
                                {prompt.connection_name}
                            </span>
                        </span>
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
