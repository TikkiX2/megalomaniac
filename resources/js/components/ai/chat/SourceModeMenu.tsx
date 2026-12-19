import { Link } from '@inertiajs/react';
import { Globe } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import type { SourceMode } from '@/types/chat';
import { edit as aiSettingsEdit } from '@/routes/settings/ai';

const MODE_LABELS: Record<SourceMode, TranslationKey> = {
    web: 'ai.sourceMode.web',
    local: 'ai.sourceMode.local',
    both: 'ai.sourceMode.both',
    off: 'ai.sourceMode.off',
};

interface SourceModeMenuProps {
    mode: SourceMode;
    forceWeb: boolean;
    deepContext: boolean;
    onChangeMode?: (mode: SourceMode) => void;
    onChangeForceWeb?: (forceWeb: boolean) => void;
    onChangeDeepContext?: (value: boolean) => void;
    hasTavilyKey: boolean;
    disabled?: boolean;
}

export function SourceModeMenu({
    mode,
    forceWeb,
    deepContext,
    onChangeMode,
    onChangeForceWeb,
    onChangeDeepContext,
    hasTavilyKey,
    disabled = false,
}: SourceModeMenuProps) {
    const { t } = useTranslation();
    const webEnabled = mode === 'web' || mode === 'both';

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={disabled}
                    aria-label={t('ai.sourceMode.choose')}
                    className="h-8 gap-1.5 px-2 text-xs text-muted-foreground"
                >
                    <Globe className="h-3.5 w-3.5" />
                    {t('ai.sourceMode.trigger', { mode: t(MODE_LABELS[mode]) })}
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="start"
                className="w-64 border-border bg-card"
            >
                <DropdownMenuLabel className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                    {t('ai.sourceMode.label')}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />

                {onChangeMode !== undefined ? (
                    <DropdownMenuRadioGroup
                        value={mode}
                        onValueChange={(value) =>
                            onChangeMode(value as SourceMode)
                        }
                    >
                        {(Object.keys(MODE_LABELS) as SourceMode[]).map(
                            (key) => (
                                <DropdownMenuRadioItem key={key} value={key}>
                                    {t(MODE_LABELS[key])}
                                </DropdownMenuRadioItem>
                            ),
                        )}
                    </DropdownMenuRadioGroup>
                ) : (
                    // En la página inicial el hilo aún no existe: el modo se fija al crearlo
                    // (por defecto "both"), así que solo se ofrece "Buscar siempre".
                    <p className="px-2 py-1.5 text-xs text-muted-foreground">
                        {t('ai.sourceMode.newThreadNote')}
                    </p>
                )}

                {onChangeForceWeb !== undefined && (
                    <>
                        <DropdownMenuSeparator />
                        <DropdownMenuCheckboxItem
                            checked={forceWeb}
                            disabled={!webEnabled}
                            onSelect={(event) => {
                                event.preventDefault();
                                onChangeForceWeb(!forceWeb);
                            }}
                        >
                            {t('ai.sourceMode.alwaysSearch')}
                        </DropdownMenuCheckboxItem>
                    </>
                )}

                {onChangeDeepContext !== undefined && (
                    <>
                        <DropdownMenuSeparator />
                        <DropdownMenuCheckboxItem
                            checked={deepContext}
                            disabled={mode === 'off'}
                            onSelect={(event) => {
                                event.preventDefault();
                                onChangeDeepContext(!deepContext);
                            }}
                        >
                            <span className="flex flex-col gap-0.5">
                                <span>{t('ai.sourceMode.deepContext')}</span>
                                <span className="text-[11px] font-normal text-muted-foreground">
                                    {t('ai.sourceMode.deepContextHint')}
                                </span>
                            </span>
                        </DropdownMenuCheckboxItem>
                    </>
                )}

                {webEnabled && !hasTavilyKey && (
                    <>
                        <DropdownMenuSeparator />
                        <p className="px-2 py-1.5 text-[10px] leading-snug text-muted-foreground">
                            {t('ai.sourceMode.noTavilyKey')}{' '}
                            <Link
                                href={aiSettingsEdit.url()}
                                className="text-primary hover:underline"
                            >
                                {t('ai.sourceMode.configureTavily')}
                            </Link>
                        </p>
                    </>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
