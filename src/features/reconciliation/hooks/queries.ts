'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import * as api from '@/features/reconciliation/api/reconciliation.api';
import type { RebuildBody } from '@/features/reconciliation/types';

export const reconciliationKeys = {
    all: ['reconciliation'] as const,
    report: (windowDays: number) => [...reconciliationKeys.all, 'report', windowDays] as const,
    draft: (id: string) => [...reconciliationKeys.all, 'draft', id] as const,
};

/**
 * No `staleTime`: the report reads Stripe and the booking tables live, and its entire value is
 * being current. A cached answer here says a charge is still unrecorded after somebody has
 * already repaired it.
 */
export function useReconciliationReport(windowDays: number, enabled: boolean) {
    return useQuery({
        queryKey: reconciliationKeys.report(windowDays),
        queryFn: () => api.fetchReport(windowDays),
        enabled,
    });
}

/** `retry: false`: a payment with no draft to build is an answer to show, not a call to repeat. */
export function useRebuildDraft(paymentIntentId: string | null) {
    return useQuery({
        queryKey: reconciliationKeys.draft(paymentIntentId ?? ''),
        queryFn: () => api.fetchRebuildDraft(paymentIntentId!),
        enabled: paymentIntentId !== null,
        retry: false,
    });
}

/**
 * On success the whole report is invalidated rather than the row removed locally.
 *
 * The list is derived server-side on every read, so re-running it is the only thing that
 * actually proves the item is gone. Splicing it out of the cache would show a repaired booking
 * whether or not the write landed.
 */
export function useRebuildBooking() {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (v: { paymentIntentId: string; body: RebuildBody }) =>
            api.rebuildBooking(v.paymentIntentId, v.body),
        onSuccess: () => client.invalidateQueries({ queryKey: reconciliationKeys.all }),
    });
}
