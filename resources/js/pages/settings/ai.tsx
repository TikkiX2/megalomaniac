import { Transition } from '@headlessui/react';
import { Form, Head, router, useForm, usePage } from '@inertiajs/react';
import { Fragment, useState, type FormEvent } from 'react';
import AiSettingsController from '@/actions/App/Http/Controllers/Settings/AiSettingsController';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet';
import { Spinner } from '@/components/ui/spinner';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { csrfHeaders } from '@/lib/csrf';
import type { TranslationKey, TranslationReplacements } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import { preview as previewPrompt } from '@/routes/settings/ai/prompts';
import {
    destroy,
    store,
    test as testRoute,
    update,
} from '@/routes/settings/ai/providers';
import { update as updateScope } from '@/routes/settings/ai/scopes';
import type { SharedData } from '@/types';

export interface ProviderHealth {
    consecutive_failures: number;
    broken_until: string | null;
    last_error: string | null;
}

export interface ProviderRow {
    id: number;
    name: string;
    protocol: string;
    url: string;
    model: string;
    embeddings_model: string | null;
    enabled: boolean;
    sort_order: number;
    has_key: boolean;
    health: ProviderHealth | null;
}

/** One `AiScope` case with the chain stored for it (`[]` = hereda) and the chain in use today. */
export interface ScopeRow {
    scope: string;
    label: string;
    section: 'global' | 'surface' | 'module';
    chain: number[];
    effective: number[];
    prompt: string | null;
    prompt_preview: string | null;
}

export interface AiSettingsPageProps {
    ai: {
        ai_enabled: boolean;
        has_tavily_key: boolean;
        tavily_placeholder: string;
    };
    providers: ProviderRow[];
    /** Consumido por la pestaña «Asignaciones» (Task 12). */
    scopes: ScopeRow[];
    /** Módulo => etiqueta, para etiquetar las filas de módulo sin duplicar el enum. */
    module_labels: Record<string, string>;
    flash?: { success?: string | null };
}

/** Resultado inline de «Probar», tal como lo devuelve `settings.ai.providers.test`. */
interface TestResult {
    ok: boolean;
    ms: number;
    error: string | null;
}

/**
 * Estado del circuit breaker en una fila.
 *
 * `broken_until` en el futuro manda: el proveedor está fuera de la cadena
 * hasta ese horario, aunque el contador de fallas siga ahí. Sin salud o con
 * cero fallas consecutivas la fila está `OK`.
 */
function providerStatus(
    provider: ProviderRow,
    t: (key: TranslationKey, replacements?: TranslationReplacements) => string,
): { label: string; className: string } {
    const failures = provider.health?.consecutive_failures ?? 0;

    if (failures === 0) {
        return {
            label: 'OK',
            className: 'border-border text-muted-foreground',
        };
    }

    const brokenUntil = provider.health?.broken_until
        ? new Date(provider.health.broken_until)
        : null;

    if (brokenUntil && brokenUntil.getTime() > Date.now()) {
        return {
            label: t('settings.ai.status.downUntil', {
                time: brokenUntil.toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                }),
            }),
            className: 'border-primary/40 bg-primary/10 text-primary',
        };
    }

    return {
        label:
            failures === 1
                ? t('settings.ai.status.failOne')
                : t('settings.ai.status.failMany', { count: failures }),
        className: 'border-destructive/40 text-destructive',
    };
}

/**
 * Formulario del `Sheet`, en modo create o edit.
 *
 * `provider === null` = create (POST + nombre, URL, key y modelo obligatorios);
 * con provider = edit (PATCH, y la key vacía conserva la guardada porque el
 * backend nunca la devuelve). Se monta con `key` para que al cambiar de fila
 * el `useForm` arranque limpio.
 */
function ProviderSheetForm({
    provider,
    onDone,
}: {
    provider: ProviderRow | null;
    onDone: () => void;
}) {
    const { t } = useTranslation();
    const form = useForm({
        name: provider?.name ?? '',
        protocol: provider?.protocol ?? 'openai_compatible',
        url: provider?.url ?? '',
        key: '',
        model: provider?.model ?? '',
        embeddings_model: provider?.embeddings_model ?? '',
        enabled: provider?.enabled ?? true,
    });

    const submit = (event: FormEvent) => {
        event.preventDefault();

        const options = { preserveScroll: true, onSuccess: onDone };

        if (provider) {
            form.patch(update.url({ provider: provider.id }), options);
        } else {
            form.post(store.url(), options);
        }
    };

    return (
        <form onSubmit={submit} className="space-y-4 px-4 pb-4">
            <div className="grid gap-2">
                <Label htmlFor="provider-name">
                    {t('settings.ai.provider.name')}
                </Label>
                <Input
                    id="provider-name"
                    value={form.data.name}
                    onChange={(event) =>
                        form.setData('name', event.target.value)
                    }
                    className="bg-background"
                    placeholder={t('settings.ai.provider.namePlaceholder')}
                    required
                />
                <InputError message={form.errors.name} />
            </div>

            <div className="grid gap-2">
                <Label htmlFor="provider-url">
                    {t('settings.ai.provider.url')}
                </Label>
                <Input
                    id="provider-url"
                    type="url"
                    value={form.data.url}
                    onChange={(event) =>
                        form.setData('url', event.target.value)
                    }
                    className="bg-background"
                    placeholder="https://api.openai.com/v1"
                    required
                />
                <InputError message={form.errors.url} />
                <p className="text-xs text-muted-foreground">
                    {t('settings.ai.provider.urlHelpPrefix')}{' '}
                    <code>/chat/completions</code>
                    {t('settings.ai.provider.urlHelpSuffix')}
                </p>
            </div>

            <div className="grid gap-2">
                <Label htmlFor="provider-key">
                    {t('settings.ai.provider.apiKey')}
                </Label>
                <Input
                    id="provider-key"
                    type="password"
                    value={form.data.key}
                    onChange={(event) =>
                        form.setData('key', event.target.value)
                    }
                    className="bg-background"
                    placeholder={
                        provider?.has_key
                            ? t('settings.ai.provider.savedKeyPlaceholder')
                            : 'sk-...'
                    }
                    autoComplete="off"
                    required={!provider}
                />
                <InputError message={form.errors.key} />
                {provider?.has_key && (
                    <p className="text-xs text-muted-foreground">
                        {t('settings.ai.provider.keyKeepHelp')}
                    </p>
                )}
            </div>

            <div className="grid gap-2">
                <Label htmlFor="provider-model">
                    {t('settings.ai.provider.model')}
                </Label>
                <Input
                    id="provider-model"
                    value={form.data.model}
                    onChange={(event) =>
                        form.setData('model', event.target.value)
                    }
                    className="bg-background"
                    placeholder="gpt-4o"
                    required
                />
                <InputError message={form.errors.model} />
            </div>

            <div className="grid gap-2">
                <Label htmlFor="provider-embeddings-model">
                    {t('settings.ai.provider.embeddingsModel')}
                </Label>
                <Input
                    id="provider-embeddings-model"
                    value={form.data.embeddings_model}
                    onChange={(event) =>
                        form.setData('embeddings_model', event.target.value)
                    }
                    className="bg-background"
                    placeholder="text-embedding-3-small"
                />
                <InputError message={form.errors.embeddings_model} />
                <p className="text-xs text-muted-foreground">
                    {t('settings.ai.provider.embeddingsHelp')}
                </p>
            </div>

            <label className="flex items-center gap-2 text-sm text-foreground">
                <Checkbox
                    checked={form.data.enabled}
                    onCheckedChange={(checked) =>
                        form.setData('enabled', checked === true)
                    }
                />
                {t('settings.ai.provider.active')}
            </label>

            <p className="text-xs text-muted-foreground">
                {t('settings.ai.provider.protocol')}
            </p>

            <div className="flex items-center gap-2">
                <Button
                    type="submit"
                    disabled={form.processing}
                    className="bg-primary font-bold"
                >
                    {provider
                        ? t('common.saveChanges')
                        : t('settings.ai.provider.add')}
                </Button>
                <Button
                    type="button"
                    variant="ghost"
                    onClick={onDone}
                    disabled={form.processing}
                >
                    {t('common.cancel')}
                </Button>
            </div>
        </form>
    );
}

