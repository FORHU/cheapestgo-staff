'use client';

import Link from 'next/link';

import { Badge } from '@/shared/components/ui/badge';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { cn } from '@/shared/lib/utils';
import { useConversation } from '@/features/support/hooks/queries';
import { NON_HUMAN_SENDERS, type SupportMessageView } from '@/features/support/types';

/**
 * A conversation, as an Admin reads it.
 *
 * No composer, ever — not a disabled one. A reply box that cannot be used invites someone to
 * work out why; its absence plus one sentence says it outright. Answering lives on the support
 * host, and the way to answer is to go there.
 */
export function ReadOnlyThread({ id }: { id: string }) {
    const { data, isPending, isError } = useConversation(id);

    if (isPending) return <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 w-2/3" />)}</div>;
    if (isError)   return <p className="text-sm text-destructive">This conversation could not be read.</p>;

    return (
        <div className="space-y-6">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
                <div className="space-y-1">
                    <h1 className="text-sm font-semibold">
                        <code className="rounded bg-muted px-1 py-0.5 text-xs">{data.conversation.reference}</code>
                    </h1>
                    <p className="text-xs text-muted-foreground">{data.conversation.status}</p>
                </div>
                <Link href="/support" className="text-xs text-muted-foreground underline underline-offset-4">
                    All conversations
                </Link>
            </header>

            <ol className="space-y-4">
                {data.messages.map((m) => <li key={m.id}><Turn message={m} /></li>)}
            </ol>

            <p className="border-t pt-4 text-sm text-muted-foreground">
                Read-only. Answering happens on the support host.
            </p>
        </div>
    );
}

/**
 * Three populations: the customer, us, and whoever is not a person.
 *
 * Rendered identically to the support desk on purpose. An Admin reading a conversation for
 * reference and the Agent who answered it must see the same thing, or the reference is
 * worthless — in particular, both have to be able to tell what was said on our behalf by
 * something nobody typed.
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
            {message.translatedBody && (
                <p className="rounded-md bg-muted px-4 py-2 text-xs text-muted-foreground">{message.translatedBody}</p>
            )}
        </div>
    );
}
