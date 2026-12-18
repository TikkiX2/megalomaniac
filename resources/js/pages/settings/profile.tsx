import { Transition } from '@headlessui/react';
import { Form, Head, Link, usePage } from '@inertiajs/react';
import ProfileController from '@/actions/App/Http/Controllers/Settings/ProfileController';
import DeleteUser from '@/components/delete-user';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import { send } from '@/routes/verification';
import type { SharedData } from '@/types';

function calcIMC(
    weight: number | null,
    height: number | null,
): { imc: number | null; labelKey: TranslationKey | null; color: string } {
    if (!weight || !height || weight <= 0 || height <= 0) {
        return {
            imc: null,
            labelKey: null,
            color: 'text-muted-foreground',
        };
    }

    const hM = height > 3 ? height / 100 : height;
    const imc = weight / (hM * hM);

    if (imc < 18.5) {
        return {
            imc,
            labelKey: 'settings.profile.metrics.underweight',
            color: 'text-blue-400',
        };
    }

    if (imc < 25) {
        return {
            imc,
            labelKey: 'settings.profile.metrics.normal',
            color: 'text-emerald-400',
        };
    }

    if (imc < 30) {
        return {
            imc,
            labelKey: 'settings.profile.metrics.overweight',
            color: 'text-amber-400',
        };
    }

    return {
        imc,
        labelKey: 'settings.profile.metrics.obese',
        color: 'text-red-400',
    };
}

