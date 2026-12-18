import { Head } from '@inertiajs/react';
import Heading from '@/components/heading';
import ThemePicker from '@/components/theme-picker';
import { useTranslation } from '@/lib/i18n';

export default function Appearance() {
    const { t } = useTranslation();

    return (
        <>
            <Head title={t('settings.appearance.metaTitle')} />

            <div className="space-y-6">
                <Heading
                    variant="small"
                    title={t('settings.appearance.title')}
                    description={t('settings.appearance.description')}
                />
                <ThemePicker />
            </div>
        </>
    );
}
