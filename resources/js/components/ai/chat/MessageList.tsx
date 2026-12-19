import { ArrowDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { AssistantMessage } from '@/components/ai/chat/AssistantMessage';
import { UserMessage } from '@/components/ai/chat/UserMessage';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/lib/i18n';
import type {
    ChatMessage,
    Citation,
    DecideApproval,
    PendingApproval,
    ToolActivity,
} from '@/types/chat';

interface MessageListProps {
    messages: ChatMessage[];
    liveText: string;
    liveCitations: Citation[];
    liveTools: ToolActivity[];
    liveReasoning: string;
    reasoningMs: number | null;
    liveApprovals: PendingApproval[];
    /**
     * Decisiones ya enviadas: sus tarjetas no se pintan (ni en vivo ni en los
     * mensajes persistidos) mientras el retomo se procesa.
     */
    hiddenApprovalIds?: string[];
    streaming: boolean;
    onRegenerate: () => void;
    onEdit: (messageId: string, content: string) => void;
    onDecide?: DecideApproval;
    onApproveAll?: (ids: string[]) => void;
    pendingUser?: string | null;
}

export function MessageList({
    messages,
    liveText,
    liveCitations,
    liveTools,
    liveReasoning,
    reasoningMs,
    liveApprovals,
    hiddenApprovalIds = [],
    streaming,
    onRegenerate,
    onEdit,
    onDecide,
    onApproveAll,
    pendingUser = null,
}: MessageListProps) {
    const { t } = useTranslation();
    const containerRef = useRef<HTMLDivElement>(null);
    const contentRef = useRef<HTMLDivElement>(null);
    const [pinned, setPinned] = useState(true);
    const pinnedRef = useRef(true);

    const scrollToBottom = (behavior: ScrollBehavior = 'auto') => {
        const container = containerRef.current;

        if (!container) return;

        container.scrollTo({ top: container.scrollHeight, behavior });
    };

    useEffect(() => {
        pinnedRef.current = pinned;
    }, [pinned]);

    useEffect(() => {
        if (pinned) scrollToBottom();
    }, [
        messages,
        liveText,
        liveReasoning,
        liveTools,
        liveApprovals,
        streaming,
        pinned,
        pendingUser,
    ]);

    useEffect(() => {
        const container = containerRef.current;
        const content = contentRef.current;

        if (
            container === null ||
            content === null ||
            typeof ResizeObserver === 'undefined'
        ) {
            return;
        }

        let frame = 0;

        const observer = new ResizeObserver(() => {
            if (!pinnedRef.current) return;

            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
                container.scrollTop = container.scrollHeight;
            });
        });

        observer.observe(content);

        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
        };
    }, []);

    const handleScroll = () => {
        const container = containerRef.current;

        if (!container) return;

        const distance =
            container.scrollHeight -
            container.scrollTop -
            container.clientHeight;
        setPinned(distance < 80);
    };

    const lastAssistantId =
        [...messages].reverse().find((message) => message.role === 'assistant')
            ?.id ?? null;

    // Las tarjetas en vivo ganan sobre las persistidas: cuando un `router.reload`
    // devuelve el mensaje pausado mientras el stream todavía conserva sus
    // approvals, se pinta una sola vez (dedupe por id). Las decididas se ocultan
    // en ambas fuentes mientras el retomo se procesa.
    const hiddenIds = new Set(hiddenApprovalIds);
    const liveIds = new Set(liveApprovals.map((approval) => approval.id));
    const visibleLiveApprovals = liveApprovals.filter(
        (approval) => !hiddenIds.has(approval.id),
    );

    const showLive =
        streaming ||
        liveText !== '' ||
        liveReasoning !== '' ||
        visibleLiveApprovals.length > 0;

    return (
        <div className="relative min-h-0 flex-1">
            <div
                ref={containerRef}
                onScroll={handleScroll}
                className="h-full overflow-y-auto"
            >
                <div
                    ref={contentRef}
                    className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6"
                >
                    {messages.map((message) =>
                        message.role === 'user' ? (
                            <UserMessage
                                key={message.id}
                                message={message}
                                onEdit={onEdit}
                                disabled={streaming}
                            />
                        ) : (
                            <AssistantMessage
                                key={message.id}
                                content={message.content}
                                citations={message.citations}
                                reasoning={message.reasoning?.text}
                                reasoningMs={message.reasoning?.duration_ms}
                                pendingApprovals={message.pending_approvals.filter(
                                    (approval) =>
                                        !liveIds.has(approval.id) &&
                                        !hiddenIds.has(approval.id),
                                )}
                                onDecide={onDecide}
                                onApproveAll={onApproveAll}
                                onRegenerate={
                                    message.id === lastAssistantId
                                        ? onRegenerate
                                        : undefined
                                }
                                disabled={streaming}
                            />
                        ),
                    )}

                    {pendingUser !== null && pendingUser !== '' && (
                        <article className="flex justify-end">
                            <div className="max-w-[85%] rounded-2xl rounded-tr-sm border border-primary/20 bg-primary/10 px-4 py-2.5 text-sm break-words whitespace-pre-wrap text-foreground">
                                {pendingUser}
                            </div>
                        </article>
                    )}

                    {showLive && (
                        <AssistantMessage
                            content={liveText}
                            citations={liveCitations}
                            tools={liveTools}
                            reasoning={liveReasoning}
                            reasoningMs={reasoningMs}
                            streaming={streaming}
                            pendingApprovals={visibleLiveApprovals}
                            onDecide={onDecide}
                            onApproveAll={onApproveAll}
                        />
                    )}
                </div>
            </div>

            {!pinned && (
                <Button
                    type="button"
                    size="icon"
                    onClick={() => scrollToBottom('smooth')}
                    aria-label={t('ai.chat.scrollToBottom')}
                    className="absolute right-4 bottom-4 h-8 w-8 rounded-full border border-border bg-card text-foreground shadow-lg hover:bg-muted"
                >
                    <ArrowDown className="h-4 w-4" />
                </Button>
            )}
        </div>
    );
}
