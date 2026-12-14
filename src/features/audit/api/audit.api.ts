import { scopedRead } from '@/shared/lib/brandScope';
import { http } from '@/shared/lib/http';
import { env } from '@/shared/lib/env';
import type { AuditFilters, AuditPage } from '@/features/audit/types';

export const PAGE_SIZE = 50;

function query(filters: AuditFilters) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
        if (value.trim()) params.set(key, value.trim());
    }
    return params;
}

export function fetchAuditLog(filters: AuditFilters, page: number, signal: AbortSignal) {
    const params = query(filters);
    params.set('page', String(page));
    params.set('limit', String(PAGE_SIZE));
    return http.get<AuditPage>(`/admin/audit-logs?${params}`, signal, 'no-store');
}

export function auditExportUrl(filters: AuditFilters) {
    return env.NEXT_PUBLIC_API_URL + scopedRead('/admin/audit-logs/export?' + query(filters));
}
