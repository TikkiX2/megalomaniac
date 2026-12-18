// Components
import { Form, Head } from '@inertiajs/react';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import AuthLayout from '@/layouts/auth-layout';
import { useTranslation } from '@/lib/i18n';
import { withLayout } from '@/lib/with-layout';
import { logout } from '@/routes';
import { send } from '@/routes/verification';

type Props = {
    status?: string;
};

function VerifyEmail({ status }: Props) {
    const { t } = useTranslation();

    return (
        <>
            <Head title={t('auth.verify.metaTitle')} />

            {status === 'verification-link-sent' && (
                <div className="mb-4 text-center text-sm font-medium text-primary">
                    {t('auth.verify.status')}
                </div>
            )}

            <Form {...send.form()} className="space-y-6 text-center">
                {({ processing }) => (
                    <>
                        <Button disabled={processing} variant="secondary">
                            {processing && <Spinner />}
                            {t('auth.verify.resend')}
                        </Button>

                        <TextLink
                            href={logout()}
                            className="mx-auto block text-sm"
                        >
                            {t('common.logout')}
                        </TextLink>
                    </>
                )}
            </Form>
        </>
    );
}

export default withLayout(VerifyEmail, (page) => (
    <AuthLayout
        titleKey="auth.verify.title"
        descriptionKey="auth.verify.description"
    >
        {page}
    </AuthLayout>
));
