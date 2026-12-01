'use client';

import { useQuery } from '@tanstack/react-query';

import { fetchStaff } from '@/features/staff/api/staff.api';

export const staffKeys = {
    all: ['staff'] as const,
    list: () => [...staffKeys.all, 'list'] as const,
};

/**
 * One query with no arguments, because the endpoint takes none.
 *
 * Its own key rather than sharing Customers': both read from `users`, but they read different
 * endpoints with different shapes, and a shared cache entry would hand one screen the other's
 * fields.
 */
export function useStaff(enabled: boolean) {
    return useQuery({
        queryKey: staffKeys.list(),
        queryFn: fetchStaff,
        staleTime: 60_000,
        enabled,
    });
}
