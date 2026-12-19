import { Head, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import AuthModal from '@/components/inspiration/AuthModal';
import { sourceLabel } from '@/components/inspiration/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { csrfHeaders } from '@/lib/csrf';
import { useTranslation } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import inspiration from '@/routes/inspiration';
import type { SharedData } from '@/types';

export interface InspirationSourceRow {
    key: string;
    label: string;
    needs_key: boolean;
    credential_fields: string[];
    has_key: boolean;
    configured: boolean;
    enabled: boolean;
    has_tier3_notice: boolean;
    has_auth?: boolean;
    auth_type?: string | null;
    auth_invalid?: boolean;
}

export interface InspirationSettingsBag {
    enabled_sources: string[];
    maturity: boolean;
    zerochan_ua: string | null;
    acknowledged_tier3: string[];
}

export interface InspirationSettingsPageProps {
    sources: InspirationSourceRow[];
    settings: InspirationSettingsBag;
    auth_sources: string[];
    flash?: { success?: string | null; error?: string | null };
}

interface TestResult {
    ok: boolean;
    message?: string;
}

/**
 * Draft-state key for one credential input, e.g. `discogs::token`.
 */
function draftKey(source: string, field: string): string {
    return `${source}::${field}`;
}

function authSourceLabel(source: string): string {
    return sourceLabel(source);
}

/**
 * Credential fields the backend expects for `keys.{source}`. The server always
 * sends at least one field for a source that needs a key; the `key` fallback
 * keeps older/cached payloads working.
 */
function credentialFieldsFor(source: InspirationSourceRow): string[] {
    return source.credential_fields && source.credential_fields.length > 0
        ? source.credential_fields
        : ['key'];
}

/**
 * Whether the row can accept credentials. Sources whose key is optional (e.g.
 * Wallhaven, where the key unlocks sketchy/NSFW) expose `credential_fields`
 * without `needs_key`; stale payloads fall back to the needs-key flag.
 */
function hasCredentialFields(source: InspirationSourceRow): boolean {
    if (source.credential_fields && source.credential_fields.length > 0) {
        return true;
    }

    return source.needs_key === true;
}

/**
 * Minimal accessible switch (no dedicated UI primitive exists in the repo).
 *
 * Renders a native button with `role="switch"` so it stays keyboard- and
 * screen-reader-friendly.
 */
function Switch({
    checked,
    onCheckedChange,
    disabled = false,
    label,
}: {
    checked: boolean;
    onCheckedChange: (checked: boolean) => void;
    disabled?: boolean;
    label: string;
}) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            disabled={disabled}
            onClick={() => onCheckedChange(!checked)}
            className={cn(
                'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-border transition-colors disabled:cursor-not-allowed disabled:opacity-40',
                checked ? 'bg-primary' : 'bg-muted',
            )}
        >
            <span
                className={cn(
                    'inline-block size-3.5 rounded-full bg-background shadow-sm transition-transform',
                    checked ? 'translate-x-[18px]' : 'translate-x-[3px]',
                )}
            />
        </button>
    );
}

