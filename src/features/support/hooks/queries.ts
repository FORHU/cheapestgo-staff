'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import * as api from '@/features/support/api/desk.api';
import { deskKeys } from '@/features/support/hooks/keys';
import type { InboxFilter } from '@/features/support/types';

/**
 * Reads.
 *
 * No `refetchInterval` anywhere: the stream is what makes these current, and a poll beside it
 * would hide a dead stream rather than surface it. If the desk stops updating, that is a
 * stream problem and it should look like one.
 */
export function useInbox(filter: InboxFilter, enabled: boolean) {
    return useQuery({
        queryKey: deskKeys.inboxFilter(filter),
        queryFn:  ({ signal }) => api.fetchInbox(filter, signal),
        // Long, because invalidation is pushed rather than guessed at.
        staleTime: 5 * 60_000,
        enabled,
    });
}

export function useConversation(id: string | null) {
    return useQuery({
        queryKey: deskKeys.conversation(id ?? ''),
        queryFn:  ({ signal }) => api.fetchConversation(id!, signal),
        enabled:  id !== null,
        staleTime: 5 * 60_000,
    });
}

/**
 * Writes.
 *
 * None of these touch the cache themselves. Every one of them causes the server to publish,
 * which comes back down the stream as an invalidation — so a mutation that also wrote to the
 * cache would be racing its own echo. The screen updates a round trip later than an optimistic
 * write would, and is never wrong.
 */
export function useReply(conversationId: string) {
    return useMutation({
        mutationFn: (vars: { body: string; attachmentIds?: string[] }) =>
            api.reply(conversationId, vars.body, vars.attachmentIds ?? []),
    });
}

export function useResolve() {
    return useMutation({ mutationFn: (id: string) => api.resolve(id) });
}

export function useReturnToQueue() {
    return useMutation({ mutationFn: (id: string) => api.returnToQueue(id) });
}

export function useAssign() {
    return useMutation({ mutationFn: (v: { id: string; toAdminId: string }) => api.assign(v.id, v.toAdminId) });
}

export function useDeskStaff() {
    return useQuery({ queryKey: deskKeys.staff, queryFn: ({ signal }) => api.fetchDeskStaff(signal) });
}

/**
 * The one case the stream cannot cover: a request that fails before the server publishes
 * anything. Nothing changed, so nothing arrives, and a screen left mid-action would stay there.
 */
export function useDeskRefresh() {
    const queryClient = useQueryClient();
    return () => queryClient.invalidateQueries({ queryKey: deskKeys.all });
}
