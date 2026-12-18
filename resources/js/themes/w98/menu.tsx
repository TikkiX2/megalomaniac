import { Link } from '@inertiajs/react';
import {
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
} from '@/components/ui/dropdown-menu';
import { useTranslation } from '@/lib/i18n';
import { navAreas } from '@/lib/navigation-areas';
import { cn } from '@/lib/utils';
import { logout } from '@/routes';
import { itemIcon } from '../item-icons';
import { systemItems } from '../system-items';

/**
 * Menú Inicio: áreas con submenús, ajustes de sistema al pie.
 */
export function W98StartMenu({
    onOpenChange,
    pathname,
}: {
    onOpenChange: (open: boolean) => void;
    pathname: string;
}) {
    const { t } = useTranslation();

    return (
        <DropdownMenuContent
            side="top"
            align="start"
            sideOffset={8}
            className="w98-start-menu"
            aria-label={t('shell.w98.startMenu')}
        >
            <div className="w98-start-menu-inner">
                <div className="w98-start-sidebar" aria-hidden="true">
                    <strong>Megalomaniac</strong>
                    <span>98</span>
                </div>

                <div className="w98-start-items">
                    <DropdownMenuLabel className="w98-start-label">
                        {t('shell.w98.programs')}
                    </DropdownMenuLabel>

                    {navAreas.map((area) => {
                        const items = area.groups.flatMap(
                            (group) => group.items,
                        );
                        const Icon = area.icon;

                        if (items.length <= 1) {
                            const item = items[0];

                            if (!item) {
                                return null;
                            }

                            return (
                                <DropdownMenuItem
                                    key={area.key}
                                    asChild
                                    className="w98-menu-item"
                                >
                                    <Link
                                        href={item.href}
                                        onClick={() => onOpenChange(false)}
                                        aria-current={
                                            pathname === item.href.split('?')[0]
                                                ? 'page'
                                                : undefined
                                        }
                                    >
                                        <Icon
                                            className="size-4 shrink-0"
                                            aria-hidden="true"
                                        />
                                        {t(item.titleKey)}
                                    </Link>
                                </DropdownMenuItem>
                            );
                        }

                        return (
                            <DropdownMenuSub key={area.key}>
                                <DropdownMenuSubTrigger className="w98-menu-item">
                                    <Icon
                                        className="size-4 shrink-0"
                                        aria-hidden="true"
                                    />
                                    {t(area.titleKey)}
                                </DropdownMenuSubTrigger>
                                <DropdownMenuSubContent className="w98-menu">
                                    {items.map((item) => {
                                        const ItemIcon = itemIcon(item.href);
                                        const active =
                                            pathname ===
                                            item.href.split('?')[0];

                                        return (
                                            <DropdownMenuItem
                                                key={item.href}
                                                asChild
                                                className="w98-menu-item"
                                            >
                                                <Link
                                                    href={item.href}
                                                    onClick={() =>
                                                        onOpenChange(false)
                                                    }
                                                    aria-current={
                                                        active
                                                            ? 'page'
                                                            : undefined
                                                    }
                                                >
                                                    <ItemIcon
                                                        className="size-4 shrink-0"
                                                        aria-hidden="true"
                                                    />
                                                    {t(item.titleKey)}
                                                </Link>
                                            </DropdownMenuItem>
                                        );
                                    })}
                                </DropdownMenuSubContent>
                            </DropdownMenuSub>
                        );
                    })}

                    <DropdownMenuSeparator />

                    <DropdownMenuLabel className="w98-start-label">
                        {t('shell.w98.settings')}
                    </DropdownMenuLabel>

                    {systemItems.map((item) => {
                        const Icon = item.icon;
                        const href = item.logout
                            ? logout()
                            : (item.href ?? '#');

                        return (
                            <DropdownMenuItem
                                key={item.titleKey}
                                asChild
                                className={cn('w98-menu-item')}
                            >
                                <Link
                                    href={href}
                                    onClick={() => onOpenChange(false)}
                                >
                                    <Icon
                                        className="size-4 shrink-0"
                                        aria-hidden="true"
                                    />
                                    {t(item.titleKey)}
                                </Link>
                            </DropdownMenuItem>
                        );
                    })}
                </div>
            </div>
        </DropdownMenuContent>
    );
}
