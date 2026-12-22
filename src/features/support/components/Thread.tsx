'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, FileText, Flag, LockKeyhole, MessageSquare, Undo2 } from 'lucide-react';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { cn } from '@/shared/lib/utils';
import { useConversation, useInternalNotes, useResolve, useRetryTranslation, useReturnToQueue } from '@/features/support/hooks/queries';
import { actionErrorMessage } from '@/features/support/lib/errors';
import { NON_HUMAN_SENDERS, type SupportMessageView } from '@/features/support/types';
import { Composer } from '@/features/support/components/Composer';
import { attachmentHref } from '@/features/support/api/desk.api';
import { CaseProgress } from './CaseProgress';
import { PrioritySelect } from './DeskControls';
import { Assignment, Holder } from './Assignment';
import { InternalNotes } from './InternalNotes';
import { ThreadEscalations } from './Escalations';
import { RefundRequest } from '@/features/refunds/RefundRequest';
import { useSession } from '@/shared/auth/useSession';

export function Thread({ id, customer }: { id: string; customer?: string | null }) {
    const { data, isPending, isError, isFetching, refetch } = useConversation(id);
    const { can, user } = useSession();
    const mayReply = can('support.conversations.reply');
    const notes = useInternalNotes(id, mayReply && !!data && !isError);
    const mayEscalate = can('support.conversations.escalate');
    const [view, setView] = useState<'messages' | 'notes' | 'escalations'>('messages');
    const notesOpen = mayReply && view === 'notes';
    const escalationsOpen = mayEscalate && view === 'escalations';
    const messagesOpen = !notesOpen && !escalationsOpen;
    const transcript = useRef<HTMLOListElement>(null);
    const followLatest = useRef(true);
    const messages = data?.messages;
    useEffect(() => {
        const list = transcript.current;
        if (list && messagesOpen && followLatest.current) list.scrollTop = list.scrollHeight;
    }, [messages, messagesOpen]);

    // Called unconditionally, same as `useConversation` above — the early returns below decide
    // what renders, not whether these mount.
    const resolve = useResolve();
    const returnToQueue = useReturnToQueue();

    if (isPending) return <div className="space-y-3 p-6">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 w-2/3" />)}</div>;
    if (isError) return <div className="space-y-3 p-5 text-sm" role="alert">
        <p>This conversation could not be read.</p>
        <Button size="sm" variant="outline" disabled={isFetching} onClick={() => refetch()}>Retry conversation</Button>
    </div>;

    /**
     * Resolving and returning are both only yours to do while the backend would actually let
     * you: the same two facts `data.canWrite` already combines for the Composer below —
     * whether this role answers chats at all, and whether this particular one is still yours
     * (or you're an admin, for whom every chat is). A resolved chat has nothing left to do
     * either action to, so it drops out here too rather than offering a control that 409s.
     */
    const resolved = data.conversation.status === 'resolved';
    const mayAct = mayReply && data.canWrite && !resolved;
    const actionError = resolve.isError ? resolve.error : returnToQueue.isError ? returnToQueue.error : null;
    const status = ({ waiting_human: 'Waiting for support', human_active: 'In progress' } as Record<string, string>)[data.conversation.status]
        ?? data.conversation.status.replaceAll('_', ' ');
    const readOnlyReason = resolved ? 'This conversation is resolved.'
        : !mayReply ? 'Read-only. Replies are sent by the support team.'
        : data.conversation.assignedAdminId ? 'Assigned to another agent. You can still add internal notes.'
        : 'This conversation is waiting for an assignment.';

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b px-4 pt-1 pb-3 sm:px-5">
                <div className="min-w-0">
                    <h2 className="truncate text-base font-semibold">{customer || data.conversation.reference}</h2>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        {customer && <span className="font-mono">{data.conversation.reference}</span>}
                        <span className="rounded bg-muted px-1.5 py-0.5 capitalize">{status}</span>
                        <Holder conversation={data.conversation} />
                    </p>
                </div>

                {user && can('support.conversations.assign') && !resolved && (
                    <Assignment key={data.conversation.assignedAdminId} conversation={data.conversation} userId={user.id} />
                )}
                {mayAct && <PrioritySelect conversationId={data.conversation.id} />}
                {mayAct && (
                    <div className="flex items-center gap-2">
                        {user?.id === data.conversation.assignedAdminId && <Button
                            size="sm"
                            variant="outline"
                            disabled={resolve.isPending || returnToQueue.isPending}
                            onClick={() => {
                                // Whichever action the previous click left in error, it is not
                                // about this one — shown or not, it must not outlive it.
                                resolve.reset();
                                returnToQueue.reset();
                                returnToQueue.mutate(id);
                            }}
                        >
                            <Undo2 />{returnToQueue.isPending ? 'Returning…' : 'Return to queue'}
                        </Button>}
                        <Button
                            size="sm"
                            disabled={resolve.isPending || returnToQueue.isPending}
                            onClick={() => {
                                resolve.reset();
                                returnToQueue.reset();
                                resolve.mutate(id);
                            }}
                        >
                            <Check />{resolve.isPending ? 'Resolving…' : 'Resolve'}
                        </Button>
                    </div>
                )}
            </header>

            {mayReply && !resolved && <CaseProgress key={id} conversation={data.conversation} canWrite={mayAct} />}
            {mayAct && actionError && (
                <p className="border-b bg-destructive/5 px-6 py-2 text-xs text-destructive" role="alert">
                    {actionErrorMessage(actionError)}
                </p>
            )}

            {mayAct && can('payments.refund.request') && <div className="max-h-80 overflow-auto px-3 py-2">
                <RefundRequest key={id} conversationId={id} />
            </div>}

            {(mayReply || mayEscalate) && <div role="group" aria-label="Conversation view" className="flex shrink-0 flex-wrap gap-1 border-b px-3 py-1.5 sm:px-4">
                <Button variant={messagesOpen ? 'secondary' : 'ghost'} size="sm" aria-pressed={messagesOpen} onClick={() => setView('messages')}>
                    <MessageSquare aria-hidden />Customer messages
                </Button>
                {mayReply && <Button variant={notesOpen ? 'secondary' : 'ghost'} size="sm" aria-pressed={notesOpen} onClick={() => setView('notes')}>
                    <LockKeyhole aria-hidden />Internal notes
                    {notes.isSuccess && notes.data.length > 0 && <span className="rounded bg-muted px-1.5 font-mono text-xs text-muted-foreground">
                        {notes.data.length}<span className="sr-only"> saved</span>
                    </span>}
                </Button>}
                {mayEscalate && <Button variant={escalationsOpen ? 'secondary' : 'ghost'} size="sm" aria-pressed={escalationsOpen} onClick={() => setView('escalations')}>
                    <Flag aria-hidden />Escalations
                </Button>}
            </div>}
            <div className={messagesOpen ? 'flex min-h-0 flex-1 flex-col' : 'hidden'}>
                <ol ref={transcript} aria-label="Conversation transcript" onScroll={e => {
                    const list = e.currentTarget;
                    followLatest.current = list.scrollHeight - list.clientHeight - list.scrollTop < 48;
                }} className="min-h-0 flex-1 space-y-5 overflow-y-auto bg-background p-4 sm:p-6">
                    {data.messages.length === 0 && <li className="text-center text-sm text-muted-foreground">No messages yet.</li>}
                    {data.messages.map((m) => <li key={m.id}><Turn message={m} conversationId={id} /></li>)}
                </ol>

                {mayAct ? <Composer conversationId={id} /> : <p className="flex items-center gap-2 border-t px-4 py-4 text-sm text-muted-foreground">
                    <LockKeyhole size={15} aria-hidden className="shrink-0" />{readOnlyReason}
                </p>}
            </div>
            {mayReply && <InternalNotes id={id} active={notesOpen} notes={notes} />}
            {mayEscalate && <ThreadEscalations id={id} active={escalationsOpen} canSend={data.canWrite && !resolved} />}
        </div>
    );
}

