/**
 * The back office's view of money.
 *
 * There is no `payments` table: api-v2 derives these by reading across the tables that each own
 * a product (ADR-0003), and the grain of a row is the **Stripe PaymentIntent**, not the booking.
 * One payment legitimately has one or two internal records behind it — for a hotel, the attempt
 * and the sale it became — so `records` is a list, and two entries is normal rather than a fault.
 */
export type PaymentProduct = 'hotel' | 'flight' | 'golf' | 'unknown';

/** Which table a record came from, so the detail view knows where it was read. */
export type PaymentSourceTable = 'bookings' | 'hotel_bookings' | 'flight_bookings' | 'golf_bookings' | 'booking_sessions';

export interface PaymentRecordItem {
    source: PaymentSourceTable;
    internalId: string;
    bookingReference: string | null;
    bookingStatus: string | null;
}

export interface PaymentListItem {
    paymentIntentId: string;
    product: PaymentProduct;
    bookingReference: string | null;
    supplierReference: string | null;
    provider: string | null;
    customerEmail: string | null;
    customerName: string | null;
    /** A decimal **string**, deliberately — see the note in the table component. */
    amount: string | null;
    currency: string | null;
    createdAt: string;
    /** Every record behind this payment, oldest first. Normally one or two. */
    records: PaymentRecordItem[];
    /**
     * A disagreement the normal lifecycle-plus-sale pair cannot produce — two different booking
     * references on one payment, or two records from the same table. Absent on a healthy row.
     */
    anomaly?: 'multiple_references' | 'repeated_source';
}

export interface PaymentsPage {
    items: PaymentListItem[];
    total: number;
    page: number;
    limit: number;
}

/** Only what api-v2's `paymentListQuery` actually accepts. */
export interface PaymentFilters {
    search: string;
    product: PaymentProduct | '';
    currency: string;
    from: string;
    to: string;
    page: number;
}

export interface PaymentSources {
    paymentIntentId: string;
    sources: PaymentRecordItem[];
}

/**
 * How a fact is known, which is the whole point of the evidence pack.
 *
 * `verified` was asked of the provider during this request and it answered. `provider_recorded`
 * is what the provider said at the time. `internal` is only our own row — true that we recorded
 * it, not evidence of the world. `unavailable` was looked for and not found, said out loud
 * rather than omitted.
 */
export type Provenance = 'verified' | 'provider_recorded' | 'internal' | 'unavailable';

export interface EvidenceItem {
    key: string;
    label: string;
    provenance: Provenance;
    value: string | null;
    /** When the fact was learned — not when the pack was made. */
    observedAt: string | null;
    note?: string;
}

export interface TimelineEvent {
    at: string;
    source: string;
    kind: string;
    label: string;
    reference: string | null;
    detail: Record<string, unknown> | null;
}

export interface EvidencePack {
    paymentIntentId: string;
    generatedAt: string;
    sources: PaymentRecordItem[];
    items: EvidenceItem[];
    timeline: TimelineEvent[];
    /** Capabilities api-v2 does not have, stated so their absence is not read as a finding. */
    limitations: string[];
}
