import { Head, Link, router } from '@inertiajs/react';
import {
    BrainCircuit,
    MoreHorizontal,
    Pin,
    PinOff,
    RotateCcw,
    Trash2,
} from 'lucide-react';
import { useRef, useState } from 'react';
import ChatAttachmentController from '@/actions/App/Http/Controllers/Ai/ChatAttachmentController';
import ChatController from '@/actions/App/Http/Controllers/Ai/ChatController';
import SourcesController from '@/actions/App/Http/Controllers/Ai/SourcesController';
import { Composer } from '@/components/ai/chat/Composer';
import { MessageList } from '@/components/ai/chat/MessageList';
import { MobileThreadRail } from '@/components/ai/chat/MobileThreadRail';
import { ProviderBadge } from '@/components/ai/chat/ProviderBadge';
import { ThreadSourcesPanel } from '@/components/ai/chat/ThreadSourcesPanel';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
    errorMessageFromPayload,
    useAttachmentUpload,
} from '@/hooks/use-attachment-upload';
import { useChatStream } from '@/hooks/use-chat-stream';
import { aiModuleUrl } from '@/lib/ai-modules';
import { clearChatDraft, loadChatDraft, saveChatDraft } from '@/lib/chat-draft';
import { csrfHeaders } from '@/lib/csrf';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import { index as memoryIndex } from '@/routes/ai/memory';
import type {
    AiChatState,
    ChatAttachment,
    ChatMessage,
    ChatThread,
    ChatTurnMeta,
    DecideApproval,
    SourceMode,
    ToolPolicy,
} from '@/types/chat';

interface ChatThreadProps {
    thread: ChatThread;
    messages: ChatMessage[];
    sources: ChatAttachment[];
    library: ChatAttachment[];
    threads: ChatThread[];
    models: string[];
    toolGroups: { key: string; label: string }[];
    skills: { key: string; name: string }[];
    ai: AiChatState;
}

const AI_MODULE_LABEL_KEYS: Record<string, TranslationKey> = {
    gym: 'ai.modules.gym',
    nutrition: 'ai.modules.nutrition',
    grocery: 'ai.modules.grocery',
    finance: 'ai.modules.finance',
    freelance: 'ai.modules.freelance',
    health: 'ai.modules.health',
    people: 'ai.modules.people',
};

