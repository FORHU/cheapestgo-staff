'use client';

import { useQuery } from '@tanstack/react-query';

import * as api from '@/features/support/api/oversight.api';
import type { InboxFilter } from '@/features/support/types';

export const supportKeys = {
    all:          ['support'] as const,
    list:         (filter: InboxFilter) => [...supportKeys.all, 'list', filter] as const,
    conversation: (id: string) => [...supportKeys.all, 'conversation', id] as const,
};

/**
 * Short `staleTime`, unlike the support desk.
 *
 * The desk is told what changed by a stream and can hold a long cache safely. Nothing tells
 * this console anything, so the only thing keeping it honest is how old it is willing to be —
 * thirty seconds, refetched when an Admin returns to the tab.
 */
const FRESH_FOR = 30_000;

export function useConversations(filter: InboxFilter) {
    return useQuery({
        queryKey: supportKeys.list(filter),
        queryFn:  () => api.fetchConversations(filter),
        staleTime: FRESH_FOR,
        refetchOnWindowFocus: true,
    });
}

export function useConversation(id: string) {
    return useQuery({
        queryKey: supportKeys.conversation(id),
        queryFn:  () => api.fetchConversation(id),
        staleTime: FRESH_FOR,
        refetchOnWindowFocus: true,
    });
}