export default function Profile({
    mustVerifyEmail,
    status,
    timezones,
}: {
    mustVerifyEmail: boolean;
    status?: string;
    timezones: string[];
}) {
    const { t } = useTranslation();
    const { auth } = usePage<SharedData>().props;
    const initialWeight = auth.user.weight ? Number(auth.user.weight) : null;
    const initialHeight = auth.user.height ? Number(auth.user.height) : null;
    const imcInfo = calcIMC(initialWeight, initialHeight);

    return (
        <>
            <Head title={t('settings.profile.metaTitle')} />

            <h1 className="sr-only">{t('settings.profile.srTitle')}</h1>

            <div className="space-y-6">
                <Heading
                    variant="small"
                    title={t('settings.profile.title')}
                    description={t('settings.profile.description')}
                />

                <Form
                    {...ProfileController.update.form()}
                    options={{
                        preserveScroll: true,
                    }}
                    className="space-y-6"
                >
                    {({ processing, recentlySuccessful, errors }) => (
                        <>
                            <div className="grid gap-2">
                                <Label htmlFor="name">
                                    {t('settings.profile.name')}
                                </Label>

                                <Input
                                    id="name"
                                    className="mt-1 block w-full"
                                    defaultValue={auth.user.name}
                                    name="name"
                                    required
                                    autoComplete="name"
                                    placeholder={t(
                                        'settings.profile.fullNamePlaceholder',
                                    )}
                                />

                                <InputError
                                    className="mt-2"
                                    message={errors.name}
                                />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="email">
                                    {t('settings.profile.email')}
                                </Label>

                                <Input
                                    id="email"
                                    type="email"
                                    className="mt-1 block w-full"
                                    defaultValue={auth.user.email}
                                    name="email"
                                    required
                                    autoComplete="username"
                                    placeholder={t('settings.profile.email')}
                                />

                                <InputError
                                    className="mt-2"
                                    message={errors.email}
                                />
                            </div>

                            {mustVerifyEmail &&
                                auth.user.email_verified_at === null && (
                                    <div>
                                        <p className="-mt-4 text-sm text-muted-foreground">
                                            {t('settings.profile.unverified')}{' '}
                                            <Link
                                                href={send()}
                                                as="button"
                                                className="text-foreground underline decoration-neutral-300 underline-offset-4 transition-colors duration-300 ease-out hover:decoration-current! dark:decoration-neutral-500"
                                            >
                                                {t('settings.profile.resend')}
                                            </Link>
                                        </p>

                                        {status ===
                                            'verification-link-sent' && (
                                            <div className="mt-2 text-sm font-medium text-primary">
                                                {t(
                                                    'settings.profile.verificationSent',
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}

                            <div className="space-y-4 rounded-xl border border-border bg-card p-4">
                                <h3 className="flex items-center gap-2 text-sm font-black tracking-widest text-foreground uppercase">
                                    <span className="material-symbols-outlined text-[18px] text-primary">
                                        monitor_weight
                                    </span>
                                    {t('settings.profile.metrics.title')}
                                </h3>
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                    <div className="grid gap-2">
                                        <Label htmlFor="weight">
                                            {t(
                                                'settings.profile.metrics.weight',
                                            )}
                                        </Label>
                                        <Input
                                            id="weight"
                                            type="number"
                                            step="0.1"
                                            min="20"
                                            max="500"
                                            defaultValue={
                                                auth.user.weight as
                                                    string | undefined
                                            }
                                            name="weight"
                                            placeholder="75.5"
                                            className="bg-background"
                                        />
                                        <InputError
                                            className="mt-1"
                                            message={errors.weight}
                                        />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="height">
                                            {t(
                                                'settings.profile.metrics.height',
                                            )}
                                        </Label>
                                        <Input
                                            id="height"
                                            type="number"
                                            step="0.1"
                                            min="50"
                                            max="300"
                                            defaultValue={
                                                auth.user.height as
                                                    string | undefined
                                            }
                                            name="height"
                                            placeholder="175"
                                            className="bg-background"
                                        />
                                        <InputError
                                            className="mt-1"
                                            message={errors.height}
                                        />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="target_weight">
                                            {t(
                                                'settings.profile.metrics.targetWeight',
                                            )}
                                        </Label>
                                        <Input
                                            id="target_weight"
                                            type="number"
                                            step="0.1"
                                            min="20"
                                            max="500"
                                            defaultValue={
                                                auth.user.target_weight as
                                                    string | undefined
                                            }
                                            name="target_weight"
                                            placeholder="70"
                                            className="bg-background"
                                        />
                                        <InputError
                                            className="mt-1"
                                            message={errors.target_weight}
                                        />
                                    </div>
                                </div>
                                {imcInfo.imc !== null ? (
                                    <div className="flex items-center justify-between rounded-lg border border-border bg-background px-4 py-3">
                                        <div>
                                            <p className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                                {t(
                                                    'settings.profile.metrics.imc',
                                                )}
                                            </p>
                                            <p className="text-lg font-black text-foreground">
                                                {imcInfo.imc.toFixed(1)}
                                            </p>
                                            <p
                                                className={`text-xs font-bold ${imcInfo.color}`}
                                            >
                                                {imcInfo.labelKey &&
                                                    t(imcInfo.labelKey)}
                                            </p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-[10px] text-muted-foreground">
                                                {t(
                                                    'settings.profile.metrics.weightValue',
                                                )}
                                                : {initialWeight} kg{' '}
                                                {auth.user.target_weight
                                                    ? `→ ${auth.user.target_weight} kg`
                                                    : ''}
                                            </p>
                                            <p className="text-[10px] text-muted-foreground">
                                                {t(
                                                    'settings.profile.metrics.heightValue',
                                                )}
                                                : {initialHeight} cm
                                            </p>
                                        </div>
                                    </div>
                                ) : (
                                    <p className="text-xs text-muted-foreground">
                                        {t('settings.profile.metrics.empty')}
                                    </p>
                                )}
                            </div>

                            <div className="space-y-4 rounded-xl border border-border bg-card p-4">
                                <h3 className="flex items-center gap-2 text-sm font-black tracking-widest text-foreground uppercase">
                                    <span className="material-symbols-outlined text-[18px] text-primary">
                                        public
                                    </span>
                                    {t('settings.profile.preferences.title')}
                                </h3>
                                <div className="grid gap-2">
                                    <Label htmlFor="timezone">
                                        {t(
                                            'settings.profile.preferences.timezone',
                                        )}
                                    </Label>
                                    <select
                                        id="timezone"
                                        name="timezone"
                                        defaultValue={
                                            auth.user.timezone ??
                                            'America/Argentina/Buenos_Aires'
                                        }
                                        className="flex h-9 w-full min-w-0 rounded-md border border-border bg-background px-3 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm"
                                    >
                                        {timezones.map((timezone) => (
                                            <option
                                                key={timezone}
                                                value={timezone}
                                            >
                                                {timezone}
                                            </option>
                                        ))}
                                    </select>
                                    <InputError
                                        className="mt-1"
                                        message={errors.timezone}
                                    />
                                    <p className="text-xs text-muted-foreground">
                                        {t(
                                            'settings.profile.preferences.timezoneHelp',
                                        )}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-4">
                                <Button
                                    disabled={processing}
                                    data-test="update-profile-button"
                                >
                                    {t('common.save')}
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
            </div>

            <DeleteUser />
        </>
    );
}
