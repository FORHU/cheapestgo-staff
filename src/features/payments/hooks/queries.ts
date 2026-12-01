'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';

import * as api from '@/features/payments/api/payments.api';
import type { PaymentFilters } from '@/features/payments/types';

export const paymentKeys = {
    all: ['payments'] as const,
    list: (f: PaymentFilters) => [...paymentKeys.all, 'list', f] as const,
    sources: (id: string) => [...paymentKeys.all, 'sources', id] as const,
    evidence: (id: string) => [...paymentKeys.all, 'evidence', id] as const,
};

/** `keepPreviousData` so changing a filter or a page does not blank the table underneath. */
export function usePayments(filters: PaymentFilters, enabled: boolean) {
    return useQuery({
        queryKey: paymentKeys.list(filters),
        queryFn: () => api.fetchPayments(filters),
        staleTime: 60_000,
        placeholderData: keepPreviousData,
        enabled,
    });
}

/** `retry: false`: a 404 here means NOT_RECORDED, which is a finding to show, not to retry. */
export function usePaymentSources(id: string | null) {
    return useQuery({
        queryKey: paymentKeys.sources(id ?? ''),
        queryFn: () => api.fetchPaymentSources(id!),
        enabled: id !== null,
        staleTime: 60_000,
        retry: false,
    });
}

/**
 * Evidence is fetched only when it is asked for, never as a side effect of opening a row.
 *
 * Gathering it reads Stripe live, and api-v2 writes an audit line naming whoever looked at a
 * customer's payment evidence. Opening a row to check a reference must not put somebody's name
 * against that record.
 */
export function useEvidence(id: string | null, asked: boolean) {
    return useQuery({
        queryKey: paymentKeys.evidence(id ?? ''),
        queryFn: () => api.fetchEvidence(id!),
        enabled: id !== null && asked,
        staleTime: 60_000,
        retry: false,
    });
}
