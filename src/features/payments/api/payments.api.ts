import { http } from '@/shared/lib/http';
import type {
    EvidencePack, PaymentFilters, PaymentSources, PaymentsPage,
} from '@/features/payments/types';

/**
 * A third response shape, and the reason nothing here is unwrapped.
 *
 * These routes answer `{ success: true, ...payload }` — the payload's own fields spread onto the
 * envelope, not nested under `data`. The support desk nests under `data`; `/admin/stats` and
 * `/admin/bookings` return the object bare. Three conventions in one API, so each api module
 * says which one it reads.
 */
export function fetchPayments(f: PaymentFilters): Promise<PaymentsPage> {
    const params = new URLSearchParams({ page: String(f.page) });
    if (f.search) params.set('search', f.search);
    if (f.product) params.set('product', f.product);
    // Exactly three characters or not at all: the API validates the length, so sending a
    // half-typed `U` would be a 400 on a keystroke.
    if (f.currency.length === 3) params.set('currency', f.currency.toUpperCase());
    // `from`/`to` are validated as full ISO datetimes while a date input gives a plain day. The
    // upper bound is widened to cover its own day, so "to: today" includes today rather than
    // ending at midnight before it started.
    if (f.from) params.set('from', new Date(`${f.from}T00:00:00.000Z`).toISOString());
    if (f.to) params.set('to', new Date(`${f.to}T23:59:59.999Z`).toISOString());

    return http.get<PaymentsPage>(`/admin/payments?${params.toString()}`);
}

/**
 * Every internal record of one payment.
 *
 * A 404 carrying `NOT_RECORDED` is an answer, not a failure: a PaymentIntent that exists at
 * Stripe and nowhere here is ADR-0026's Unrecorded Reservation, and the most important thing
 * this screen can say. The caller reads `ApiError.code` for it rather than treating it as down.
 */
export function fetchPaymentSources(id: string): Promise<PaymentSources> {
    return http.get<PaymentSources>(`/admin/payments/${encodeURIComponent(id)}`);
}

/** Everything knowable about one payment, each item carrying how it is known. */
export function fetchEvidence(id: string): Promise<EvidencePack> {
    return http.get<EvidencePack>(`/admin/payments/${encodeURIComponent(id)}/evidence`);
}
