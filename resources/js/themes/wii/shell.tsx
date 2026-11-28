import type { ShellProps } from '../types';

export default function WiiShell({ children }: ShellProps) {
    return (
        <div className="min-h-dvh bg-background text-foreground">
            {children}
        </div>
    );
}
