import type { TranslationKey, TranslationReplacements } from '@/lib/i18n';
import type { ApprovalPayload, Citation, ChatTurnMeta } from '@/types/chat';

type Translator = (
    key: TranslationKey,
    replacements?: TranslationReplacements,
) => string;

export interface ChatStreamHandlers {
    onThread?: (threadId: string) => void;
    onTextDelta?: (delta: string) => void;
    onReasoningDelta?: (delta: string) => void;
    onCitation?: (citation: Citation) => void;
    onToolCall?: (tool: { id: string; name: string }) => void;
    onToolResult?: (tool: {
        id: string;
        name: string;
        successful: boolean;
    }) => void;
    onTools?: (groups: string[], mode: string) => void;
    onApprovalRequest?: (approvals: ApprovalPayload[]) => void;
    /** Qué proveedor respondió el turno, y si hubo que saltar al de respaldo. */
    onMeta?: (meta: ChatTurnMeta) => void;
    onError?: (message: string, recoverable: boolean) => void;
}

interface StreamEvent {
    type?: string;
    threadId?: string;
    delta?: string;
    reasoning_id?: string;
    citation?: { url?: string; title?: string | null };
    tool_id?: string;
    tool_name?: string;
    successful?: boolean;
    groups?: string[];
    mode?: string;
    approvals?: ApprovalPayload[];
    provider?: string | null;
    fallback?: boolean;
    message?: string;
    recoverable?: boolean;
}

function readCookie(name: string): string {
    const match = document.cookie
        .split('; ')
        .find((cookie) => cookie.startsWith(`${name}=`));

    return match ? decodeURIComponent(match.split('=').slice(1).join('=')) : '';
}

function dispatch(
    event: StreamEvent,
    handlers: ChatStreamHandlers,
    t: Translator,
): void {
    const isProviderError =
        event.type === 'error' ||
        (typeof event.message === 'string' &&
            typeof event.recoverable === 'boolean');

    if (isProviderError) {
        handlers.onError?.(
            event.message ?? t('ai.stream.generationFailed'),
            event.recoverable === true,
        );

        return;
    }

    switch (event.type) {
        case 'thread':
            if (event.threadId) handlers.onThread?.(event.threadId);
            break;
        case 'text_delta':
            if (event.delta) handlers.onTextDelta?.(event.delta);
            break;
        case 'reasoning_delta':
            if (event.delta) handlers.onReasoningDelta?.(event.delta);
            break;
        case 'citation':
            if (event.citation?.url) {
                handlers.onCitation?.({
                    url: event.citation.url,
                    title: event.citation.title ?? null,
                });
            }
            break;
        case 'tool_call':
            if (event.tool_id)
                handlers.onToolCall?.({
                    id: event.tool_id,
                    name: event.tool_name ?? 'tool',
                });
            break;
        case 'tools':
            handlers.onTools?.(event.groups ?? [], event.mode ?? 'auto');
            break;
        case 'tool_result':
            if (event.tool_id) {
                handlers.onToolResult?.({
                    id: event.tool_id,
                    name: event.tool_name ?? 'tool',
                    successful: event.successful !== false,
                });
            }
            break;
        case 'tool_approval_request':
            if (Array.isArray(event.approvals))
                handlers.onApprovalRequest?.(event.approvals);
            break;
        case 'meta':
            // Se emite al cerrar el turno, antes del [DONE]: permite pintar el
            // proveedor sin recargar los mensajes ya persistidos.
            handlers.onMeta?.({
                provider: event.provider ?? null,
                fallback: event.fallback === true,
            });
            break;
        default:
            break;
    }
}

export async function streamChatRequest(
    url: string,
    body: Record<string, unknown>,
    handlers: ChatStreamHandlers,
    signal: AbortSignal | undefined,
    t: Translator,
): Promise<void> {
    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            'X-XSRF-TOKEN': readCookie('XSRF-TOKEN'),
        },
        body: JSON.stringify(body),
        signal,
    });

    if (!response.ok) {
        let message = t('ai.stream.startFailed');

        try {
            const payload = await response.json();
            message = payload.message ?? message;
        } catch {
            // respuesta sin cuerpo JSON
        }

        throw new Error(message);
    }

    const reader = response.body?.getReader();

    if (!reader) {
        throw new Error(t('ai.stream.unsupported'));
    }

    const decoder = new TextDecoder();
    let buffer = '';
    let finished = false;

    try {
        while (true) {
            const { done, value } = await reader.read();

            if (done) break;

            buffer += decoder.decode(value, { stream: true });

            const parts = buffer.split('\n\n');
            buffer = parts.pop() ?? '';

            for (const part of parts) {
                const line = part.trim();

                if (!line.startsWith('data:')) continue;

                const payload = line.slice(5).trim();

                if (payload === '') continue;

                if (payload === '[DONE]') {
                    finished = true;

                    return;
                }

                try {
                    dispatch(JSON.parse(payload) as StreamEvent, handlers, t);
                } catch {
                    // línea no JSON
                }
            }
        }
    } catch (caught) {
        if (caught instanceof DOMException && caught.name === 'AbortError') {
            throw caught;
        }

        throw new Error(t('ai.stream.interrupted'));
    }

    if (!finished) {
        throw new Error(t('ai.stream.interrupted'));
    }
}
