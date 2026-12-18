import { Link } from '@inertiajs/react';
import type { PropsWithChildren } from 'react';
import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { useCurrentUrl } from '@/hooks/use-current-url';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import { cn, toUrl } from '@/lib/utils';
import { edit as editAppearance } from '@/routes/appearance';
import { edit } from '@/routes/profile';
import { edit as editAi } from '@/routes/settings/ai';
import { index as skillsIndex } from '@/routes/skills';
import { show } from '@/routes/two-factor';
import { edit as editPassword } from '@/routes/user-password';

type SettingsNavItem = {
    titleKey: TranslationKey;
    href: string;
};

const sidebarNavItems: SettingsNavItem[] = [
    {
        titleKey: 'settings.nav.profile',
        href: edit().url,
    },
    {
        titleKey: 'settings.nav.password',
        href: editPassword().url,
    },
    {
        titleKey: 'settings.nav.twoFactor',
        href: show.url(),
    },
    {
        titleKey: 'settings.nav.appearance',
        href: editAppearance().url,
    },
    {
        titleKey: 'settings.nav.ai',
        href: editAi().url,
    },
    {
        titleKey: 'settings.nav.skills',
        href: skillsIndex().url,
    },
    {
        titleKey: 'settings.nav.connections',
        href: '/settings/connections',
    },
    {
        titleKey: 'settings.nav.apiKeys',
        href: '/settings/api-keys',
    },
];

export default function SettingsLayout({ children }: PropsWithChildren) {
    const { t } = useTranslation();
    const { isCurrentUrl } = useCurrentUrl();

    // When server-side rendering, we only render the layout on the client...
    if (typeof window === 'undefined') {
        return null;
    }

    return (
        <div className="px-4 py-6">
            <Heading
                title={t('settings.layout.title')}
                description={t('settings.layout.description')}
            />

            <div className="flex flex-col lg:flex-row lg:space-x-12">
                <aside className="w-full max-w-xl lg:w-48">
                    <nav
                        className="flex flex-col space-y-1 space-x-0"
                        aria-label={t('settings.layout.navLabel')}
                    >
                        {sidebarNavItems.map((item, index) => (
                            <Button
                                key={`${toUrl(item.href)}-${index}`}
                                size="sm"
                                variant="ghost"
                                asChild
                                className={cn('w-full justify-start', {
                                    'border border-primary/20 bg-primary/10 text-primary':
                                        isCurrentUrl(item.href),
                                })}
                            >
                                <Link href={item.href}>{t(item.titleKey)}</Link>
                            </Button>
                        ))}
                    </nav>
                </aside>

                <Separator className="my-6 lg:hidden" />

                <div className="flex-1 md:max-w-2xl">
                    <section className="max-w-xl space-y-12">
                        {children}
                    </section>
                </div>
            </div>
        </div>
    );
}
