'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { fetchAuditLog } from '@/features/audit/api/audit.api';
import type { AuditFilters } from '@/features/audit/types';

export const auditKeys = {
    all: ['audit'] as const,
    list: (f: AuditFilters) => [...auditKeys.all, 'list', f] as const,
};

/**
 * `keepPreviousData` so changing a filter or a page does not blank the table underneath.
 *
 * A shorter `staleTime` than the other lists: the audit trail is what somebody reads *while*
 * an incident is unfolding, and a five-minute-old page of it is misleading in a way a
 * five-minute-old customer list is not.
 */
export function useAuditLog(filters: AuditFilters) {
    return useQuery({
        queryKey: auditKeys.list(filters),
        queryFn: () => fetchAuditLog(filters),
        staleTime: 15_000,
        placeholderData: keepPreviousData,
    });
}
