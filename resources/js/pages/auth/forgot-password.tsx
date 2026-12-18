// Components
import { Form, Head } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import InputError from '@/components/input-error';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/auth-layout';
import { useTranslation } from '@/lib/i18n';
import { withLayout } from '@/lib/with-layout';
import { login } from '@/routes';
import { email } from '@/routes/password';

type Props = {
    status?: string;
};

function ForgotPassword({ status }: Props) {
    const { t } = useTranslation();

    return (
        <>
            <Head title={t('auth.forgot.metaTitle')} />

            {status && (
                <div className="mb-4 text-center text-sm font-medium text-primary">
                    {status}
                </div>
            )}

            <div className="space-y-6">
                <Form {...email.form()}>
                    {({ processing, errors }) => (
                        <>
                            <div className="grid gap-2">
                                <Label htmlFor="email">
                                    {t('auth.fields.email')}
                                </Label>
                                <Input
                                    id="email"
                                    type="email"
                                    name="email"
                                    autoComplete="off"
                                    autoFocus
                                    placeholder={t(
                                        'auth.fields.emailPlaceholder',
                                    )}
                                />

                                <InputError message={errors.email} />
                            </div>

                            <div className="my-6 flex items-center justify-start">
                                <Button
                                    className="w-full"
                                    disabled={processing}
                                    data-test="email-password-reset-link-button"
                                >
                                    {processing && (
                                        <LoaderCircle className="h-4 w-4 animate-spin" />
                                    )}
                                    {t('auth.forgot.submit')}
                                </Button>
                            </div>
                        </>
                    )}
                </Form>

                <div className="space-x-1 text-center text-sm text-muted-foreground">
                    <span>{t('auth.forgot.orReturn')}</span>
                    <TextLink href={login()}>
                        {t('auth.forgot.logIn')}
                    </TextLink>
                </div>
            </div>
        </>
    );
}

export default withLayout(ForgotPassword, (page) => (
    <AuthLayout
        titleKey="auth.forgot.title"
        descriptionKey="auth.forgot.description"
    >
        {page}
    </AuthLayout>
));
