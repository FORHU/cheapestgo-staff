'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { fetchBookings } from '@/features/bookings/api/bookings.api';

export const bookingKeys = {
    all:  ['bookings'] as const,
    page: (page: number, q: string) => [...bookingKeys.all, { page, q }] as const,
};

/**
 * `keepPreviousData` so paging does not blank the table.
 *
 * Without it every page change returns to `isPending`, the rows are replaced by skeletons and
 * the whole screen jumps — for data that is almost always already a page the reader just came
 * from. The old rows stay put and `isFetching` is what says a newer page is on its way.
 */
export function useBookings(page: number, q: string, enabled: boolean) {
    return useQuery({
        queryKey:        bookingKeys.page(page, q),
        queryFn:         () => fetchBookings(page, q),
        staleTime:       60_000,
        placeholderData: keepPreviousData,
        enabled,
    });
}
