'use client';

import { useQuery } from '@tanstack/react-query';

import { fetchCustomers } from '@/features/customers/api/customers.api';

export const customerKeys = {
    all: ['customers'] as const,
    list: () => [...customerKeys.all, 'list'] as const,
};

/**
 * One query with no arguments, because the endpoint has no parameters.
 *
 * No `keepPreviousData` either: searching and paging happen on the client over data already in
 * the cache, so nothing refetches when the reader narrows the list and there is no previous
 * page to hold on to.
 */
export function useCustomers(enabled: boolean) {
    return useQuery({
        queryKey: customerKeys.list(),
        queryFn: fetchCustomers,
        staleTime: 60_000,
        enabled,
    });
}
