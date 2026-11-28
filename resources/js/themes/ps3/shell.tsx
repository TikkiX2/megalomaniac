import type { ShellProps } from '../types';

export default function Ps3Shell({ children }: ShellProps) {
    return (
        <div className="min-h-dvh bg-background text-foreground">
            {children}
        </div>
    );
}
