'use client';

import { Badge } from '@/shared/components/ui/badge';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { cn } from '@/shared/lib/utils';
import { useInbox } from '@/features/support/hooks/queries';
import { Holder } from './Assignment';
import type { InboxFilter, InboxRow } from '@/features/support/types';

/**
 * The queue, in the server's order.
 *
 * Never re-sorted here. The server orders by proximity to travel, and a desk that applied its
 * own rule would be a second opinion about urgency that nobody could reconcile with the one
 * the API enforces.
 */
/**
 * Selection is state, not a route.
 *
 * The thread sits beside this list rather than replacing it, so opening one is not a
 * navigation — and making it one would reload the layout, and with it the single
 * `EventSource` the whole console shares.
 */
export function InboxList({ filter, selectedId, onOpen, enabled }: {
    filter:     InboxFilter;
    selectedId: string | null;
    onOpen:     (id: string) => void;
    enabled:    boolean;
}) {
    const { data, isPending, isError } = useInbox(filter, enabled);

    if (isPending) {
        return (
            <ul className="space-y-1 p-2">
                {Array.from({ length: 6 }).map((_, i) => <li key={i}><Skeleton className="h-16 w-full" /></li>)}
            </ul>
        );
    }

    if (isError) {
        return <p className="p-4 text-sm text-destructive">The queue could not be read.</p>;
    }

    if (data.length === 0) {
        return <p className="p-4 text-sm text-muted-foreground">Nothing here.</p>;
    }

    return (
        <ul className="divide-y">
            {data.map((row) => (
                <li key={row.id}>
                    <button
                        type="button"
                        onClick={() => onOpen(row.id)}
                        aria-current={selectedId === row.id ? 'true' : undefined}
                        className={cn(
                            'block w-full px-4 py-3 text-left hover:bg-accent focus-visible:outline-none focus-visible:bg-accent',
                            selectedId === row.id && 'bg-accent',
                        )}
                    >
                        <Row row={row} />
                    </button>
                </li>
            ))}
        </ul>
    );
}

function Row({ row }: { row: InboxRow }) {
    return (
        <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-medium">
                    {row.customerEmail ?? 'Signed-out visitor'}
                </span>
                <UrgencyMark urgency={row.urgency} />
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                {/* The Chat Reference, which is what a customer quotes when they write in. */}
                <code className="rounded bg-muted px-1 py-0.5">{row.reference}</code>
                <span>{row.messageCount} message{row.messageCount === 1 ? '' : 's'}</span>
                {row.locale !== 'en' && <Badge variant="outline">{row.locale}</Badge>}
            </div>
            <p className="truncate text-xs text-muted-foreground"><Holder conversation={row} /></p>
        </div>
    );
}

/**
 * The server sends `urgency` as a string it owns. Rendered by lookup with a fallback rather
 * than a switch, so a value this console has never heard of is shown plainly instead of
 * vanishing.
 */
const URGENCY_CLASS: Record<string, string> = {
    now:   'text-urgency-now',
    soon:  'text-urgency-soon',
    later: 'text-urgency-later',
};

function UrgencyMark({ urgency }: { urgency: string }) {
    return (
        <span className={cn('shrink-0 text-xs font-medium', URGENCY_CLASS[urgency] ?? 'text-muted-foreground')}>
            {urgency}
        </span>
    );
}
