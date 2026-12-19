import { Head, usePage } from '@inertiajs/react';
import Heading from '@/components/heading';
import ApprovalCard from '@/components/integrations/ApprovalCard';
import EmptyState from '@/components/integrations/EmptyState';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useTranslation } from '@/lib/i18n';
import type { SharedData } from '@/types';
import type { ApprovalRow, FlashProps } from '@/types/integrations';

interface ApprovalsPageProps {
    pending: ApprovalRow[];
    history: ApprovalRow[];
    flash: FlashProps;
}

export default function Approvals() {
    const { t } = useTranslation();
    const { pending, history, flash } = usePage<
        SharedData & ApprovalsPageProps
    >().props;

    return (
        <>
            <Head title={t('integrations.approvals.title')} />

            <div className="mx-auto max-w-3xl space-y-6 px-4 py-6">
                <Heading
                    title={t('integrations.approvals.title')}
                    description={t('integrations.approvals.description')}
                />

                {flash?.success && (
                    <div className="rounded-xl border border-primary/30 bg-primary/10 p-3 text-sm text-primary">
                        {flash.success}
                    </div>
                )}
                {flash?.error && (
                    <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                        {flash.error}
                    </div>
                )}

                <Tabs defaultValue="pending" className="space-y-4">
                    <TabsList className="border border-border bg-card">
                        <TabsTrigger value="pending">
                            {pending.length > 0
                                ? t('integrations.approvals.tabPendingCount', {
                                      count: pending.length,
                                  })
                                : t('integrations.approvals.tabPending')}
                        </TabsTrigger>
                        <TabsTrigger value="history">
                            {t('integrations.approvals.tabHistory')}
                        </TabsTrigger>
                    </TabsList>

                    <TabsContent value="pending" className="space-y-3">
                        {pending.length === 0 ? (
                            <EmptyState
                                title={t(
                                    'integrations.approvals.emptyPendingTitle',
                                )}
                                description={t(
                                    'integrations.approvals.emptyPendingDescription',
                                )}
                            />
                        ) : (
                            pending.map((approval) => (
                                <ApprovalCard
                                    key={approval.id}
                                    approval={approval}
                                />
                            ))
                        )}
                    </TabsContent>

                    <TabsContent value="history" className="space-y-3">
                        {history.length === 0 ? (
                            <EmptyState
                                title={t(
                                    'integrations.approvals.emptyHistoryTitle',
                                )}
                                description={t(
                                    'integrations.approvals.emptyHistoryDescription',
                                )}
                            />
                        ) : (
                            history.map((approval) => (
                                <ApprovalCard
                                    key={approval.id}
                                    approval={approval}
                                    pending={false}
                                />
                            ))
                        )}
                    </TabsContent>
                </Tabs>
            </div>
        </>
    );
}
