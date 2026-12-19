import { router, useForm } from '@inertiajs/react';
import { Lock } from 'lucide-react';
import type { FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useTranslation } from '@/lib/i18n';

interface LockedNoticeProps {
    expiresAt: string | null;
    action: string;
}

function formatTime(iso: string, locale: 'es' | 'en'): string {
    return new Date(iso).toLocaleTimeString(
        locale === 'en' ? 'en-US' : 'es-AR',
        {
            hour: '2-digit',
            minute: '2-digit',
        },
    );
}

export default function LockedNotice({ expiresAt, action }: LockedNoticeProps) {
    const { t, locale } = useTranslation();
    const form = useForm({ password: '' });

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (form.processing) {
            return;
        }

        form.post(action, {
            preserveScroll: true,
            onSuccess: () => {
                form.reset();
                router.reload();
            },
        });
    };

    return (
        <div
            role="region"
            aria-label={t('journal.locked.regionAria')}
            className="mb-6 rounded-lg border border-primary/30 bg-card px-4 py-4"
        >
            <div className="flex items-start gap-3">
                <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-md border border-primary/30 bg-primary/10 text-primary">
                    <Lock aria-hidden="true" className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                    <h2 className="text-sm font-semibold text-foreground/90">
                        {t('journal.locked.title')}
                    </h2>
                    <p className="mt-1 text-xs text-muted-foreground">
                        {t('journal.locked.description')}
                    </p>
                    {expiresAt !== null && (
                        <p className="mt-1 text-xs text-muted-foreground">
                            {t('journal.locked.unlockedUntil', {
                                time: formatTime(expiresAt, locale),
                            })}
                        </p>
                    )}

                    <form
                        onSubmit={submit}
                        className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end"
                    >
                        <div className="flex-1">
                            <Label
                                htmlFor="journal-unlock-password"
                                className="sr-only"
                            >
                                {t('journal.locked.passwordLabel')}
                            </Label>
                            <Input
                                id="journal-unlock-password"
                                type="password"
                                name="password"
                                autoComplete="current-password"
                                placeholder={t('journal.locked.passwordLabel')}
                                value={form.data.password}
                                onChange={(event) =>
                                    form.setData('password', event.target.value)
                                }
                                aria-invalid={
                                    form.errors.password ? true : undefined
                                }
                                aria-describedby={
                                    form.errors.password
                                        ? 'journal-unlock-error'
                                        : undefined
                                }
                                className="min-h-11"
                            />
                        </div>
                        <Button
                            type="submit"
                            disabled={form.processing}
                            className="min-h-11"
                        >
                            {form.processing
                                ? t('journal.locked.unlocking')
                                : t('journal.locked.unlock')}
                        </Button>
                    </form>

                    {form.errors.password && (
                        <p
                            id="journal-unlock-error"
                            role="alert"
                            className="mt-2 text-xs text-destructive"
                        >
                            {form.errors.password}
                        </p>
                    )}

                    <a
                        href="/forgot-password"
                        className="mt-2 inline-block text-xs text-muted-foreground underline-offset-4 hover:text-foreground/90 hover:underline"
                    >
                        {t('journal.locked.forgot')}
                    </a>
                </div>
            </div>
        </div>
    );
}
