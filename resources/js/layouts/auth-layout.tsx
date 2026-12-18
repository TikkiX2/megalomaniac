import type { ReactNode } from 'react';
import AuthLayoutTemplate from '@/layouts/auth/auth-simple-layout';
import { useTranslation } from '@/lib/i18n';
import type { TranslationKey } from '@/lib/i18n';

export default function AuthLayout({
    children,
    title,
    description,
    titleKey,
    descriptionKey,
}: {
    children: ReactNode;
    title?: string;
    description?: string;
    titleKey?: TranslationKey;
    descriptionKey?: TranslationKey;
}) {
    const { t } = useTranslation();

    return (
        <AuthLayoutTemplate
            title={titleKey ? t(titleKey) : (title ?? '')}
            description={
                descriptionKey ? t(descriptionKey) : (description ?? '')
            }
        >
            {children}
        </AuthLayoutTemplate>
    );
}
