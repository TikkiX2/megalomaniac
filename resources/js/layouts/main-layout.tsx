import type { ReactNode } from 'react';
import { ThemeShell } from '@/themes/theme-shell';

export default function MainLayout({ children }: { children: ReactNode }) {
    return <ThemeShell>{children}</ThemeShell>;
}