export default function ChatThread({
    thread,
    messages,
    sources,
    library,
    threads,
    models,
    toolGroups,
    skills,
    ai,
}: ChatThreadProps) {
    const { t } = useTranslation();
    const [model, setModel] = useState<string | null>(
        thread.model ?? ai.defaultModel ?? models[0] ?? null,
    );
    const [toolsPolicy, setToolsPolicy] = useState<ToolPolicy>(
        thread.tools_policy ?? { mode: 'auto', groups: [] },
    );
    const [skillKeys, setSkillKeys] = useState<string[]>([]);
    const [forceWeb, setForceWeb] = useState(false);
    const [sourceMode, setSourceMode] = useState<SourceMode>(thread.mode);
    const [deepContext, setDeepContext] = useState(
        thread.deep_context ?? false,
    );
    const [renaming, setRenaming] = useState(false);
    const [title, setTitle] = useState(thread.title);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [pendingMessage, setPendingMessage] = useState<string | null>(null);
    const [composerSeed, setComposerSeed] = useState(() =>
        loadChatDraft(thread.id),
    );
    const [draftToken, setDraftToken] = useState(0);

    const pendingMessageRef = useRef<string | null>(null);
    const lastErrorRef = useRef<string | null>(null);
    const seededMessageRef = useRef<string | null>(null);
    /**
     * Ids de decisiones ya enviadas al backend: sus tarjetas se ocultan mientras
     * el retomo se procesa y vuelven si algo falla (o si se detiene).
     */
    const [submittedDecisions, setSubmittedDecisions] = useState<string[]>([]);
    /**
     * Decisiones juntadas en una pausa mixta (pregunta + aprobación en el mismo
     * bloque): el backend 422ea un retomo parcial porque liquidaría al otro
     * lado, así que se envían todas juntas cuando están completas.
     */
    const [stagedDecisions, setStagedDecisions] = useState<
        Record<
            string,
            {
                action: 'approve' | 'reject' | 'edit';
                result?: string;
                arguments?: Record<string, unknown>;
            }
        >
    >({});

    const clearDecisionState = () => {
        setSubmittedDecisions([]);
        setStagedDecisions({});
    };

    const upload = useAttachmentUpload(thread.id, sources);

    const stream = useChatStream({
        onError: (message, recoverable) => {
            lastErrorRef.current = message;
            // Un retomo fallido restaura sus tarjetas en el servidor: nada que
            // sembrar en el composer (el turno no se perdió, solo la decisión).
            clearDecisionState();

            // Always restore the pending text on the first error of a turn,
            // even when the error message repeats: a failed turn must never
            // eat the user's message. Later errors keep the user's edits.
            const retried = pendingMessageRef.current;

            if (
                retried === null ||
                recoverable ||
                seededMessageRef.current === retried
            )
                return;

            seededMessageRef.current = retried;
            setComposerSeed(retried);
            setDraftToken((token) => token + 1);
        },
        onComplete: () => {
            clearChatDraft(thread.id);

            router.reload({
                only: ['threads', 'messages'],
                onSuccess: () => {
                    stream.reset();
                    clearDecisionState();
                    pendingMessageRef.current = null;
                    setPendingMessage(null);
                    upload.clearImages();
                },
            });
        },
        onPaused: () => {
            // El turno quedó pausado con decisiones pendientes: el mensaje ya
            // está persistido y las tarjetas también, así que se recargan los
            // mensajes (y se limpia el optimista) sin perder las tarjetas en
            // vivo, que MessageList deduplica por id.
            clearDecisionState();

            router.reload({
                only: ['messages'],
                onSuccess: () => {
                    clearChatDraft(thread.id);
                    pendingMessageRef.current = null;
                    setPendingMessage(null);
                },
            });
        },
    });

    const startSend = (message: string) => {
        const attachmentIds = upload.readyImageIds();

        pendingMessageRef.current = message;
        lastErrorRef.current = null;
        seededMessageRef.current = null;
        clearDecisionState();
        saveChatDraft(thread.id, message);
        setPendingMessage(message);
        setComposerSeed('');
        stream.start(ChatController.send.url(), {
            message,
            thread_id: thread.id,
            model: model ?? undefined,
            tools_policy:
                toolsPolicy.mode === 'auto'
                    ? { mode: 'auto', groups: [] }
                    : toolsPolicy,
            force_web: forceWeb ? true : undefined,
            attachment_ids:
                attachmentIds.length > 0 ? attachmentIds : undefined,
            skill_keys: skillKeys.length > 0 ? skillKeys : undefined,
        });
        setForceWeb(false);
    };

    const changeSourceMode = (mode: SourceMode) => {
        if (mode === 'local' || mode === 'off') setForceWeb(false);

        setSourceMode(mode);
        router.patch(
            ChatController.update.url(thread.id),
            { mode },
            { preserveScroll: true, preserveState: true },
        );
    };

    const changeDeepContext = (value: boolean) => {
        setDeepContext(value);
        router.patch(
            ChatController.update.url(thread.id),
            { deep_context: value },
            { preserveScroll: true, preserveState: true },
        );
    };

    const submit = (message: string) => startSend(message);

    const reloadSourceProps = (): Promise<void> =>
        new Promise((resolve) => {
            router.reload({
                only: ['sources', 'library'],
                onFinish: () => resolve(),
            });
        });

    const addComposerFiles = async (
        files: File[] | FileList,
    ): Promise<void> => {
        await upload.addFiles(files);
        await reloadSourceProps();
    };

    const attachSource = async (attachmentId: string): Promise<void> => {
        let succeeded = false;
        let validationError: string | null = null;

        await new Promise<void>((resolve) => {
            router.post(
                SourcesController.attach.url(thread.id),
                { attachment_id: attachmentId },
                {
                    preserveScroll: true,
                    preserveState: true,
                    onSuccess: () => {
                        succeeded = true;
                    },
                    onError: (errors) => {
                        validationError = errors.attachment_id ?? null;
                    },
                    onFinish: () => resolve(),
                },
            );
        });

        if (!succeeded) {
            throw new Error(validationError ?? t('ai.thread.attachError'));
        }

        await reloadSourceProps();
    };

    const detachSource = async (attachmentId: string): Promise<void> => {
        let succeeded = false;

        await new Promise<void>((resolve) => {
            router.delete(
                SourcesController.detach.url({
                    thread: thread.id,
                    attachment: attachmentId,
                }),
                {
                    preserveScroll: true,
                    preserveState: true,
                    onSuccess: () => {
                        succeeded = true;
                    },
                    onFinish: () => resolve(),
                },
            );
        });

        if (!succeeded) {
            throw new Error(t('ai.thread.detachError'));
        }

        upload.removeSource(attachmentId);
        await reloadSourceProps();
    };

    const uploadSource = async (file: File): Promise<void> => {
        const form = new FormData();
        form.append('file', file);
        form.append('thread_id', thread.id);

        const response = await fetch(ChatAttachmentController.store.url(), {
            method: 'POST',
            headers: {
                Accept: 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
                ...csrfHeaders(),
            },
            body: form,
        });

        if (!response.ok) {
            const payload: unknown = await response.json().catch(() => null);

            throw new Error(
                errorMessageFromPayload(payload) ?? t('ai.thread.uploadError'),
            );
        }

        await reloadSourceProps();
    };

    const retry = () => {
        const message = pendingMessageRef.current;

        if (message === null) return;

        setComposerSeed('');
        setDraftToken((token) => token + 1);
        startSend(message);
    };

    const clearPending = () => {
        pendingMessageRef.current = null;
        setPendingMessage(null);
        clearDecisionState();
    };

    const regenerate = () => {
        clearPending();
        stream.start(ChatController.regenerate.url(thread.id), {});
    };

    const edit = (messageId: string, content: string) => {
        clearPending();
        stream.start(ChatController.edit.url(thread.id), {
            message_id: messageId,
            content,
        });
    };

    const decide: DecideApproval = (id, action, payload) => {
        const entry = { action, ...payload };

        // Pausa mixta (pregunta + aprobación): un retomo parcial 422ea y no
        // consume nada, así que la decisión se junta y el retomo sale cuando
        // todas las tarjetas están decididas. Sin mezcla, el retomo es
        // inmediato y el backend coalesce el resto del mismo tipo.
        if (!mixedPause) {
            setSubmittedDecisions((previous) =>
                previous.includes(id) ? previous : [...previous, id],
            );
            stream.start(
                ChatController.approve.url(thread.id),
                {
                    decisions: {
                        [id]: entry,
                    },
                },
                { retainApprovals: true },
            );

            return;
        }

        const next = { ...stagedDecisions, [id]: entry };

        setStagedDecisions(next);
        setSubmittedDecisions((previous) => [...new Set([...previous, id])]);

        if (allPendingIds.every((pendingId) => pendingId in next)) {
            stream.start(
                ChatController.approve.url(thread.id),
                {
                    decisions: Object.fromEntries(
                        allPendingIds.map((pendingId) => [
                            pendingId,
                            next[pendingId],
                        ]),
                    ),
                },
                { retainApprovals: true },
            );
        }
    };

    const approveAll = (ids: string[]) => {
        if (ids.length === 0) return;

        // En pausa mixta "aprobar todo" solo junta las aprobaciones: las
        // preguntas siguen pendientes hasta que se respondan.
        if (mixedPause) {
            const next = { ...stagedDecisions };

            for (const id of ids) next[id] = { action: 'approve' as const };

            setStagedDecisions(next);
            setSubmittedDecisions((previous) => [
                ...new Set([...previous, ...ids]),
            ]);

            if (allPendingIds.every((pendingId) => pendingId in next)) {
                stream.start(
                    ChatController.approve.url(thread.id),
                    {
                        decisions: Object.fromEntries(
                            allPendingIds.map((pendingId) => [
                                pendingId,
                                next[pendingId],
                            ]),
                        ),
                    },
                    { retainApprovals: true },
                );
            }

            return;
        }

        setSubmittedDecisions((previous) => [
            ...new Set([...previous, ...ids]),
        ]);
        stream.start(
            ChatController.approve.url(thread.id),
            {
                decisions: Object.fromEntries(
                    ids.map((id) => [id, { action: 'approve' }]),
                ),
            },
            { retainApprovals: true },
        );
    };

    const commitRename = () => {
        const trimmed = title.trim();

        setRenaming(false);

        if (trimmed === '' || trimmed === thread.title) {
            setTitle(thread.title);

            return;
        }

        router.patch(
            ChatController.update.url(thread.id),
            { title: trimmed },
            { preserveScroll: true, preserveState: true },
        );
    };

    const togglePinned = () => {
        router.patch(
            ChatController.update.url(thread.id),
            { pinned: !thread.is_pinned },
            { preserveScroll: true, preserveState: true },
        );
    };

    const composerAttachments = upload.attachments.filter(
        (attachment) => attachment.kind !== 'document',
    );

    // Todas las tarjetas pendientes (en vivo primero, persistidas después, por
    // id): es el conjunto que un retomo debe decidir completo en pausa mixta.
    const allPendings = [
        ...stream.pendingApprovals,
        ...messages.flatMap((message) =>
            message.role === 'assistant' ? message.pending_approvals : [],
        ),
    ].filter(
        (approval, index, list) =>
            list.findIndex((other) => other.id === approval.id) === index,
    );
    const allPendingIds = allPendings.map((approval) => approval.id);
    const mixedPause =
        allPendings.some((approval) => approval.kind === 'question') &&
        allPendings.some((approval) => approval.kind === 'approval');
    const stagedCount = Object.keys(stagedDecisions).length;
    const awaitingStagedRest =
        mixedPause && stagedCount > 0 && stagedCount < allPendingIds.length;

    const hasPendingApprovals = allPendings.length > 0;

    // `moduleTitle` is only set for a known module key, so the back link always
    // points at a real `/ai/{module}` page.
    const threadModule = thread.module ?? null;
    const moduleTitle =
        threadModule !== null && AI_MODULE_LABEL_KEYS[threadModule]
            ? t(AI_MODULE_LABEL_KEYS[threadModule])
            : null;

    // The live event wins while a turn streams: the persisted `meta.ai` of the
    // last assistant message only arrives after the reload that saves it.
    const persistedMeta = messages.reduce<ChatTurnMeta | null>(
        (found, message) => {
            if (message.role !== 'assistant') return found;

            return message.meta?.ai ?? found;
        },
        null,
    );

    const turnMeta = stream.meta ?? persistedMeta;

    return (
        <>
            <Head title={thread.title} />

            <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-3 sm:px-4">
                <MobileThreadRail
                    threads={threads}
                    activeThreadId={thread.id}
                />
                {renaming ? (
                    <Input
                        autoFocus
                        maxLength={120}
                        value={title}
                        onChange={(event) => setTitle(event.target.value)}
                        onBlur={commitRename}
                        onKeyDown={(event) => {
                            if (event.key === 'Enter') commitRename();
                            if (event.key === 'Escape') {
                                setTitle(thread.title);
                                setRenaming(false);
                            }
                        }}
                        className="h-8 max-w-sm border-border bg-card text-sm"
                        aria-label={t('ai.chat.renameThread')}
                    />
                ) : (
                    <button
                        type="button"
                        onClick={() => setRenaming(true)}
                        className="min-w-0 truncate text-sm font-bold text-foreground hover:text-primary"
                        title={thread.title}
                    >
                        {thread.title}
                    </button>
                )}

                {thread.is_pinned && (
                    <Pin className="h-3.5 w-3.5 shrink-0 text-primary" />
                )}

                <Link
                    href={memoryIndex.url({ query: { thread: thread.id } })}
                    className="ml-1 flex shrink-0 items-center gap-1 rounded-md border border-border bg-card px-2 py-0.5 text-[10px] text-muted-foreground hover:text-foreground"
                    title={t('ai.chat.viewThreadMemory')}
                >
                    <BrainCircuit className="h-3 w-3" />
                    {t('ai.memory.title')}
                    {thread.memories_count ? ` · ${thread.memories_count}` : ''}
                </Link>

                {threadModule !== null && moduleTitle !== null && (
                    <Link
                        href={aiModuleUrl(threadModule)}
                        className="shrink-0 text-xs text-muted-foreground hover:text-primary"
                        data-test="thread-module-back"
                    >
                        {t('ai.chat.backToModule', { module: moduleTitle })}
                    </Link>
                )}

                {turnMeta !== null && <ProviderBadge meta={turnMeta} />}

                <div className="ml-auto flex items-center gap-1">
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground hover:text-foreground"
                                aria-label={t('ai.chat.threadActions')}
                            >
                                <MoreHorizontal className="h-4 w-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                            align="end"
                            className="border-border bg-card"
                        >
                            <DropdownMenuItem
                                onSelect={() => setRenaming(true)}
                            >
                                {t('ai.chat.rename')}
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={togglePinned}>
                                {thread.is_pinned ? (
                                    <PinOff className="mr-2 h-3.5 w-3.5" />
                                ) : (
                                    <Pin className="mr-2 h-3.5 w-3.5" />
                                )}
                                {thread.is_pinned
                                    ? t('ai.chat.unpin')
                                    : t('ai.chat.pin')}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                                onSelect={() => setConfirmOpen(true)}
                                className="text-destructive focus:text-destructive"
                            >
                                <Trash2 className="mr-2 h-3.5 w-3.5" />
                                {t('common.delete')}
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </header>

            <MessageList
                messages={messages}
                liveText={stream.text}
                liveCitations={stream.citations}
                liveTools={stream.tools}
                liveReasoning={stream.reasoning}
                reasoningMs={stream.reasoningMs}
                liveApprovals={stream.pendingApprovals}
                hiddenApprovalIds={submittedDecisions}
                streaming={stream.status === 'streaming'}
                onRegenerate={regenerate}
                onEdit={edit}
                onDecide={decide}
                onApproveAll={approveAll}
                pendingUser={pendingMessage}
            />

            {awaitingStagedRest && (
                <div className="mx-auto w-full max-w-3xl px-4" role="status">
                    {/* ai.chat.stagedDecisionHint — Decisión guardada: decidí las tarjetas restantes para continuar. */}
                    <p className="text-xs text-muted-foreground">
                        {t('ai.chat.stagedDecisionHint')}
                    </p>
                </div>
            )}

            {stream.error && (
                <div
                    className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 px-4"
                    role="alert"
                >
                    <p className="text-xs text-destructive">{stream.error}</p>

                    {pendingMessage !== null && (
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={retry}
                            className="h-7 shrink-0 border-border bg-card text-xs text-foreground hover:bg-muted"
                        >
                            <RotateCcw className="mr-1.5 h-3 w-3" />
                            {t('ai.common.retry')}
                        </Button>
                    )}
                </div>
            )}

            <div className="shrink-0 border-t border-border bg-background/80 px-4 py-3 backdrop-blur">
                <div className="mx-auto w-full max-w-3xl">
                    <Composer
                        key={draftToken}
                        initialValue={composerSeed}
                        models={models}
                        toolGroups={toolGroups}
                        toolsPolicy={toolsPolicy}
                        activeToolGroups={stream.toolPolicy?.groups}
                        onToolsPolicyChange={setToolsPolicy}
                        skills={skills}
                        selectedSkills={skillKeys}
                        onSelectedSkillsChange={setSkillKeys}
                        sourceMode={sourceMode}
                        forceWeb={forceWeb}
                        deepContext={deepContext}
                        onSourceModeChange={changeSourceMode}
                        onForceWebChange={setForceWeb}
                        onDeepContextChange={changeDeepContext}
                        hasTavilyKey={ai.has_tavily_key}
                        model={model}
                        onModelChange={setModel}
                        attachments={composerAttachments}
                        onAddFiles={addComposerFiles}
                        onRemoveAttachment={upload.remove}
                        onRetryAttachment={upload.retry}
                        uploading={upload.uploading}
                        attachmentFailed={upload.hasFailed}
                        attachmentError={upload.error}
                        onDismissAttachmentError={upload.dismissError}
                        onSubmit={submit}
                        onStop={stream.stop}
                        streaming={stream.status === 'streaming'}
                        disabled={!ai.configured || hasPendingApprovals}
                    />
                    <p className="mt-1.5 text-center text-[10px] text-muted-foreground">
                        {t('ai.chat.disclaimer')}
                    </p>

                    <ThreadSourcesPanel
                        sources={sources}
                        library={library}
                        stagedImageIds={composerAttachments.map(
                            (attachment) => attachment.id,
                        )}
                        onAttach={attachSource}
                        onDetach={detachSource}
                        onUseImage={upload.stageImage}
                        onUpload={uploadSource}
                        disabled={stream.status === 'streaming'}
                    />
                </div>
            </div>

            <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
                <DialogContent className="border-border bg-card sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            {t('ai.chat.deleteThreadTitle')}
                        </DialogTitle>
                        <DialogDescription>
                            {(thread.memories_count ?? 0) > 0
                                ? t(
                                      thread.memories_count === 1
                                          ? 'ai.chat.deleteThreadConfirmMemoriesOne'
                                          : 'ai.chat.deleteThreadConfirmMemoriesOther',
                                      {
                                          title: thread.title,
                                          count: thread.memories_count ?? 0,
                                      },
                                  )
                                : t('ai.chat.deleteThreadConfirm', {
                                      title: thread.title,
                                  })}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="gap-2">
                        <Button
                            variant="ghost"
                            onClick={() => setConfirmOpen(false)}
                        >
                            {t('common.cancel')}
                        </Button>
                        <Button
                            onClick={() =>
                                router.delete(
                                    ChatController.destroy.url(thread.id),
                                )
                            }
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                            {t('common.delete')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
