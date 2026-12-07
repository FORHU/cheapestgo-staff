import { http } from '@/shared/lib/http';
import type { RebuildBody, RebuildDraft, ReconciliationReport } from '@/features/reconciliation/types';

/**
 * `/admin/reconciliation` answers `{ success: true, ...report }` — the report's own fields
 * spread onto the envelope, the same shape `/admin/payments` uses and not the `data`-nesting
 * the support desk uses. Read bare, as sent.
 */
export function fetchReport(windowDays: number): Promise<ReconciliationReport> {
    return http.get<ReconciliationReport>(`/admin/reconciliation?windowDays=${windowDays}`);
}

/** The pre-filled rebuild for one payment. Nested under `draft`, unlike the report above. */
export function fetchRebuildDraft(paymentIntentId: string): Promise<{ draft: RebuildDraft }> {
    return http.get<{ draft: RebuildDraft }>(
        `/admin/reconciliation/${encodeURIComponent(paymentIntentId)}/rebuild`,
    );
}

/**
 * The one write on this screen: record the booking a person has checked against the supplier.
 *
 * Nothing here is repaired automatically, by design — this writes the stay a guest paid for,
 * so it is submitted by someone who has just looked at the supplier's own dashboard.
 */
export function rebuildBooking(paymentIntentId: string, body: RebuildBody): Promise<{ bookingId: string; id: string }> {
    return http.post<{ bookingId: string; id: string }>(
        `/admin/reconciliation/${encodeURIComponent(paymentIntentId)}/rebuild`, body,
    );
}
