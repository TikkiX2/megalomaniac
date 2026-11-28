import { Head } from '@inertiajs/react';
import Heading from '@/components/heading';
import ThemePicker from '@/components/theme-picker';

export default function Appearance() {
    return (
        <>
            <Head title="Apariencia" />

            <div className="space-y-6">
                <Heading
                    variant="small"
                    title="Apariencia"
                    description="Elegí un tema. Cambia la navegación, los colores, los modales y los radios."
                />
                <ThemePicker />
            </div>
        </>
    );
}