/**
 * Valor centinela de la opción «hereda» del `Select` de primario.
 *
 * Radix no admite `value=""` en un `SelectItem`, así que la cadena vacía se
 * representa con esta clave y se traduce a `[]` al patchear.
 */
const INHERIT_OPTION = '__inherit__';

/** Centinela que deja el `Select` «…respaldo» en su placeholder tras elegir. */
const ADD_BACKUP_OPTION = '__add__';

/** Tope de `provider_chain` en `UpdateAiScopeRequest::rules()` (`max:20`). */
const MAX_CHAIN = 20;

/** Nombre legible de un id de proveedor; los ids huérfanos se muestran como `#id`. */
function providerLabel(providers: ProviderRow[], id: number): string {
    return providers.find((provider) => provider.id === id)?.name ?? `#${id}`;
}

/**
 * Texto de la columna «Estado»: la cadena que el resolver usaría hoy para esa
 * fila, con el filtro de salud ya aplicado. Los ids que ya no existen (proveedor
 * borrado en otra pestaña) se omiten en vez de romper la celda.
 */
function effectiveLabel(
    row: ScopeRow,
    providers: ProviderRow[],
    t: (key: TranslationKey, replacements?: TranslationReplacements) => string,
): string {
    const names = row.effective
        .map((id) => providers.find((provider) => provider.id === id)?.name)
        .filter((name): name is string => Boolean(name));

    return names.length > 0
        ? t('settings.ai.assignments.effective', { names: names.join(' → ') })
        : t('settings.ai.assignments.noProvider');
}

/**
 * Control de cadena de una fila: `Select` de primario + chips de respaldos.
 *
 * El primario NO es un chip: se cambia desde el `Select` y se quita volviendo a
 * la opción de herencia (que deja la fila en `[]`, es decir «hereda de ↑»).
 * Elegir otro proveedor como primario lo mueve al frente y lo saca de donde
 * estuviera entre los respaldos, sin duplicar ids ni perder el resto del orden.
 * Cada cambio emite la cadena completa por `PATCH settings.ai.scopes.update`.
 */
