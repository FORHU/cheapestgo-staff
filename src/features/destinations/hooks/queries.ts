'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import * as api from '@/features/destinations/api/destinations.api';
import type { NewDestination } from '@/features/destinations/types';

export const destinationKeys = {
    all: ['destinations'] as const,
    list: (page: number, pageSize: number, q: string) =>
        [...destinationKeys.all, 'list', { page, pageSize, q }] as const,
};

/** `keepPreviousData` so paging or searching does not blank the table underneath. */
export function useDestinations(page: number, pageSize: number, q: string, enabled: boolean) {
    return useQuery({
        queryKey: destinationKeys.list(page, pageSize, q),
        queryFn: () => api.fetchDestinations(page, pageSize, q),
        staleTime: 60_000,
        placeholderData: keepPreviousData,
        enabled,
    });
}

/**
 * Create a destination, then let the list refetch itself.
 *
 * `invalidateQueries` on the whole `destinations` key rather than writing the new row into the
 * cache by hand: the server decides the id, the created timestamp and the ordering, and a page
 * sorted `created_at DESC` with a hand-inserted row would be the client's guess at the order
 * rather than the server's answer. One refetch is cheaper than being subtly wrong.
 *
 * Nothing is reset or closed here — the caller does that on success only, so a failed submit
 * keeps what was typed.
 */
export function useCreateDestination() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (input: NewDestination) => api.createDestination(input),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: destinationKeys.all }),
    });
}
