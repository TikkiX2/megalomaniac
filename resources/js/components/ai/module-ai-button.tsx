import { Link } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { aiModuleUrl } from '@/lib/ai-modules';
import { useTranslation } from '@/lib/i18n';

interface ModuleAiButtonProps {
    /** Key del módulo (`gym`, `nutrition`, …). */
    module: string;
    className?: string;
}

/**
 * Entrada al asistente de un módulo desde la página del módulo. Ghost/sm para
 * que quepa junto al título sin competir con las acciones propias de la
 * pantalla.
 */
export function ModuleAiButton({ module, className }: ModuleAiButtonProps) {
    const { t } = useTranslation();

    return (
        <Button
            asChild
            variant="ghost"
            size="sm"
            className={
                className ?? 'shrink-0 text-muted-foreground hover:text-primary'
            }
            data-test={`module-ai-button-${module}`}
        >
            <Link href={aiModuleUrl(module)}>
                <span
                    className="material-symbols-outlined text-[18px]"
                    aria-hidden="true"
                >
                    smart_toy
                </span>
                {t('ai.moduleButton.label')}
            </Link>
        </Button>
    );
}

export default ModuleAiButton;
