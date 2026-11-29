import { http } from '@/shared/lib/http';
import type { AuditFilters, AuditPage } from '@/features/audit/types';

/**
 * One page of the audit trail. The only call this feature makes, and it is a read.
 *
 * Every filter is the server's: `action` and `targetId` are exact, `adminId` is a uuid, and `q`
 * is a case-insensitive match across action and admin email. `total` is a real `COUNT(*)` over
 * the same predicate, so nothing is narrowed on the client and the counts are exact.
 *
 * Blank values are omitted rather than sent empty. The endpoint ignores a blank either way, but
 * `action=` in the URL reads as a filter having been applied.
 *
 * `details` is never requested: the endpoint does not select that column, and there is no
 * parameter that would make it.
 */
export function fetchAuditLog(f: AuditFilters): Promise<AuditPage> {
    const params = new URLSearchParams({
        page: String(f.page),
        pageSize: String(f.pageSize),
    });
    if (f.q) params.set('q', f.q);
    if (f.action) params.set('action', f.action);
    if (f.adminId) params.set('adminId', f.adminId);
    if (f.targetId) params.set('targetId', f.targetId);

    return http.get<AuditPage>(`/admin/audit?${params.toString()}`);
}
