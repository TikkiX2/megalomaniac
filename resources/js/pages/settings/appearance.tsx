import { Head } from '@inertiajs/react';
import Heading from '@/components/heading';
import ThemePicker from '@/components/theme-picker';
import { edit as editAppearance } from '@/routes/appearance';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Appearance settings',
        href: editAppearance().url,
    },
];

export default function Appearance() {
    return (
        <>
            <Head title="Appearance settings" />

            <h1 className="sr-only">Appearance Settings</h1>

            <>
                <div className="space-y-6">
                    <Heading
                        variant="small"
                        title="Apariencia"
                        description="Elegí un tema. Cambia la navegación, los colores, los modales y los radios."
                    />
                    <ThemePicker />
                </div>
            </>
        </>
    );
}
