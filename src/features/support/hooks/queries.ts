'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import * as api from '@/features/support/api/desk.api';
import { deskKeys } from '@/features/support/hooks/keys';
import { useSession } from '@/shared/auth/useSession';
import type { InboxFilter } from '@/features/support/types';

/**
 * Reads.
 *
 * The stream keeps the inbox and customer transcript current.
 */
export function useInbox(filter: InboxFilter, enabled: boolean, refetchInterval: number | false = false) {
    const { user } = useSession();
    return useQuery({
        queryKey: [...deskKeys.inboxFilter(filter), user?.id],
        queryFn:  ({ signal }) => api.fetchInbox(filter, signal),
        // Long, because invalidation is pushed rather than guessed at.
        staleTime: 5 * 60_000,
        refetchInterval,
        enabled: enabled && !!user,
    });
}

export function useConversation(id: string | null) {
    return useQuery({
        queryKey: deskKeys.conversation(id ?? ''),
        queryFn:  ({ signal }) => api.fetchConversation(id!, signal),
        enabled:  id !== null,
        staleTime: 5 * 60_000,
        refetchOnWindowFocus: 'always',
        refetchInterval: query => query.state.data?.messages.some(m =>
            m.translationStatus === 'pending' ||
            (m.needsEnglishTranslation && !m.translationStatus && Date.now() - Date.parse(m.createdAt) < 60_000)
        ) ? 4_000 : false,
    });
}

export function useRetryTranslation(conversationId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (messageId: string) => api.retryCustomerTranslation(conversationId, messageId),
        onSettled: () => client.invalidateQueries({ queryKey: deskKeys.conversation(conversationId) }),
    });
}

// The API deliberately emits no event for a note. Keep the selected thread's count and
// notes current while the desk is visible, and catch up when the reader returns.
export function useInternalNotes(id: string, enabled: boolean) {
    return useQuery({
        queryKey: deskKeys.notes(id),
        queryFn: ({ signal }) => api.fetchInternalNotes(id, signal),
        enabled,
        staleTime: 0,
        refetchOnWindowFocus: true,
        refetchInterval: 10_000,
    });
}

export function useAddInternalNote(id: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (body: string) => api.addInternalNote(id, body),
        onSuccess: async () => {
            const queryKey = deskKeys.notes(id);
            // A first read can still be in flight when the write succeeds.
            await client.cancelQueries({ queryKey });
            await client.invalidateQueries({ queryKey });
        },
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
