import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { MediaStatusValue } from '@/types/media';
import { statusTone } from './shared';

interface StatusBadgeProps {
    status: MediaStatusValue;
    label: string;
    className?: string;
}

/**
 * The four library statuses as a single badge. Colour carries meaning, the
 * label always stays visible.
 */
export default function StatusBadge({
    status,
    label,
    className,
}: StatusBadgeProps) {
    return (
        <Badge
            variant="outline"
            className={cn(
                'rounded-full border px-2 py-0.5 text-[10px] font-black tracking-widest uppercase backdrop-blur-sm',
                statusTone(status),
                className,
            )}
        >
            {label}
        </Badge>
    );
}
