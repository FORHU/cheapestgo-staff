'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { fetchDeals } from '@/features/deals/api/deals.api';
import type { DealsPage, DealsTab, FlightDeal, HotelDeal, Voucher } from '@/features/deals/types';

export const dealKeys = {
    all: ['deals'] as const,
    list: (tab: DealsTab, page: number, q: string) => [...dealKeys.all, tab, { page, q }] as const,
};

/**
 * `keepPreviousData` so paging — or switching tab — does not blank the table underneath, the
 * same as Bookings, Payments and Destinations.
 *
 * The generic is the caller's: each tab knows which of the three row shapes it asked for, and
 * the endpoint returns whichever table the `tab` named.
 */
export function useDeals<T extends Voucher | FlightDeal | HotelDeal>(
    tab: DealsTab,
    page: number,
    q: string,
    enabled: boolean,
) {
    return useQuery<DealsPage<T>>({
        queryKey: dealKeys.list(tab, page, q),
        queryFn: () => fetchDeals<T>(tab, page, q),
        staleTime: 60_000,
        placeholderData: keepPreviousData,
        enabled,
    });
}
