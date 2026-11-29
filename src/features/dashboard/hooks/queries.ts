'use client';

import { useQuery } from '@tanstack/react-query';

import { fetchStats } from '@/features/dashboard/api/stats.api';

/**
 * The key sits here rather than in a `keys.ts` of its own: the desk needs that file because its
 * stream invalidates keys it never created, and nothing pushes invalidations at this screen.
 */
export const dashboardKeys = { stats: () => ['dashboard', 'stats'] as const };

/**
 * A minute of staleness rather than the desk's five.
 *
 * These are counts somebody glances at on arrival, so coming back to the tab should show
 * today's figures — but they are not money in flight, and nothing here is worth a round trip
 * in front of every navigation.
 */
export function useStats() {
    return useQuery({
        queryKey:  dashboardKeys.stats(),
        queryFn:   fetchStats,
        staleTime: 60_000,
    });
}
