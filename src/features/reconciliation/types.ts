/**
 * ADR-0026's Unrecorded Reservations: money Stripe captured with no booking behind it.
 *
 * Derived on every read and never stored, which is the whole design — an item leaves the list
 * the moment its booking exists, so there is no "resolved" flag to disagree with the two records
 * it summarises, and nothing to dismiss.
 */

export type UnrecordedProduct = 'hotel' | 'flight' | 'golf';

export interface UnrecordedReservation {
    product:          UnrecordedProduct;
    bookingReference: string;
    hasReference:     boolean;
    paymentIntentId:  string;
    /** Minor units, as Stripe reports them; zero-decimal currencies have none. */
    amount:           number;
    currency:         string;
    created:          string;
    holderEmail:      string | null;
    brand:            string | null;
    description:      string | null;
    refunded:         boolean;
    lookup:           { bookingSessionId?: string; golfBookingId?: string };
    attempt: {
        status:            string;
        supplierReference: string | null;
        checkIn:           string | null;
        checkOut:          string | null;
        propertyName:      string | null;
    } | null;
}

export interface MissingBrandRow {
    bookingReference: string;
    paymentIntentId:  string | null;
    status:           string | null;
    createdAt:        string | null;
}

/**
 * `ok: false` with a `refusedReason` is a real answer and not an error: the scan could not be
 * run, which is different from having run and found nothing. The page must never render it as
 * an empty list.
 */
export interface ReconciliationReport {
    ok:             boolean;
    refusedReason?: string;
    scanned:        number;
    windowDays:     number;
    unrecorded:     UnrecordedReservation[];
    warnings:       string[];
    missingBrand:   { total: number; items: MissingBrandRow[] };
}

export type RebuildProvenance = 'stripe' | 'attempt' | 'missing';
export type RebuildStatus = 'confirmed' | 'refunded' | 'cancelled';

export interface RebuildFields {
    propertyName:      string;
    roomName:          string;
    checkIn:           string;
    checkOut:          string;
    adults:            number;
    children:          number;
    holderFirstName:   string;
    holderLastName:    string;
    holderEmail:       string;
    supplierReference: string;
}

/**
 * The pre-filled rebuild. `provenance` says where each value came from, per field, so a person
 * can see what the API inferred versus what nobody ever recorded — the fields marked `missing`
 * are the ones that need a human and the supplier's dashboard.
 */
export interface RebuildDraft {
    paymentIntentId:      string;
    bookingReference:     string;
    userId:               string;
    /** Decimal strings, printed as sent. Parsing them to format them would undo the precision. */
    amount:               string;
    currency:             string;
    paidAt:               string;
    amountRefunded:       string;
    suggestedStatus:      RebuildStatus;
    brand:                string | null;
    provider:             string;
    fields:               RebuildFields;
    provenance:           Record<keyof RebuildFields, RebuildProvenance>;
    attempt:              { status: string; reference: string } | null;
    hasCancellationTerms: boolean;
}

export interface RebuildBody extends RebuildFields {
    status: RebuildStatus;
    reason: string;
}
