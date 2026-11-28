import {
    Apple,
    Bot,
    Brain,
    Briefcase,
    CheckSquare,
    Circle,
    Contact,
    Dumbbell,
    FolderKanban,
    Gamepad2,
    HardDrive,
    HeartPulse,
    History,
    LayoutGrid,
    NotebookPen,
    Pill,
    Rss,
    ShieldCheck,
    ShoppingCart,
    Sparkles,
    Wallet,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { matchesHref } from '@/lib/navigation-areas';

const iconRules: Array<{ prefix: string; icon: LucideIcon }> = [
    { prefix: '/dashboard', icon: LayoutGrid },
    { prefix: '/today', icon: LayoutGrid },
    { prefix: '/fitness/gym', icon: Dumbbell },
    { prefix: '/fitness/routines', icon: Dumbbell },
    { prefix: '/fitness/history', icon: History },
    { prefix: '/fitness/nutrition', icon: Apple },
    { prefix: '/fitness/supplements', icon: Pill },
    { prefix: '/fitness/groceries', icon: ShoppingCart },
    { prefix: '/personal/projects', icon: FolderKanban },
    { prefix: '/personal/tasks', icon: CheckSquare },
    { prefix: '/diario', icon: NotebookPen },
    { prefix: '/multimedia', icon: Gamepad2 },
    { prefix: '/ai', icon: Brain },
    { prefix: '/finance', icon: Wallet },
    { prefix: '/freelance', icon: Briefcase },
    { prefix: '/health', icon: HeartPulse },
    { prefix: '/people', icon: Contact },
    { prefix: '/inspiration', icon: Sparkles },
    { prefix: '/agents', icon: Bot },
    { prefix: '/feed', icon: Rss },
    { prefix: '/storage', icon: HardDrive },
    { prefix: '/integrations/approvals', icon: ShieldCheck },
];

export function itemIcon(href: string): LucideIcon {
    const path = href.split('?')[0];
    let best: { prefix: string; icon: LucideIcon } | null = null;

    for (const rule of iconRules) {
        if (
            matchesHref(path, rule.prefix) &&
            (best === null || rule.prefix.length > best.prefix.length)
        ) {
            best = rule;
        }
    }

    return best?.icon ?? Circle;
}
