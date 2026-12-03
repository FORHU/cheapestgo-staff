'use client';

import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { cn } from '@/shared/lib/utils';
import { useConversation, useResolve, useReturnToQueue } from '@/features/support/hooks/queries';
import { actionErrorMessage } from '@/features/support/lib/errors';
import { NON_HUMAN_SENDERS, type SupportMessageView } from '@/features/support/types';
import { Composer } from '@/features/support/components/Composer';
import { Assignment, Holder } from './Assignment';
import { useSession } from '@/shared/auth/useSession';

export function Thread({ id }: { id: string }) {
    const { data, isPending, isError } = useConversation(id);
    const { can, user } = useSession();
    const mayReply = can('support.conversations.reply');

    // Called unconditionally, same as `useConversation` above — the early returns below decide
    // what renders, not whether these mount.
    const resolve = useResolve();
    const returnToQueue = useReturnToQueue();

    if (isPending) return <div className="space-y-3 p-6">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 w-2/3" />)}</div>;
    if (isError)   return <p className="p-6 text-sm text-destructive">This conversation could not be read.</p>;

    /**
     * Resolving and returning are both only yours to do while the backend would actually let
     * you: the same two facts `data.canWrite` already combines for the Composer below —
     * whether this role answers chats at all, and whether this particular one is still yours
     * (or you're an admin, for whom every chat is). A resolved chat has nothing left to do
     * either action to, so it drops out here too rather than offering a control that 409s.
     */
    const mayAct = mayReply && data.canWrite && data.conversation.status !== 'resolved';
    const actionError = resolve.isError ? resolve.error : returnToQueue.isError ? returnToQueue.error : null;

    return (
        <div className="flex h-full flex-col">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b px-6 py-3">
                <div className="space-y-0.5">
                    <h1 className="text-sm font-semibold">
                        <code className="rounded bg-muted px-1 py-0.5 text-xs">{data.conversation.reference}</code>
                    </h1>
                    <p className="text-xs text-muted-foreground">{data.conversation.status}</p>
                    <p className="text-sm"><Holder conversation={data.conversation} /></p>
                </div>

                {user && can('support.conversations.assign') && data.conversation.status !== 'resolved' && (
                    <Assignment key={data.conversation.assignedAdminId} conversation={data.conversation} userId={user.id} />
                )}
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
                            {returnToQueue.isPending ? 'Returning…' : 'Return to queue'}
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
                            {resolve.isPending ? 'Resolving…' : 'Resolve'}
                        </Button>
                    </div>
                )}
            </header>

            {mayAct && actionError && (
                <p className="border-b bg-destructive/5 px-6 py-2 text-xs text-destructive" role="alert">
                    {actionErrorMessage(actionError)}
                </p>
            )}

            <ol className="flex-1 space-y-4 overflow-y-auto p-6">
                {data.messages.map((m) => <li key={m.id}><Turn message={m} /></li>)}
            </ol>

            {/*
              * Two different reasons not to show a composer, and they deserve different words.
              *
              * Without the permission, this reader never answers customers — a Finance Manager
              * checking what was promised about a refund. Saying "assigned to someone else"
              * would suggest it could be theirs.
              *
              * With the permission but `canWrite` false, the chat belongs to another Agent.
              * Absent rather than disabled: a disabled box invites someone to work out why, and
              * the answer is "this is not yours", which is better said than implied.
              */}
            {!mayReply
                ? <p className="border-t px-6 py-4 text-sm text-muted-foreground">
                      Read-only. Replies are sent by the support team.
                  </p>
                : data.canWrite
                    ? <Composer conversationId={id} />
                    : <p className="border-t px-6 py-4 text-sm text-muted-foreground">
                          {data.conversation.assignedAdminId ? 'Another colleague holds this chat.' : 'Waiting for assignment.'}
                      </p>}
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
function Turn({ message }: { message: SupportMessageView }) {
    const fromCustomer = message.senderType === 'customer';
    const nonHuman     = NON_HUMAN_SENDERS.includes(message.senderType);

    return (
        <div className={cn('max-w-[46rem] space-y-1', fromCustomer ? 'mr-auto' : 'ml-auto')}>
            <div className={cn('flex items-center gap-2', fromCustomer ? '' : 'justify-end')}>
                {nonHuman && <Badge variant="assistant">{message.senderType}</Badge>}
                <time className="text-xs text-muted-foreground" dateTime={message.createdAt}>
                    {new Date(message.createdAt).toLocaleString()}
                </time>
            </div>

            <div className={cn(
                'rounded-lg border px-4 py-2 text-sm whitespace-pre-wrap',
                fromCustomer ? 'bg-card' : 'bg-primary/5',
                nonHuman && 'border-assistant/40 bg-assistant/5',
            )}>
                {message.body}
            </div>

            {/*
              * The translation is stored beside the author's words and never recomputed on
              * read, so what an Agent sees is what was shown to the customer — not a fresh
              * rendering that may differ from the one the conversation actually contained.
              */}
            {message.translatedBody && (
                <p className="rounded-md bg-muted px-4 py-2 text-xs text-muted-foreground">
                    {message.translatedBody}
                </p>
            )}
            {message.translationStatus === 'pending' && (
                <p className="text-xs text-muted-foreground">Translating…</p>
            )}
        </div>
    );
}
