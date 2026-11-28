import { Suspense } from 'react';
import { shellComponents } from './shells';
import { useTheme } from './theme-provider';
import type { ShellProps } from './types';

export function ThemeShell({ children }: ShellProps) {
    const { theme } = useTheme();
    const Shell = shellComponents[theme];

    return (
        <Suspense fallback={<div className="min-h-dvh bg-background" />}>
            <Shell>{children}</Shell>
        </Suspense>
    );
}
