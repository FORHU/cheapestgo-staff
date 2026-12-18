'use client';

import { cn } from '@/shared/lib/utils';
import type { StreamState } from '@/features/support/hooks/useDeskStream';

/**
 * Whether the queue in front of you is current.
 *
 * Shown always, not only when broken. An Agent has no other way to tell a quiet queue from a
 * dead connection, and those two states look identical on screen while meaning opposite things.
 */
export function StreamStatus({ state }: { state: StreamState }) {
    const label = state === 'live' ? 'Live' : state === 'connecting' ? 'Connecting' : 'Reconnecting';

    return (
        <div className="flex shrink-0 items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-xs shadow-xs font-medium text-muted-foreground" role="status" aria-live="polite">
            <span
                aria-hidden
                className={cn(
                    'size-2 rounded-full',
                    state === 'live' ? 'bg-emerald-500' : 'bg-urgency-soon animate-pulse',
                )}
            />
            <span><span className="hidden sm:inline">Inbox · </span>{label}</span>
        </div>
    );
}
