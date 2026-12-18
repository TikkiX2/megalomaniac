import { Link, usePage } from '@inertiajs/react';
import { MessageSquare } from 'lucide-react';
import { AppShell } from '@/components/app-shell';
import { AppSidebar } from '@/components/app-sidebar';
import { MobileBottomNav } from '@/components/mobile-bottom-nav';
import { SidebarInset, SidebarTrigger } from '@/components/ui/sidebar';
import { useTranslation } from '@/lib/i18n';
import type { ShellProps } from '../types';

export default function EmberShell({ children }: ShellProps) {
    const { t } = useTranslation();
    const { url } = usePage();
    const isChatRoute = url.startsWith('/ai/chat');

    return (
        <AppShell variant="sidebar">
            <a
                href="#theme-content"
                className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
            >
                {t('common.skipToContent')}
            </a>
            <AppSidebar />
            <SidebarInset className="min-w-0 bg-background">
                <header className="sticky top-0 z-10 flex h-12 shrink-0 items-center gap-2 border-b border-border bg-background px-4">
                    <SidebarTrigger className="-ml-1" />
                    <div className="mx-2 h-4 w-px bg-border" />
                    <span className="hidden text-sm font-black tracking-tight text-muted-foreground sm:inline">
                        {t('shell.ember.panel')}
                    </span>
                </header>
                <div
                    id="theme-content"
                    tabIndex={-1}
                    className="flex min-w-0 flex-1 flex-col overflow-auto pb-24 md:pb-0"
                >
                    {children}
                </div>
            </SidebarInset>
            <MobileBottomNav />

            {/* AI Chat Toggle */}
            {!isChatRoute && (
                <Link
                    href="/ai/chat"
                    className="fixed right-4 bottom-24 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 transition-all hover:scale-105 hover:bg-primary/90 active:scale-95 md:right-6 md:bottom-6"
                    aria-label={t('shell.ember.openChat')}
                >
                    <MessageSquare className="h-6 w-6" />
                </Link>
            )}
        </AppShell>
    );
}
