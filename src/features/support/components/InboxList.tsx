'use client';

import Link from 'next/link';
import { ChevronRight, Inbox, MessageSquareText } from 'lucide-react';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';
import { ApiError } from '@/shared/lib/http';
import type { useInbox } from '@/features/support/hooks/queries';
import type { InboxFilter } from '@/features/support/types';
import { Holder } from './Assignment';

const empty: Record<InboxFilter, string> = {
    unassigned: 'No conversations waiting',
    mine: 'No conversations assigned to you',
    assigned: 'No assigned conversations',
    resolved: 'No resolved conversations yet',
};

const priorityTone: Record<string, string> = {
    critical: 'bg-destructive/10 text-destructive', now: 'bg-destructive/10 text-destructive',
    high: 'bg-urgency-soon/10 text-urgency-soon', soon: 'bg-urgency-soon/10 text-urgency-soon',
};

export function inboxHref(filter: InboxFilter, id?: string) {
    const params = new URLSearchParams();
    if (filter !== 'unassigned') params.set('filter', filter);
    if (id) params.set('conversation', id);
    return params.size ? `/support?${params}` : '/support';
}

// The API orders the waiting queue by priority. A preview takes the first rows in that order.
export function InboxList({ queue, filter, selectedId, limit, expanded }: {
    queue: ReturnType<typeof useInbox>; filter: InboxFilter; selectedId?: string | null; limit?: number; expanded?: boolean;
}) {
    const { data, isPending, isError, error, refetch, isFetching } = queue;

    if (isPending) return (
        <div className="space-y-3 p-4" role="status" aria-label="Loading conversations">
            {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-12" />)}
        </div>
    );
    if (isError) return (
        <div className="space-y-3 p-5 text-sm" role="alert">
            <p>{error instanceof ApiError && error.status === 403 ? 'This account cannot read the support queue.' : 'The queue could not be read.'}</p>
            <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>Retry queue</Button>
        </div>
    );
    if (data.length === 0) return (
        <div className="grid justify-items-center gap-3 px-4 py-10 text-center text-sm text-muted-foreground">
            <Inbox size={25} strokeWidth={1.5} aria-hidden />
            <p className="font-medium text-foreground">{empty[filter]}</p>
            {filter === 'unassigned' && <p className="max-w-64 text-xs">New conversations appear here when a customer asks for support.</p>}
        </div>
    );

    return (
        <>
        {expanded && <div aria-hidden className="meta-label hidden grid-cols-[minmax(0,1fr)_7rem_10rem] gap-3 border-b bg-muted/70 px-5 py-2.5 text-muted-foreground sm:grid">
            <span>Customer / reference</span><span>Priority</span><span>Last activity</span>
        </div>}
        <ul className="divide-y">
            {data.slice(0, limit).map(row => (
                <li key={row.id}>
                    <Link href={inboxHref(filter, row.id)} id={`queue-${row.id}`} prefetch={false} scroll={false}
                        aria-current={selectedId === row.id ? 'true' : undefined}
                        className={cn('group flex min-w-0 items-center gap-3 px-4 py-4 hover:bg-muted/70 focus-visible:-outline-offset-2 sm:px-5',
                            selectedId === row.id && 'bg-secondary')}>
                        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-sm font-semibold text-muted-foreground uppercase">
                            {row.customerEmail?.slice(0, 1) || <MessageSquareText size={15} />}
                        </span>
                        <div className="min-w-0 flex-1">
                            {row.status !== 'resolved' && row.nextUpdateAt && Date.parse(row.nextUpdateAt) <= Date.now() &&
                                <span className="text-xs font-semibold text-destructive">Update overdue</span>}
                            <p className="truncate text-sm font-semibold" title={row.customerEmail ?? undefined}>{row.customerEmail ?? 'Signed-out visitor'}</p>
                            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                                <span className="font-mono">{row.reference}</span>
                                <span>·</span><span>{row.messageCount} {row.messageCount === 1 ? 'message' : 'messages'}</span>
                                {row.locale !== 'en' && <span className="uppercase">{row.locale}</span>}
                                <Holder conversation={row} />
                            </p>
                        </div>
                        <span className={expanded ? 'shrink-0 sm:w-28' : 'shrink-0'}><span className={cn('inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[11px] font-semibold capitalize',
                            priorityTone[row.urgency] ?? 'bg-muted text-muted-foreground')}>
                            <span aria-hidden className="size-1.5 rounded-full bg-current" />{row.urgency}
                        </span></span>
                        {expanded && <time dateTime={row.updatedAt} className="hidden w-40 shrink-0 text-xs text-muted-foreground tabular-nums sm:block">
                            {new Date(row.updatedAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </time>}
                        {limit && <ChevronRight size={14} aria-hidden className="hidden shrink-0 text-muted-foreground sm:block" />}
                    </Link>
                </li>
            ))}
        </ul>
        </>
    );
}