export default function InspirationSettings() {
    const { sources, settings, flash, auth_sources } = usePage<
        SharedData & InspirationSettingsPageProps
    >().props;
    const { t } = useTranslation();

    const [authSource, setAuthSource] = useState<string | null>(null);
    const authSources = auth_sources ?? [];

    const [drafts, setDrafts] = useState<Record<string, string>>({});
    const [revealed, setRevealed] = useState<Record<string, boolean>>({});
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [saving, setSaving] = useState<string | null>(null);
    const [testing, setTesting] = useState<string | null>(null);
    const [results, setResults] = useState<Record<string, TestResult>>({});
    const [zerochanUa, setZerochanUa] = useState(settings.zerochan_ua ?? '');
    const [savingZerochanUa, setSavingZerochanUa] = useState(false);

    const acknowledged = new Set(settings.acknowledged_tier3);
    const tier3Sources = sources.filter((source) => source.has_tier3_notice);

    /**
     * Patches send only the field that changed: the backend merges the payload
     * over the stored bag, so an unrelated toggle can never wipe enablement,
     * maturity, acknowledgement or credentials.
     */
    const toggleSource = (source: InspirationSourceRow, enabled: boolean) => {
        const enabledSources = enabled
            ? Array.from(new Set([...settings.enabled_sources, source.key]))
            : settings.enabled_sources.filter((key) => key !== source.key);

        router.patch(
            inspiration.settings.update.url(),
            { enabled_sources: enabledSources },
            { preserveScroll: true },
        );
    };

    const toggleMaturity = (maturity: boolean) => {
        router.patch(
            inspiration.settings.update.url(),
            { maturity },
            { preserveScroll: true },
        );
    };

    const toggleAcknowledgement = (source: string, accepted: boolean) => {
        const acknowledgedTier3 = accepted
            ? Array.from(new Set([...settings.acknowledged_tier3, source]))
            : settings.acknowledged_tier3.filter((key) => key !== source);

        router.patch(
            inspiration.settings.update.url(),
            { acknowledged_tier3: acknowledgedTier3 },
            { preserveScroll: true },
        );
    };

    const saveZerochanUa = () => {
        setSavingZerochanUa(true);

        router.patch(
            inspiration.settings.update.url(),
            { zerochan_ua: zerochanUa.trim() },
            {
                preserveScroll: true,
                onFinish: () => setSavingZerochanUa(false),
            },
        );
    };

    const saveKey = (source: InspirationSourceRow) => {
        const fields = credentialFieldsFor(source);
        const credentials = Object.fromEntries(
            fields.map((field) => [
                field,
                (drafts[draftKey(source.key, field)] ?? '').trim(),
            ]),
        );

        setSaving(source.key);
        setErrors((current) => {
            const next = { ...current };
            delete next[source.key];

            return next;
        });

        router.patch(
            inspiration.settings.update.url(),
            { keys: { [source.key]: credentials } },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setSaving(null);
                    setDrafts((current) => {
                        const next = { ...current };

                        for (const field of fields) {
                            delete next[draftKey(source.key, field)];
                        }

                        return next;
                    });
                },
                onError: (validationErrors) => {
                    setSaving(null);

                    const fieldError = fields
                        .map(
                            (field) =>
                                validationErrors[`keys.${source.key}.${field}`],
                        )
                        .find((message): message is string => Boolean(message));

                    setErrors((current) => ({
                        ...current,
                        [source.key]:
                            fieldError ??
                            Object.values(validationErrors)[0] ??
                            t('inspiration.settings.saveCredentialError'),
                    }));
                },
            },
        );
    };

    /**
     * Connectivity probe. Plain fetch (not Inertia) so the result can be shown
     * inline without a navigation, mirroring the AI providers screen.
     */
    const runTest = async (source: InspirationSourceRow) => {
        setTesting(source.key);
        setResults((current) => {
            const next = { ...current };
            delete next[source.key];

            return next;
        });

        try {
            const response = await fetch(
                inspiration.sources.test.url({ source: source.key }),
                {
                    method: 'POST',
                    headers: {
                        'X-Requested-With': 'XMLHttpRequest',
                        Accept: 'application/json',
                        ...csrfHeaders(),
                    },
                },
            );

            const payload: { ok?: boolean; message?: string } | null =
                await response.json().catch(() => null);

            setResults((current) => ({
                ...current,
                [source.key]:
                    response.ok && payload?.ok
                        ? { ok: true }
                        : {
                              ok: false,
                              message:
                                  payload?.message ??
                                  t('inspiration.settings.httpError', {
                                      status: response.status,
                                  }),
                          },
            }));
        } catch {
            setResults((current) => ({
                ...current,
                [source.key]: {
                    ok: false,
                    message: t('inspiration.settings.contactServerError'),
                },
            }));
        } finally {
            setTesting(null);
        }
    };

    return (
        <>
            <Head title={t('inspiration.settings.title')} />

            <div className="mx-auto w-full max-w-6xl space-y-5 px-4 py-6">
                <Heading
                    title={t('inspiration.settings.title')}
                    description={t('inspiration.settings.description')}
                />

                {flash?.success && (
                    <div className="rounded-xl border border-primary/30 bg-primary/10 p-3 text-sm text-primary">
                        {flash.success}
                    </div>
                )}

                {flash?.error && (
                    <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                        {flash.error}
                    </div>
                )}

                <section className="rounded-xl border border-border bg-card">
                    <div className="border-b border-border p-4">
                        <h3 className="flex items-center gap-2 text-sm font-black tracking-widest text-foreground uppercase">
                            <span className="material-symbols-outlined text-[18px] text-primary">
                                hub
                            </span>
                            {t('inspiration.settings.sourcesTitle')}
                        </h3>
                        <p className="mt-1 text-xs text-muted-foreground">
                            {t('inspiration.settings.sourcesDescription')}
                        </p>
                    </div>

                    <div className="overflow-x-auto p-4">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="text-left text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    <th className="pr-4 pb-2">
                                        {t(
                                            'inspiration.settings.columns.source',
                                        )}
                                    </th>
                                    <th className="pr-4 pb-2">
                                        {t(
                                            'inspiration.settings.columns.active',
                                        )}
                                    </th>
                                    <th className="pr-4 pb-2">
                                        {t(
                                            'inspiration.settings.columns.credential',
                                        )}
                                    </th>
                                    <th className="pb-2">
                                        {t('inspiration.settings.test')}
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {sources.map((source) => {
                                    const gated =
                                        source.has_tier3_notice &&
                                        !acknowledged.has(source.key);
                                    const result = results[source.key];

                                    return (
                                        <tr
                                            key={source.key}
                                            className="border-t border-border align-top"
                                        >
                                            <td className="py-3 pr-4">
                                                <span className="block font-medium text-foreground">
                                                    {source.label}
                                                </span>
                                                <span className="block font-mono text-[10px] text-muted-foreground">
                                                    {source.key}
                                                </span>
                                                <span className="mt-1 flex flex-wrap gap-1">
                                                    {source.has_tier3_notice && (
                                                        <Badge
                                                            variant="outline"
                                                            className="border-primary/40 text-primary"
                                                        >
                                                            {t(
                                                                'inspiration.settings.tier3Badge',
                                                            )}
                                                        </Badge>
                                                    )}
                                                    {source.needs_key &&
                                                        !source.has_key && (
                                                            <Badge
                                                                variant="outline"
                                                                className="border-destructive/40 text-destructive"
                                                            >
                                                                {t(
                                                                    'inspiration.settings.missingKeyBadge',
                                                                )}
                                                            </Badge>
                                                        )}
                                                    {source.has_key && (
                                                        <Badge
                                                            variant="outline"
                                                            className="border-primary/40 text-primary"
                                                        >
                                                            {t(
                                                                'inspiration.settings.keySavedBadge',
                                                            )}
                                                        </Badge>
                                                    )}
                                                    {!source.configured && (
                                                        <Badge
                                                            variant="outline"
                                                            className="text-muted-foreground"
                                                        >
                                                            {t(
                                                                'inspiration.settings.unconfiguredBadge',
                                                            )}
                                                        </Badge>
                                                    )}
                                                    {source.has_auth && (
                                                        <Badge
                                                            variant="outline"
                                                            className={
                                                                source.auth_invalid
                                                                    ? 'border-red-500/40 text-red-300'
                                                                    : 'border-primary/40 text-primary'
                                                            }
                                                        >
                                                            {source.auth_invalid
                                                                ? t(
                                                                      'inspiration.settings.sessionExpiredBadge',
                                                                  )
                                                                : t(
                                                                      'inspiration.settings.sessionSavedBadge',
                                                                  )}
                                                        </Badge>
                                                    )}
                                                    {source.key ===
                                                        'deviantart' &&
                                                        !source.configured && (
                                                            <span className="mt-1 block text-[10px] text-muted-foreground">
                                                                {t(
                                                                    'inspiration.settings.deviantArtRequirement',
                                                                )}
                                                            </span>
                                                        )}
                                                </span>
                                            </td>

                                            <td className="py-3 pr-4">
                                                <Switch
                                                    checked={source.enabled}
                                                    disabled={gated}
                                                    label={t(
                                                        'inspiration.settings.toggleSource',
                                                        {
                                                            source: source.label,
                                                        },
                                                    )}
                                                    onCheckedChange={(
                                                        checked,
                                                    ) =>
                                                        toggleSource(
                                                            source,
                                                            checked,
                                                        )
                                                    }
                                                />
                                                {gated && (
                                                    <span className="mt-1 block text-[10px] text-muted-foreground">
                                                        {t(
                                                            'inspiration.settings.tier3Gated',
                                                        )}
                                                    </span>
                                                )}
                                            </td>

                                            <td className="py-3 pr-4">
                                                {hasCredentialFields(source) ? (
                                                    <div className="space-y-1.5">
                                                        {credentialFieldsFor(
                                                            source,
                                                        ).map((field) => {
                                                            const fieldKey =
                                                                draftKey(
                                                                    source.key,
                                                                    field,
                                                                );

                                                            return (
                                                                <div
                                                                    key={field}
                                                                    className="flex items-center gap-1.5"
                                                                >
                                                                    <Input
                                                                        type={
                                                                            revealed[
                                                                                fieldKey
                                                                            ]
                                                                                ? 'text'
                                                                                : 'password'
                                                                        }
                                                                        name={`keys.${source.key}.${field}`}
                                                                        value={
                                                                            drafts[
                                                                                fieldKey
                                                                            ] ??
                                                                            ''
                                                                        }
                                                                        autoComplete="off"
                                                                        placeholder={
                                                                            source.has_key
                                                                                ? t(
                                                                                      'inspiration.settings.fieldSavedPlaceholder',
                                                                                      {
                                                                                          field,
                                                                                      },
                                                                                  )
                                                                                : t(
                                                                                      'inspiration.settings.fieldPastePlaceholder',
                                                                                      {
                                                                                          field,
                                                                                      },
                                                                                  )
                                                                        }
                                                                        aria-label={t(
                                                                            'inspiration.settings.fieldAria',
                                                                            {
                                                                                field,
                                                                                source: source.label,
                                                                            },
                                                                        )}
                                                                        className="h-8 w-44 bg-background font-mono text-xs"
                                                                        onChange={(
                                                                            event,
                                                                        ) =>
                                                                            setDrafts(
                                                                                (
                                                                                    current,
                                                                                ) => ({
                                                                                    ...current,
                                                                                    [fieldKey]:
                                                                                        event
                                                                                            .target
                                                                                            .value,
                                                                                }),
                                                                            )
                                                                        }
                                                                    />
                                                                    <Button
                                                                        type="button"
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        className="size-8"
                                                                        aria-label={
                                                                            revealed[
                                                                                fieldKey
                                                                            ]
                                                                                ? t(
                                                                                      'inspiration.settings.hideField',
                                                                                      {
                                                                                          field,
                                                                                      },
                                                                                  )
                                                                                : t(
                                                                                      'inspiration.settings.showField',
                                                                                      {
                                                                                          field,
                                                                                      },
                                                                                  )
                                                                        }
                                                                        onClick={() =>
                                                                            setRevealed(
                                                                                (
                                                                                    current,
                                                                                ) => ({
                                                                                    ...current,
                                                                                    [fieldKey]:
                                                                                        !current[
                                                                                            fieldKey
                                                                                        ],
                                                                                }),
                                                                            )
                                                                        }
                                                                    >
                                                                        <span className="material-symbols-outlined text-[16px]">
                                                                            {revealed[
                                                                                fieldKey
                                                                            ]
                                                                                ? 'visibility_off'
                                                                                : 'visibility'}
                                                                        </span>
                                                                    </Button>
                                                                </div>
                                                            );
                                                        })}
                                                        {!source.needs_key && (
                                                            <span className="block text-[10px] text-muted-foreground">
                                                                {t(
                                                                    'inspiration.settings.optionalNote',
                                                                )}
                                                            </span>
                                                        )}
                                                        <div className="flex items-center gap-1.5">
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                className="h-8"
                                                                disabled={
                                                                    saving ===
                                                                    source.key
                                                                }
                                                                onClick={() =>
                                                                    saveKey(
                                                                        source,
                                                                    )
                                                                }
                                                            >
                                                                {saving ===
                                                                    source.key && (
                                                                    <Spinner className="size-3.5" />
                                                                )}
                                                                {t(
                                                                    'common.save',
                                                                )}
                                                            </Button>
                                                            <InputError
                                                                message={
                                                                    errors[
                                                                        source
                                                                            .key
                                                                    ]
                                                                }
                                                                className="text-xs"
                                                            />
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <span className="text-xs text-muted-foreground">
                                                        {t(
                                                            'inspiration.settings.noKeyRequired',
                                                        )}
                                                    </span>
                                                )}
                                            </td>

                                            <td className="py-3">
                                                <div className="flex flex-col items-start gap-1">
                                                    {authSources.includes(
                                                        source.key,
                                                    ) && (
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            size="sm"
                                                            className="h-8"
                                                            onClick={() =>
                                                                setAuthSource(
                                                                    source.key,
                                                                )
                                                            }
                                                        >
                                                            <span className="material-symbols-outlined text-[16px]">
                                                                vpn_key
                                                            </span>
                                                            {source.has_auth
                                                                ? source.auth_invalid
                                                                    ? t(
                                                                          'inspiration.settings.reconnect',
                                                                      )
                                                                    : t(
                                                                          'inspiration.settings.account',
                                                                      )
                                                                : t(
                                                                      'inspiration.settings.connect',
                                                                  )}
                                                        </Button>
                                                    )}
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="sm"
                                                        className="h-8"
                                                        disabled={
                                                            testing ===
                                                            source.key
                                                        }
                                                        onClick={() =>
                                                            void runTest(source)
                                                        }
                                                    >
                                                        {testing ===
                                                        source.key ? (
                                                            <Spinner className="size-3.5" />
                                                        ) : (
                                                            <span className="material-symbols-outlined text-[16px]">
                                                                wifi_tethering
                                                            </span>
                                                        )}
                                                        {t(
                                                            'inspiration.settings.test',
                                                        )}
                                                    </Button>
                                                    {result &&
                                                        (result.ok ? (
                                                            <span className="text-xs text-primary">
                                                                {t(
                                                                    'inspiration.settings.connectionOk',
                                                                )}
                                                            </span>
                                                        ) : (
                                                            <span className="max-w-[220px] text-xs text-destructive">
                                                                {result.message}
                                                            </span>
                                                        ))}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </section>

                <section className="rounded-xl border border-border bg-card p-4">
                    <div className="flex items-start justify-between gap-4">
                        <div>
                            <h3 className="flex items-center gap-2 text-sm font-black tracking-widest text-foreground uppercase">
                                <span className="material-symbols-outlined text-[18px] text-primary">
                                    no_adult_content
                                </span>
                                {t('inspiration.settings.adultTitle')}
                            </h3>
                            <p className="mt-1 text-xs text-muted-foreground">
                                {t('inspiration.settings.adultDescription')}
                            </p>
                        </div>
                        <Switch
                            checked={settings.maturity}
                            label={t('inspiration.settings.adultToggle')}
                            onCheckedChange={toggleMaturity}
                        />
                    </div>
                </section>

                <section className="rounded-xl border border-border bg-card p-4">
                    <h3 className="flex items-center gap-2 text-sm font-black tracking-widest text-foreground uppercase">
                        <span className="material-symbols-outlined text-[18px] text-primary">
                            badge
                        </span>
                        {t('inspiration.settings.zerochanUaTitle')}
                    </h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                        {t('inspiration.settings.zerochanUaFormat')}{' '}
                        <span className="font-mono">proyecto-usuario</span>{' '}
                        {t('inspiration.settings.zerochanUaExample')}{' '}
                        <span className="font-mono">Megalomaniac-ricky</span>
                        {t('inspiration.settings.zerochanUaEnd')}
                    </p>
                    <div className="mt-3 flex items-center gap-2">
                        <Input
                            value={zerochanUa}
                            onChange={(event) =>
                                setZerochanUa(event.target.value)
                            }
                            placeholder={t(
                                'inspiration.settings.zerochanUaPlaceholder',
                            )}
                            aria-label={t(
                                'inspiration.settings.zerochanUaTitle',
                            )}
                            className="h-8 w-64 bg-background font-mono text-xs"
                        />
                        <Button
                            type="button"
                            size="sm"
                            className="h-8"
                            disabled={savingZerochanUa}
                            onClick={saveZerochanUa}
                        >
                            {savingZerochanUa && (
                                <Spinner className="size-3.5" />
                            )}
                            {t('common.save')}
                        </Button>
                    </div>
                </section>

                {tier3Sources.length > 0 && (
                    <section className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
                        <div>
                            <h3 className="flex items-center gap-2 text-sm font-black tracking-widest text-primary uppercase">
                                <span className="material-symbols-outlined text-[18px]">
                                    gpp_maybe
                                </span>
                                {t('inspiration.settings.tier3Title')}
                            </h3>
                            <p className="mt-1 text-xs text-muted-foreground">
                                {t('inspiration.settings.tier3Description')}
                            </p>
                        </div>

                        <div className="space-y-2">
                            {tier3Sources.map((source) => (
                                <label
                                    key={source.key}
                                    className="flex items-start gap-2 text-sm text-foreground"
                                >
                                    <Checkbox
                                        checked={acknowledged.has(source.key)}
                                        onCheckedChange={(checked) =>
                                            toggleAcknowledgement(
                                                source.key,
                                                checked === true,
                                            )
                                        }
                                        className="mt-0.5"
                                    />
                                    <span>
                                        {t(
                                            'inspiration.settings.tier3AcceptPrefix',
                                        )}{' '}
                                        <span className="font-medium">
                                            {source.label}
                                        </span>
                                        .
                                    </span>
                                </label>
                            ))}
                        </div>
                    </section>
                )}

                <p className="text-xs text-muted-foreground">
                    {t('inspiration.settings.footerNote')}
                </p>
            </div>

            {authSource && (
                <AuthModal
                    sourceKey={authSource}
                    sourceLabel={authSourceLabel(authSource)}
                    hasAuth={
                        sources.find((source) => source.key === authSource)
                            ?.has_auth ?? false
                    }
                    onClose={() => setAuthSource(null)}
                />
            )}
        </>
    );
}
