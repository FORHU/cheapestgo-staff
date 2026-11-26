'use client';

import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { openDeskStream } from '@/features/support/api/desk.api';
import { deskKeys } from '@/features/support/hooks/keys';
import type { SupportEvent } from '@/features/support/types';

export type StreamState = 'connecting' | 'live' | 'reconnecting';

/**
 * The one live connection this console holds, and the only thing that invalidates on its own.
 *
 * ## Why this is an invalidation and not a cache write
 *
 * api-v2's stream carries ids, never content: `{ conversationId, messageId }` and nothing
 * else. That is deliberate on its side — a late reader sees current rows instead of replaying
 * a buffer, and a long message never crosses the wire twice. So there is no message here to
 * put into the cache. An event says *something about this conversation changed*; TanStack
 * decides what that costs by refetching only what is currently mounted.
 *
 * In practice that is the open thread and the visible inbox filter. The other three filters
 * are inactive queries: marked stale, refetched when an Agent next looks at them, not now.
 *
 * ## Why a reconnect invalidates everything
 *
 * An `EventSource` reconnects by itself, and says nothing about what happened while it was
 * away. Every event in that gap is lost — there is no replay and no cursor. A desk that
 * resumed and carried on would sit on a queue that had moved underneath it and look perfectly
 * healthy doing it. So a fresh `open` throws the whole desk cache away rather than trusting
 * anything that predates the gap.
 *
 * Mount this once, in the desk layout. Two of these means two connections and two refetches
 * per event.
 */
export function useDeskStream(): StreamState {
    const queryClient = useQueryClient();
    const [state, setState] = useState<StreamState>('connecting');
    // The first `open` is the connection; every later one followed a drop we were not told about.
    const opened = useRef(false);

    useEffect(() => {
        const source = openDeskStream();

        const onOpen = () => {
            if (opened.current) {
                // Reconnected after a gap of unknown length. Nothing cached is trustworthy.
                queryClient.invalidateQueries({ queryKey: deskKeys.all });
            }
            opened.current = true;
            setState('live');
        };

        const onSupport = (e: MessageEvent<string>) => {
            let event: SupportEvent;
            try {
                event = JSON.parse(e.data) as SupportEvent;
            } catch {
                // Malformed frame. Refetching is always safe; guessing is not.
                queryClient.invalidateQueries({ queryKey: deskKeys.all });
                return;
            }

            // The thread, if this Agent happens to be reading it.
            if (event.conversationId) {
                queryClient.invalidateQueries({ queryKey: deskKeys.conversation(event.conversationId) });
            }
            // And the queue, because what changed may be which list the row belongs in —
            // a resolve and an assignment both arrive with `messageId: null`.
            queryClient.invalidateQueries({ queryKey: deskKeys.inbox() });
        };

        // The browser fires this for a dropped connection *and* while it retries. It is not a
        // failure to report; it is a reason to stop claiming the queue is current.
        const onError = () => setState('reconnecting');

        source.addEventListener('open', onOpen);
        source.addEventListener('support', onSupport as EventListener);
        source.addEventListener('error', onError);

        return () => {
            source.removeEventListener('open', onOpen);
            source.removeEventListener('support', onSupport as EventListener);
            source.removeEventListener('error', onError);
            source.close();
        };
    }, [queryClient]);

    return state;
}