/**
 * One turn.
 *
 * Three populations, not two: the customer, us, and whoever is not a person. `assistant` never
 * arrives today, but an Agent inheriting a conversation an AI started has to see at a glance
 * what was said on our behalf before they took it over — and be able to correct it. That is a
 * rendering decision, so it belongs here and not in whatever ships the AI.
 */
function Turn({ message, conversationId }: { message: SupportMessageView; conversationId: string }) {
    const fromCustomer = message.senderType === 'guest' || message.senderType === 'customer';
    const nonHuman     = NON_HUMAN_SENDERS.includes(message.senderType);
    const english = fromCustomer && message.translatedLang === 'en' && message.translatedBody;
    const missing = fromCustomer && !english && (message.needsEnglishTranslation ??
        (message.translationStatus === 'untranslated' && message.translatedLang === 'en'));

    return (
        <div className={cn('w-fit max-w-[92%] space-y-1.5 sm:max-w-[85%]', fromCustomer ? 'mr-auto' : 'ml-auto')}>
            <div className={cn('flex items-center gap-2', fromCustomer ? '' : 'justify-end')}>
                {nonHuman ? <Badge variant="assistant">{message.senderType}</Badge>
                    : <span className="text-xs font-semibold capitalize">{fromCustomer ? 'Customer' : message.senderType === 'agent' ? 'Support team' : message.senderType}</span>}
                <time className="text-xs text-muted-foreground" dateTime={message.createdAt}>
                    {new Date(message.createdAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </time>
            </div>

            <div className={cn(
                'rounded-xl border px-3.5 py-2.5 text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap',
                fromCustomer ? 'rounded-tl-sm bg-card' : 'rounded-tr-sm border-primary/15 bg-secondary',
                nonHuman && 'border-assistant/40 bg-assistant/5',
            )}>
                {english ? <>
                    <span className="mb-1 block text-xs font-medium text-muted-foreground">English translation</span>
                    <span lang="en">{english}</span>
                    <details className="group mt-2 border-t pt-1.5">
                        <summary className="w-fit rounded-sm text-xs font-medium text-primary">
                            <span className="group-open:hidden">Show original</span>
                            <span className="hidden group-open:inline">Hide original</span>
                        </summary>
                        <p dir="auto" className="mt-2">{message.body}</p>
                    </details>
                </> : <span dir="auto">{message.body}</span>}
            </div>

            {!!message.attachments?.length && <ul aria-label="Message attachments" className="space-y-1">
                {message.attachments.map(file => <li key={file.id} className="flex items-baseline gap-1.5 text-xs">
                    <FileText size={14} aria-hidden className="shrink-0 self-start text-muted-foreground" />
                    {file.bytesDeleted
                        ? <span className="wrap-anywhere text-muted-foreground">{file.fileName} · File expired</span>
                        : <a href={attachmentHref(file.id)} target="_blank" rel="noreferrer"
                            className="rounded-sm font-medium wrap-anywhere text-primary underline underline-offset-2 focus-visible:outline-ring">
                            {file.fileName}<span className="sr-only"> (opens in a new tab)</span>
                        </a>}
                </li>)}
            </ul>}

            {!english && message.translatedBody && (
                <p lang={message.translatedLang ?? undefined} className="rounded-md bg-muted px-4 py-2 text-xs wrap-anywhere whitespace-pre-wrap text-muted-foreground">
                    {message.translatedBody}
                </p>
            )}
            {message.translationStatus === 'pending' ? (
                <p role="status" className="text-xs text-muted-foreground">Translating…</p>
            ) : missing && <TranslationAction conversationId={conversationId} message={message} />}
        </div>
    );
}

function TranslationAction({ conversationId, message }: { conversationId: string; message: SupportMessageView }) {
    const retry = useRetryTranslation(conversationId);
    const failed = message.translationStatus === 'untranslated' || retry.isError;
    return <div className="flex flex-wrap items-center gap-x-2 text-xs">
        <span role="status" className="text-muted-foreground">
            {retry.isPending ? 'Translating into English…' : failed ? 'English translation unavailable.' : 'English translation needed.'}
        </span>
        <Button variant="link" size="sm" className="px-1" disabled={retry.isPending} onClick={() => retry.mutate(message.id)}>
            {failed ? 'Retry translation' : 'Translate to English'}
        </Button>
    </div>;
}