function ScopeChainEditor({
    row,
    providers,
    chain,
    saving,
    error,
    onChange,
}: {
    row: ScopeRow;
    providers: ProviderRow[];
    chain: number[];
    saving: boolean;
    error?: string;
    onChange: (chain: number[]) => void;
}) {
    const { t } = useTranslation();
    const primary = chain[0];
    const backups = chain.slice(1);
    const isGlobal = row.section === 'global';

    // El primario lista todos los proveedores (aunque estén deshabilitados) para
    // que un valor ya persistido siempre tenga una opción que lo represente;
    // el de respaldos sólo ofrece habilitados que todavía no están en la cadena.
    const primaryOptions = providers;
    const backupCandidates = providers.filter(
        (provider) => provider.enabled && !chain.includes(provider.id),
    );

    const setPrimary = (value: string) => {
        if (value === INHERIT_OPTION) {
            onChange([]);

            return;
        }

        const id = Number(value);

        onChange([id, ...chain.filter((current) => current !== id)]);
    };

    const addBackup = (value: string) => {
        if (value === ADD_BACKUP_OPTION || chain.includes(Number(value))) {
            return;
        }

        onChange([...chain, Number(value)]);
    };

    const moveBackup = (index: number, delta: number) => {
        const target = index + delta;

        if (target < 0 || target >= backups.length) {
            return;
        }

        const next = [...backups];

        [next[index], next[target]] = [next[target], next[index]];

        onChange([primary, ...next]);
    };

    const removeBackup = (index: number) => {
        onChange([
            primary,
            ...backups.filter((_, current) => current !== index),
        ]);
    };

    return (
        <div className="flex flex-col items-start gap-2">
            <div className="flex flex-wrap items-center gap-2">
                <Select
                    value={
                        primary === undefined ? INHERIT_OPTION : String(primary)
                    }
                    onValueChange={setPrimary}
                    disabled={saving}
                >
                    <SelectTrigger
                        className="h-8 w-[220px] border-border bg-background text-xs"
                        aria-label={t('settings.ai.assignments.primaryAria', {
                            scope: row.label,
                        })}
                        data-test={`scope-primary-${row.scope}`}
                    >
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value={INHERIT_OPTION}>
                            {isGlobal
                                ? t('settings.ai.assignments.allEnabled')
                                : t('settings.ai.assignments.inherits')}
                        </SelectItem>
                        {primaryOptions.map((provider) => (
                            <SelectItem
                                key={provider.id}
                                value={String(provider.id)}
                            >
                                {provider.name}
                                {provider.enabled
                                    ? ''
                                    : t(
                                          'settings.ai.assignments.disabledSuffix',
                                      )}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>

                {primary !== undefined && (
                    <Select
                        value={ADD_BACKUP_OPTION}
                        onValueChange={addBackup}
                        disabled={
                            saving ||
                            chain.length >= MAX_CHAIN ||
                            backupCandidates.length === 0
                        }
                    >
                        <SelectTrigger
                            className="h-8 w-[150px] border-border bg-background text-xs text-muted-foreground"
                            aria-label={t(
                                'settings.ai.assignments.addBackupAria',
                                {
                                    scope: row.label,
                                },
                            )}
                            data-test={`scope-add-backup-${row.scope}`}
                        >
                            <SelectValue
                                placeholder={t(
                                    'settings.ai.assignments.backupPlaceholder',
                                )}
                            />
                        </SelectTrigger>
                        <SelectContent>
                            {backupCandidates.map((provider) => (
                                <SelectItem
                                    key={provider.id}
                                    value={String(provider.id)}
                                >
                                    {provider.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                )}

                {saving && (
                    <Spinner className="size-3.5 text-muted-foreground" />
                )}
            </div>

            {backups.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                    {backups.map((id, index) => {
                        const name = providerLabel(providers, id);

                        return (
                            <span
                                key={id}
                                className="inline-flex items-center gap-0.5 rounded-md border border-border bg-background px-1.5 py-0.5 text-xs text-foreground"
                            >
                                {name}
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="h-5 w-5 p-0 text-muted-foreground hover:text-foreground"
                                    disabled={saving || index === 0}
                                    onClick={() => moveBackup(index, -1)}
                                    aria-label={t(
                                        'settings.ai.assignments.moveUp',
                                        { name },
                                    )}
                                >
                                    <span className="material-symbols-outlined text-[13px]">
                                        arrow_upward
                                    </span>
                                </Button>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="h-5 w-5 p-0 text-muted-foreground hover:text-foreground"
                                    disabled={
                                        saving || index === backups.length - 1
                                    }
                                    onClick={() => moveBackup(index, 1)}
                                    aria-label={t(
                                        'settings.ai.assignments.moveDown',
                                        { name },
                                    )}
                                >
                                    <span className="material-symbols-outlined text-[13px]">
                                        arrow_downward
                                    </span>
                                </Button>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="h-5 w-5 p-0 text-muted-foreground hover:text-destructive"
                                    disabled={saving}
                                    onClick={() => removeBackup(index)}
                                    aria-label={t(
                                        'settings.ai.assignments.remove',
                                        { name },
                                    )}
                                    data-test={`scope-remove-backup-${row.scope}-${id}`}
                                >
                                    <span className="material-symbols-outlined text-[13px]">
                                        close
                                    </span>
                                </Button>
                            </span>
                        );
                    })}
                </div>
            )}

            {error && <InputError className="text-xs" message={error} />}
        </div>
    );
}

/**
 * Pestaña «Asignaciones»: matriz jerárquica de scopes (global → superficies →
 * módulos) con la cadena persistida y la cadena que el resolver usaría hoy.
 *
 * El estado local es un mapa `scope → chain[]` sembrado desde la prop `scopes`
 * y re-sincronizado en render cuando Inertia trae props nuevas (tras cada PATCH
 * o si otra pestaña cambió algo). Cada edición hace un PATCH optimista y, si el
 * backend rechaza la cadena, el error de `provider_chain` queda en la fila y el
 * re-seed de las props la revierte al valor del servidor.
 */
function AssignmentsTab({
    providers,
    scopes,
}: {
    providers: ProviderRow[];
    scopes: ScopeRow[];
}) {
    const { t } = useTranslation();
    const chainsFrom = (rows: ScopeRow[]) =>
        Object.fromEntries(rows.map((row) => [row.scope, row.chain]));

    const [synced, setSynced] = useState<ScopeRow[]>(scopes);
    const [chains, setChains] = useState<Record<string, number[]>>(() =>
        chainsFrom(scopes),
    );
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [savingScope, setSavingScope] = useState<string | null>(null);

    // Las props cambiaron (respuesta del PATCH o recarga): la fila vuelve al
    // valor del servidor, que es la única fuente de verdad de la cadena.
    if (synced !== scopes) {
        setSynced(scopes);
        setChains(chainsFrom(scopes));
    }

    const persist = (scope: string, next: number[]) => {
        setChains((current) => ({ ...current, [scope]: next }));
        setErrors((current) => {
            const rest = { ...current };

            delete rest[scope];

            return rest;
        });
        setSavingScope(scope);

        router.patch(
            updateScope.url({ scope }),
            { provider_chain: next },
            {
                preserveScroll: true,
                onSuccess: () => setSavingScope(null),
                onError: (validationErrors) => {
                    setSavingScope(null);
                    setErrors((current) => ({
                        ...current,
                        [scope]:
                            validationErrors.provider_chain ??
                            t('settings.ai.assignments.saveError'),
                    }));
                },
            },
        );
    };

    const groups: {
        key: ScopeRow['section'];
        title: string;
        rows: ScopeRow[];
    }[] = [
        { key: 'global', title: t('settings.ai.sections.global'), rows: [] },
        { key: 'surface', title: t('settings.ai.sections.surface'), rows: [] },
        { key: 'module', title: t('settings.ai.sections.module'), rows: [] },
    ];

    for (const row of scopes) {
        groups.find((group) => group.key === row.section)?.rows.push(row);
    }

    return (
        <div className="space-y-4 rounded-xl border border-border bg-card p-4">
            <div>
                <h3 className="flex items-center gap-2 text-sm font-black tracking-widest text-foreground uppercase">
                    <span className="material-symbols-outlined text-[18px] text-primary">
                        account_tree
                    </span>
                    {t('settings.ai.tabs.assignments')}
                </h3>
                <p className="text-xs text-muted-foreground">
                    {t('settings.ai.assignments.description')}
                </p>
            </div>

            {providers.length === 0 ? (
                <div className="flex flex-col items-center gap-3 py-10 text-center">
                    <span className="material-symbols-outlined text-[40px] text-primary">
                        account_tree
                    </span>
                    <p className="text-sm text-muted-foreground">
                        {t('settings.ai.assignments.empty')}
                    </p>
                </div>
            ) : (
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>
                                {t('settings.ai.assignments.colScope')}
                            </TableHead>
                            <TableHead>
                                {t('settings.ai.assignments.colChain')}
                            </TableHead>
                            <TableHead>
                                {t('settings.ai.assignments.colStatus')}
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {groups.map((group) =>
                            group.rows.length === 0 ? null : (
                                <Fragment key={group.key}>
                                    <TableRow className="hover:bg-transparent">
                                        <TableCell
                                            colSpan={3}
                                            className="bg-background/60 py-1.5"
                                        >
                                            <span className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                                {group.title}
                                            </span>
                                        </TableCell>
                                    </TableRow>
                                    {group.rows.map((row) => (
                                        <TableRow key={row.scope}>
                                            <TableCell className="align-top">
                                                <span className="block font-medium text-foreground">
                                                    {row.label}
                                                </span>
                                                <span className="block font-mono text-[10px] text-muted-foreground">
                                                    {row.scope}
                                                </span>
                                            </TableCell>
                                            <TableCell className="align-top">
                                                <ScopeChainEditor
                                                    row={row}
                                                    providers={providers}
                                                    chain={
                                                        chains[row.scope] ??
                                                        row.chain
                                                    }
                                                    saving={
                                                        savingScope ===
                                                        row.scope
                                                    }
                                                    error={errors[row.scope]}
                                                    onChange={(next) =>
                                                        persist(row.scope, next)
                                                    }
                                                />
                                            </TableCell>
                                            <TableCell className="align-top">
                                                <span className="text-xs text-muted-foreground">
                                                    {effectiveLabel(
                                                        row,
                                                        providers,
                                                        t,
                                                    )}
                                                </span>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </Fragment>
                            ),
                        )}
                    </TableBody>
                </Table>
            )}
        </div>
    );
}

/**
 * Tope de caracteres por capa.
 *
 * Espejo de `AiPromptComposer::MAX_CHARS` (el que aplica
 * `UpdateAiScopeRequest::rules()`); el backend sigue siendo la autoridad y el
 * contador sólo evita el viaje de ida y vuelta cuando el texto ya excede.
 */
const MAX_PROMPT_CHARS = 8000;

/** Margen desde el que el contador pasa a avisar, en caracteres. */
const PROMPT_WARN_CHARS = 7200;

/**
 * Scope sin prompt editable.
 *
 * `surface:embeddings` no compone instrucciones: sólo genera vectores, así que
 * la pestaña lo oculta en vez de ofrecer una capa que el agente nunca lee. El
 * enum no se replica acá — el filtro trabaja sobre el valor, no sobre la lista.
 */
const PROMPT_HIDDEN_SCOPE = 'surface:embeddings';

/** Scope inicial de la pestaña mientras haya filas de la prop `scopes`. */
const DEFAULT_PROMPT_SCOPE = 'global';

/**
 * Orden de las secciones del `Select` de scope, con el copy de cada una.
 *
 * Las filas salen de la prop `scopes` (que ya viene en el orden de
 * `AiScope::cases()` y trae `label` del enum), así que la lista de módulos y
 * superficies nunca se duplica en el frontend.
 */
const PROMPT_SECTIONS: {
    key: ScopeRow['section'];
    titleKey: TranslationKey;
}[] = [
    { key: 'global', titleKey: 'settings.ai.sections.global' },
    { key: 'surface', titleKey: 'settings.ai.sections.surface' },
    { key: 'module', titleKey: 'settings.ai.sections.module' },
];

/**
 * Pestaña «Prompts»: una capa editable por scope con su contador y la vista
 * previa del prompt compuesto.
 *
 * `surface:embeddings` queda fuera (no compone instrucciones). Para el scope
 * elegido se edita `scopes[scope].prompt` y se persiste con
 * `PATCH settings.ai.scopes.update`; un texto vacío viaja como `''` y el backend
 * lo guarda como `null`, que es exactamente lo que hace «Vaciar capa».
 *
 * La capa se guarda bajo demanda (botón «Guardar capa»), no en cada tecla: es
 * texto de hasta 8.000 caracteres y la escritura automática dispararía un PATCH
 * por pulsación.
 */
function PromptsTab({ scopes }: { scopes: ScopeRow[] }) {
    const { t } = useTranslation();
    const promptsFrom = (rows: ScopeRow[]) =>
        Object.fromEntries(
            rows
                .filter((row) => row.scope !== PROMPT_HIDDEN_SCOPE)
                .map((row) => [row.scope, row.prompt ?? '']),
        );

    const editable = scopes.filter((row) => row.scope !== PROMPT_HIDDEN_SCOPE);

    const [synced, setSynced] = useState<ScopeRow[]>(scopes);
    const [scope, setScope] = useState<string>(
        editable.some((row) => row.scope === DEFAULT_PROMPT_SCOPE)
            ? DEFAULT_PROMPT_SCOPE
            : (editable[0]?.scope ?? DEFAULT_PROMPT_SCOPE),
    );
    const [drafts, setDrafts] = useState<Record<string, string>>(() =>
        promptsFrom(scopes),
    );
    const [error, setError] = useState<string | undefined>(undefined);
    const [saving, setSaving] = useState(false);
    const [previewOpen, setPreviewOpen] = useState(false);
    const [preview, setPreview] = useState<{
        text: string;
        error: string | null;
    } | null>(null);
    const [previewLoading, setPreviewLoading] = useState(false);

    // Las props cambiaron (respuesta del PATCH o recarga): la capa vuelve al
    // valor del servidor, que es la única fuente de verdad.
    if (synced !== scopes) {
        setSynced(scopes);
        setDrafts(promptsFrom(scopes));
    }

    const row = scopes.find((candidate) => candidate.scope === scope);
    const draft = drafts[scope] ?? row?.prompt ?? '';
    const length = draft.length;
    const over = length > MAX_PROMPT_CHARS;
    const warning = !over && length >= PROMPT_WARN_CHARS;
    const dirty = draft !== (row?.prompt ?? '');

    /**
     * Compone el prompt final de un scope y lo pinta en la vista previa.
     *
     * Va por `fetch` y no por Inertia a propósito: la respuesta es
     * `{preview}` y el endpoint siempre responde 200, así que se pinta sin
     * navegación ni recargar las props de la página. Es idempotente, así que
     * el trigger, el cambio de scope y el guardado tras un PATCH la comparten.
     */
    const loadPreviewFor = async (target: string) => {
        setPreviewLoading(true);

        try {
            const response = await fetch(previewPrompt.url(), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    ...csrfHeaders(),
                },
                body: JSON.stringify({ scope: target }),
            });

            if (!response.ok) {
                const payload = await response.json().catch(() => null);

                setPreview({
                    text: '',
                    error:
                        payload?.message ??
                        t('settings.ai.prompts.previewError', {
                            status: response.status,
                        }),
                });

                return;
            }

            const payload: { preview?: string } = await response.json();

            setPreview({ text: payload.preview ?? '', error: null });
        } catch {
            setPreview({
                text: '',
                error: t('settings.ai.prompts.serverError'),
            });
        } finally {
            setPreviewLoading(false);
        }
    };

    // Al cambiar de scope se recompone: la preview de otra capa no sirve.
    const selectScope = (next: string) => {
        setScope(next);
        setError(undefined);
        void loadPreviewFor(next);
    };

    /**
     * Persiste la capa del scope elegido. `prompt: ''` es la señal de «vaciar»:
     * `updateScope` la convierte en `null` antes de escribir.
     */
    const persist = (value: string) => {
        setError(undefined);
        setSaving(true);

        router.patch(
            updateScope.url({ scope }),
            { prompt: value },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setSaving(false);
                    void loadPreviewFor(scope);
                },
                onError: (validationErrors) => {
                    setSaving(false);
                    setError(
                        validationErrors.prompt ??
                            t('settings.ai.prompts.saveError'),
                    );
                },
            },
        );
    };

    return (
        <div className="space-y-4 rounded-xl border border-border bg-card p-4">
            <div>
                <h3 className="flex items-center gap-2 text-sm font-black tracking-widest text-foreground uppercase">
                    <span className="material-symbols-outlined text-[18px] text-primary">
                        edit_note
                    </span>
                    {t('settings.ai.tabs.prompts')}
                </h3>
                <p className="text-xs text-muted-foreground">
                    {t('settings.ai.prompts.description')}
                </p>
            </div>

            {editable.length === 0 ? (
                <div className="flex flex-col items-center gap-3 py-10 text-center">
                    <span className="material-symbols-outlined text-[40px] text-primary">
                        edit_note
                    </span>
                    <p className="text-sm text-muted-foreground">
                        {t('settings.ai.prompts.empty')}
                    </p>
                </div>
            ) : (
                <>
                    <div className="grid gap-2">
                        <Label htmlFor="prompt-scope">
                            {t('settings.ai.prompts.scope')}
                        </Label>
                        <Select
                            value={scope}
                            onValueChange={selectScope}
                            disabled={saving}
                        >
                            <SelectTrigger
                                id="prompt-scope"
                                className="h-9 w-full border-border bg-background text-sm sm:w-[320px]"
                                aria-label={t('settings.ai.prompts.scopeAria')}
                                data-test="prompt-scope"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {PROMPT_SECTIONS.map((section) => {
                                    const rows = editable.filter(
                                        (candidate) =>
                                            candidate.section === section.key,
                                    );

                                    return rows.length === 0 ? null : (
                                        <SelectGroup key={section.key}>
                                            <SelectLabel>
                                                {t(section.titleKey)}
                                            </SelectLabel>
                                            {rows.map((candidate) => (
                                                <SelectItem
                                                    key={candidate.scope}
                                                    value={candidate.scope}
                                                >
                                                    {candidate.label}
                                                </SelectItem>
                                            ))}
                                        </SelectGroup>
                                    );
                                })}
                            </SelectContent>
                        </Select>
                        <p className="text-xs text-muted-foreground">
                            {row?.label} ·{' '}
                            <span className="font-mono">{row?.scope}</span>
                        </p>
                    </div>

                    <div className="grid gap-2">
                        <div className="flex items-center justify-between gap-2">
                            <Label htmlFor="prompt-layer">
                                {t('settings.ai.prompts.layer')}
                            </Label>
                            <span
                                className={`font-mono text-xs ${
                                    over
                                        ? 'text-destructive'
                                        : warning
                                          ? 'text-primary'
                                          : 'text-muted-foreground'
                                }`}
                                data-test="prompt-counter"
                            >
                                {length}/{MAX_PROMPT_CHARS}
                            </span>
                        </div>

                        <Textarea
                            id="prompt-layer"
                            value={draft}
                            onChange={(event) =>
                                setDrafts((current) => ({
                                    ...current,
                                    [scope]: event.target.value,
                                }))
                            }
                            rows={8}
                            placeholder={t('settings.ai.prompts.placeholder')}
                            aria-invalid={over}
                            className={`bg-background text-sm ${over ? 'border-destructive' : warning ? 'border-primary' : ''}`}
                            disabled={saving}
                            data-test="prompt-textarea"
                        />

                        <InputError className="text-xs" message={error} />

                        {over && (
                            <p className="text-xs text-destructive">
                                {t('settings.ai.prompts.overLimit', {
                                    max: MAX_PROMPT_CHARS,
                                })}
                            </p>
                        )}

                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                type="button"
                                className="bg-primary font-bold"
                                onClick={() => persist(draft)}
                                disabled={saving || over || !dirty}
                                data-test="prompt-save"
                            >
                                {saving && <Spinner className="size-3.5" />}
                                {t('settings.ai.prompts.save')}
                            </Button>

                            <Button
                                type="button"
                                variant="ghost"
                                className="text-destructive hover:text-destructive"
                                onClick={() => persist('')}
                                disabled={saving || draft === ''}
                                data-test="prompt-clear"
                            >
                                <span className="material-symbols-outlined text-[16px]">
                                    delete_sweep
                                </span>
                                {t('settings.ai.prompts.clear')}
                            </Button>

                            {!dirty && !saving && (
                                <span className="text-xs text-muted-foreground">
                                    {t('settings.ai.prompts.noChanges')}
                                </span>
                            )}
                        </div>

                        <p className="text-xs text-muted-foreground">
                            {t('settings.ai.prompts.clearHelp')}
                        </p>
                    </div>

                    <Collapsible
                        open={previewOpen}
                        onOpenChange={(open) => {
                            setPreviewOpen(open);

                            if (open && preview === null) {
                                void loadPreviewFor(scope);
                            }
                        }}
                        className="rounded-lg border border-border bg-background"
                    >
                        <CollapsibleTrigger
                            className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-black tracking-widest text-foreground uppercase hover:text-primary"
                            data-test="prompt-preview-toggle"
                        >
                            <span className="material-symbols-outlined text-[16px] text-primary">
                                visibility
                            </span>
                            {t('settings.ai.prompts.previewTitle')}
                            {previewLoading && (
                                <Spinner className="size-3.5 text-muted-foreground" />
                            )}
                        </CollapsibleTrigger>

                        <CollapsibleContent className="border-t border-border">
                            <div className="space-y-2 p-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="text-xs text-muted-foreground">
                                        {t(
                                            'settings.ai.prompts.previewDescription',
                                            {
                                                scope: row?.label ?? '',
                                            },
                                        )}
                                    </p>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="text-xs"
                                        onClick={() =>
                                            void loadPreviewFor(scope)
                                        }
                                        disabled={previewLoading}
                                        data-test="prompt-preview-refresh"
                                    >
                                        <span className="material-symbols-outlined text-[16px]">
                                            refresh
                                        </span>
                                        {t(
                                            'settings.ai.prompts.refreshPreview',
                                        )}
                                    </Button>
                                </div>

                                {previewLoading && preview === null ? (
                                    <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
                                        <Spinner className="size-3.5" />
                                        {t('settings.ai.prompts.composing')}
                                    </div>
                                ) : preview?.error ? (
                                    <p className="text-xs text-destructive">
                                        {preview.error}
                                    </p>
                                ) : (
                                    <pre
                                        className="max-h-[320px] overflow-auto rounded-md border border-border bg-card p-3 font-mono text-xs break-words whitespace-pre-wrap text-foreground"
                                        data-test="prompt-preview"
                                    >
                                        {preview?.text ||
                                            t('settings.ai.prompts.noPreview')}
                                    </pre>
                                )}
                            </div>
                        </CollapsibleContent>
                    </Collapsible>
                </>
            )}
        </div>
    );
}

export default function AiSettings({
    ai,
    providers,
    scopes,
}: AiSettingsPageProps) {
    const { t } = useTranslation();
    const { flash } = usePage<SharedData & AiSettingsPageProps>().props;

    // `provider: null` + `open: true` = modo create.
    const [sheet, setSheet] = useState<{
        open: boolean;
        provider: ProviderRow | null;
    }>({
        open: false,
        provider: null,
    });
    const [testingId, setTestingId] = useState<number | null>(null);
    const [testResults, setTestResults] = useState<Record<number, TestResult>>(
        {},
    );
    const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

    const closeSheet = () => setSheet({ open: false, provider: null });

    /**
     * Sonda de conexión. No pasa por Inertia a propósito: el endpoint siempre
     * responde 200 (con `ok: false` si falló) para que el resultado se pueda
     * pintar en la fila sin recargar, y así el throttle de 30/min tampoco
     * ensucia la navegación.
     */
    const runTest = async (provider: ProviderRow) => {
        setTestingId(provider.id);
        setTestResults((previous) => {
            const next = { ...previous };
            delete next[provider.id];

            return next;
        });

        const record = (result: TestResult) =>
            setTestResults((previous) => ({
                ...previous,
                [provider.id]: result,
            }));

        try {
            const response = await fetch(
                testRoute.url({ provider: provider.id }),
                {
                    method: 'POST',
                    headers: {
                        'X-Requested-With': 'XMLHttpRequest',
                        Accept: 'application/json',
                        ...csrfHeaders(),
                    },
                },
            );

            if (!response.ok) {
                const payload = await response.json().catch(() => null);

                record({
                    ok: false,
                    ms: 0,
                    error:
                        payload?.message ??
                        (response.status === 429
                            ? t('settings.ai.test.tooMany')
                            : `Error ${response.status}`),
                });

                return;
            }

            const payload: TestResult = await response.json();

            record({
                ok: payload.ok === true,
                ms: payload.ms,
                error: payload.error ?? null,
            });
        } catch {
            record({
                ok: false,
                ms: 0,
                error: t('settings.ai.prompts.serverError'),
            });
        } finally {
            setTestingId(null);
            // La sonda movió el circuit breaker: los badges de estado y las
            // cadenas efectivas quedaron desactualizados.
            router.reload({ only: ['providers', 'scopes'] });
        }
    };

    const toggleEnabled = (provider: ProviderRow, enabled: boolean) => {
        router.patch(
            update.url({ provider: provider.id }),
            { enabled },
            { preserveScroll: true },
        );
    };

    const remove = (provider: ProviderRow) => {
        router.delete(destroy.url({ provider: provider.id }), {
            preserveScroll: true,
        });
        setConfirmDeleteId(null);
    };

    return (
        <>
            <Head title={t('settings.ai.metaTitle')} />

            <h1 className="sr-only">{t('settings.ai.srTitle')}</h1>

            <>
                <div className="space-y-6">
                    <Heading
                        variant="small"
                        title={t('settings.ai.title')}
                        description={t('settings.ai.description')}
                    />

                    {flash?.success && (
                        <div className="rounded-xl border border-primary/30 bg-primary/10 p-3 text-sm text-primary">
                            {flash.success}
                        </div>
                    )}

                    <Form
                        {...AiSettingsController.update.form()}
                        options={{
                            preserveScroll: true,
                        }}
                        transform={(data) => ({
                            ...data,
                            ai_enabled:
                                data.ai_enabled === 'on' ||
                                data.ai_enabled === true,
                        })}
                        className="space-y-6"
                    >
                        {({ processing, recentlySuccessful, errors }) => (
                            <>
                                <div className="space-y-4 rounded-xl border border-border bg-card p-4">
                                    <h3 className="flex items-center gap-2 text-sm font-black tracking-widest text-foreground uppercase">
                                        <span className="material-symbols-outlined text-[18px] text-primary">
                                            power_settings_new
                                        </span>
                                        {t('settings.ai.enable.title')}
                                    </h3>

                                    <div className="flex items-center gap-3">
                                        <Checkbox
                                            id="ai_enabled"
                                            name="ai_enabled"
                                            defaultChecked={ai.ai_enabled}
                                        />
                                        <Label
                                            htmlFor="ai_enabled"
                                            className="cursor-pointer"
                                        >
                                            {t('settings.ai.enable.label')}
                                        </Label>
                                    </div>
                                    <InputError
                                        className="mt-2"
                                        message={errors.ai_enabled}
                                    />
                                    <p className="text-xs text-muted-foreground">
                                        {t('settings.ai.enable.description')}
                                    </p>
                                </div>

                                <div className="space-y-4 rounded-xl border border-border bg-card p-4">
                                    <h3 className="flex items-center gap-2 text-sm font-black tracking-widest text-foreground uppercase">
                                        <span className="material-symbols-outlined text-[18px] text-primary">
                                            travel_explore
                                        </span>
                                        {t('settings.ai.tavily.title')}
                                    </h3>

                                    <div className="grid gap-2">
                                        <Label htmlFor="tavily_api_key">
                                            {t('settings.ai.tavily.key')}
                                        </Label>
                                        <Input
                                            id="tavily_api_key"
                                            name="tavily_api_key"
                                            type="password"
                                            className="mt-1 block w-full bg-background"
                                            defaultValue=""
                                            placeholder={ai.tavily_placeholder}
                                            autoComplete="off"
                                        />
                                        <InputError
                                            className="mt-2"
                                            message={errors.tavily_api_key}
                                        />
                                        <p className="text-xs text-muted-foreground">
                                            {t('settings.ai.tavily.helpPrefix')}{' '}
                                            <a
                                                href="https://tavily.com"
                                                target="_blank"
                                                rel="noreferrer"
                                                className="text-primary hover:underline"
                                            >
                                                tavily.com
                                            </a>
                                            {t('settings.ai.tavily.helpSuffix')}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-4">
                                    <Button
                                        disabled={processing}
                                        data-test="update-ai-settings-button"
                                    >
                                        {t('settings.ai.save')}
                                    </Button>

                                    <Transition
                                        show={recentlySuccessful}
                                        enter="transition ease-in-out"
                                        enterFrom="opacity-0"
                                        leave="transition ease-in-out"
                                        leaveTo="opacity-0"
                                    >
                                        <p className="text-sm text-neutral-600">
                                            {t('common.saved')}
                                        </p>
                                    </Transition>
                                </div>
                            </>
                        )}
                    </Form>

                    <Tabs defaultValue="providers" className="space-y-4">
                        <TabsList className="border border-border bg-card">
                            <TabsTrigger value="providers">
                                {t('settings.ai.tabs.providers')}
                            </TabsTrigger>
                            <TabsTrigger value="assignments">
                                {t('settings.ai.tabs.assignments')}
                            </TabsTrigger>
                            <TabsTrigger value="prompts">
                                {t('settings.ai.tabs.prompts')}
                            </TabsTrigger>
                        </TabsList>

                        <TabsContent value="providers" className="space-y-3">
                            <div className="space-y-4 rounded-xl border border-border bg-card p-4">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <h3 className="flex items-center gap-2 text-sm font-black tracking-widest text-foreground uppercase">
                                            <span className="material-symbols-outlined text-[18px] text-primary">
                                                dns
                                            </span>
                                            {t('settings.ai.tabs.providers')}
                                        </h3>
                                        <p className="text-xs text-muted-foreground">
                                            {t(
                                                'settings.ai.providers.description',
                                            )}
                                        </p>
                                    </div>

                                    {providers.length > 0 && (
                                        <Button
                                            onClick={() =>
                                                setSheet({
                                                    open: true,
                                                    provider: null,
                                                })
                                            }
                                            className="bg-primary font-bold"
                                        >
                                            <span className="material-symbols-outlined text-[18px]">
                                                add
                                            </span>
                                            {t('settings.ai.provider.add')}
                                        </Button>
                                    )}
                                </div>

                                {providers.length === 0 ? (
                                    <div className="flex flex-col items-center gap-3 py-10 text-center">
                                        <span className="material-symbols-outlined text-[40px] text-primary">
                                            dns
                                        </span>
                                        <p className="text-sm text-muted-foreground">
                                            {t('settings.ai.providers.empty')}
                                        </p>
                                        <Button
                                            onClick={() =>
                                                setSheet({
                                                    open: true,
                                                    provider: null,
                                                })
                                            }
                                            className="bg-primary font-bold"
                                        >
                                            <span className="material-symbols-outlined text-[18px]">
                                                add
                                            </span>
                                            {t('settings.ai.provider.add')}
                                        </Button>
                                    </div>
                                ) : (
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>
                                                    {t(
                                                        'settings.ai.providers.colName',
                                                    )}
                                                </TableHead>
                                                <TableHead>
                                                    {t(
                                                        'settings.ai.providers.colModel',
                                                    )}
                                                </TableHead>
                                                <TableHead>
                                                    {t(
                                                        'settings.ai.providers.colUrl',
                                                    )}
                                                </TableHead>
                                                <TableHead>
                                                    {t(
                                                        'settings.ai.providers.colStatus',
                                                    )}
                                                </TableHead>
                                                <TableHead className="text-right">
                                                    {t(
                                                        'settings.ai.providers.colActions',
                                                    )}
                                                </TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {providers.map((provider) => {
                                                const status = providerStatus(
                                                    provider,
                                                    t,
                                                );
                                                const result =
                                                    testResults[provider.id];
                                                const testing =
                                                    testingId === provider.id;

                                                return (
                                                    <TableRow key={provider.id}>
                                                        <TableCell className="font-medium text-foreground">
                                                            {provider.name}
                                                        </TableCell>
                                                        <TableCell className="text-muted-foreground">
                                                            {provider.model}
                                                        </TableCell>
                                                        <TableCell>
                                                            <span
                                                                className="block max-w-[180px] truncate text-muted-foreground"
                                                                title={
                                                                    provider.url
                                                                }
                                                            >
                                                                {provider.url}
                                                            </span>
                                                        </TableCell>
                                                        <TableCell>
                                                            <div className="flex flex-col items-start gap-1">
                                                                <Badge
                                                                    variant="outline"
                                                                    className={
                                                                        status.className
                                                                    }
                                                                    title={
                                                                        provider
                                                                            .health
                                                                            ?.last_error ??
                                                                        undefined
                                                                    }
                                                                >
                                                                    {
                                                                        status.label
                                                                    }
                                                                </Badge>

                                                                {result && (
                                                                    <Badge
                                                                        variant="outline"
                                                                        className={`max-w-[220px] ${
                                                                            result.ok
                                                                                ? 'border-border text-foreground'
                                                                                : 'border-destructive/40 text-destructive'
                                                                        }`}
                                                                        title={
                                                                            result.error ??
                                                                            undefined
                                                                        }
                                                                    >
                                                                        {result.ok
                                                                            ? '✓'
                                                                            : '✗'}{' '}
                                                                        <span className="truncate">
                                                                            {result.ok
                                                                                ? `${result.ms}ms`
                                                                                : (result.error ??
                                                                                  t(
                                                                                      'settings.ai.providers.testFailed',
                                                                                  ))}
                                                                        </span>
                                                                    </Badge>
                                                                )}
                                                            </div>
                                                        </TableCell>
                                                        <TableCell>
                                                            <div className="flex items-center justify-end gap-1">
                                                                <Checkbox
                                                                    checked={
                                                                        provider.enabled
                                                                    }
                                                                    onCheckedChange={(
                                                                        checked,
                                                                    ) =>
                                                                        toggleEnabled(
                                                                            provider,
                                                                            checked ===
                                                                                true,
                                                                        )
                                                                    }
                                                                    aria-label={t(
                                                                        'settings.ai.providers.toggleAria',
                                                                        {
                                                                            name: provider.name,
                                                                        },
                                                                    )}
                                                                />

                                                                <Button
                                                                    type="button"
                                                                    variant="outline"
                                                                    size="sm"
                                                                    className="border-border bg-transparent"
                                                                    onClick={() =>
                                                                        void runTest(
                                                                            provider,
                                                                        )
                                                                    }
                                                                    disabled={
                                                                        testing
                                                                    }
                                                                    data-test={`test-provider-${provider.id}`}
                                                                >
                                                                    {testing ? (
                                                                        <Spinner />
                                                                    ) : (
                                                                        <span className="material-symbols-outlined text-[16px]">
                                                                            network_check
                                                                        </span>
                                                                    )}
                                                                    {t(
                                                                        'settings.ai.providers.test',
                                                                    )}
                                                                </Button>

                                                                <Button
                                                                    type="button"
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    onClick={() =>
                                                                        setSheet(
                                                                            {
                                                                                open: true,
                                                                                provider,
                                                                            },
                                                                        )
                                                                    }
                                                                    data-test={`edit-provider-${provider.id}`}
                                                                >
                                                                    <span className="material-symbols-outlined text-[16px]">
                                                                        edit
                                                                    </span>
                                                                    {t(
                                                                        'common.edit',
                                                                    )}
                                                                </Button>

                                                                {confirmDeleteId ===
                                                                provider.id ? (
                                                                    <>
                                                                        <Button
                                                                            type="button"
                                                                            size="sm"
                                                                            variant="destructive"
                                                                            onClick={() =>
                                                                                remove(
                                                                                    provider,
                                                                                )
                                                                            }
                                                                        >
                                                                            {t(
                                                                                'common.confirm',
                                                                            )}
                                                                        </Button>
                                                                        <Button
                                                                            type="button"
                                                                            size="sm"
                                                                            variant="ghost"
                                                                            onClick={() =>
                                                                                setConfirmDeleteId(
                                                                                    null,
                                                                                )
                                                                            }
                                                                        >
                                                                            {t(
                                                                                'common.cancel',
                                                                            )}
                                                                        </Button>
                                                                    </>
                                                                ) : (
                                                                    <Button
                                                                        type="button"
                                                                        variant="ghost"
                                                                        size="sm"
                                                                        className="text-destructive hover:text-destructive"
                                                                        onClick={() =>
                                                                            setConfirmDeleteId(
                                                                                provider.id,
                                                                            )
                                                                        }
                                                                        aria-label={t(
                                                                            'settings.ai.providers.deleteAria',
                                                                            {
                                                                                name: provider.name,
                                                                            },
                                                                        )}
                                                                        data-test={`delete-provider-${provider.id}`}
                                                                    >
                                                                        <span className="material-symbols-outlined text-[16px]">
                                                                            delete
                                                                        </span>
                                                                    </Button>
                                                                )}
                                                            </div>
                                                        </TableCell>
                                                    </TableRow>
                                                );
                                            })}
                                        </TableBody>
                                    </Table>
                                )}
                            </div>
                        </TabsContent>

                        <TabsContent value="assignments" className="space-y-3">
                            <AssignmentsTab
                                providers={providers}
                                scopes={scopes}
                            />
                        </TabsContent>

                        <TabsContent value="prompts" className="space-y-3">
                            <PromptsTab scopes={scopes} />
                        </TabsContent>
                    </Tabs>
                </div>
            </>

            <Sheet
                open={sheet.open}
                onOpenChange={(open) => {
                    if (!open) {
                        closeSheet();
                    }
                }}
            >
                <SheetContent className="overflow-y-auto border-border bg-background">
                    <SheetHeader>
                        <SheetTitle className="text-base font-bold">
                            {sheet.provider
                                ? t('settings.ai.sheet.editTitle')
                                : t('settings.ai.sheet.createTitle')}
                        </SheetTitle>
                        <SheetDescription>
                            {sheet.provider
                                ? t('settings.ai.sheet.editDescription')
                                : t('settings.ai.sheet.createDescription')}
                        </SheetDescription>
                    </SheetHeader>

                    <ProviderSheetForm
                        key={
                            sheet.provider
                                ? `edit-${sheet.provider.id}`
                                : 'create'
                        }
                        provider={sheet.provider}
                        onDone={closeSheet}
                    />
                </SheetContent>
            </Sheet>
        </>
    );
}
