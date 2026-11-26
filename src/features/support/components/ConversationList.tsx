'use client';

import Link from 'next/link';
import { useState } from 'react';

import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { useConversations } from '@/features/support/hooks/queries';
import type { InboxFilter } from '@/features/support/types';

const FILTERS: { id: InboxFilter; label: string }[] = [
    { id: 'unassigned', label: 'Waiting' },
    { id: 'assigned',   label: 'Being answered' },
    { id: 'resolved',   label: 'Resolved' },
];

/**
 * Conversations, for reference.
 *
 * `mine` is not offered. It means "assigned to me", which on this console would be an Admin
 * asking about chats they are not answering — a filter that reads as a question about your own
 * queue when you do not have one.
 */
export function ConversationList() {
    const [filter, setFilter] = useState<InboxFilter>('unassigned');
    const { data, isPending, isError } = useConversations(filter);

    return (
        <div className="space-y-4">
            <nav className="flex gap-1">
                {FILTERS.map((f) => (
                    <Button
                        key={f.id}
                        size="sm"
                        variant={filter === f.id ? 'secondary' : 'ghost'}
                        onClick={() => setFilter(f.id)}
                        aria-pressed={filter === f.id}
                    >
                        {f.label}
                    </Button>
                ))}
            </nav>

            {isPending && <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div>}
            {isError   && <p className="text-sm text-destructive">Conversations could not be read.</p>}

            {data && data.length === 0 && <p className="text-sm text-muted-foreground">Nothing here.</p>}

            {data && data.length > 0 && (
                <ul className="divide-y rounded-lg border">
                    {data.map((row) => (
                        <li key={row.id}>
                            <Link href={`/support/${row.id}`} className="block px-4 py-3 hover:bg-accent">
                                <div className="flex items-center justify-between gap-3">
                                    <span className="truncate text-sm font-medium">
                                        {row.customerEmail ?? 'Signed-out visitor'}
                                    </span>
                                    <span className="shrink-0 text-xs text-muted-foreground">{row.urgency}</span>
                                </div>
                                <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                                    <code className="rounded bg-muted px-1 py-0.5">{row.reference}</code>
                                    <span>{row.messageCount} message{row.messageCount === 1 ? '' : 's'}</span>
                                    {row.locale !== 'en' && <Badge variant="outline">{row.locale}</Badge>}
                                </div>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
