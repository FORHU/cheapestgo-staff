'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { fetchBookings } from '@/features/bookings/api/bookings.api';
import type { BookingProduct } from '@/features/bookings/types';

export const bookingKeys = {
    all:  ['bookings'] as const,
    page: (page: number, q: string, product: BookingProduct) =>
        [...bookingKeys.all, { page, q, product }] as const,
};

/**
 * `keepPreviousData` so paging does not blank the table.
 *
 * Without it every page change returns to `isPending`, the rows are replaced by skeletons and
 * the whole screen jumps — for data that is almost always already a page the reader just came
 * from. The old rows stay put and `isFetching` is what says a newer page is on its way.
 */
export function useBookings(page: number, q: string, product: BookingProduct, enabled: boolean) {
    return useQuery({
        queryKey:        bookingKeys.page(page, q, product),
        queryFn:         () => fetchBookings(page, q, product),
        staleTime:       60_000,
        placeholderData: keepPreviousData,
        enabled,
    });
}
