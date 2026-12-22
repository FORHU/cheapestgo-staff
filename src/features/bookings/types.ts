/**
 * One row of `GET /admin/bookings`.
 *
 * A hotel and a flight live in separate tables with different column names — a hotel is
 * identified by `booking_id` and a flight by `pnr`, and a flight's real charge is
 * `charged_price` where a hotel's is `total_price`. api-v2 flattens both into this one shape
 * in `lib/admin/normaliseBooking.ts`, which is tested there precisely so the contract a client
 * declares is one the server meets. These names are that contract.
 */
export type BookingType = 'hotel' | 'flight' | 'golf';

/**
 * What the list is narrowed to. 'all' rather than an optional, because the table mixes
 * products by default and that is a choice the controls should show, not an absence.
 *
 * api-v2 takes it as `?product=`, not `type`: `type` is already the row's own field, and a
 * query parameter that shadows a field invites the two to drift apart.
 */
export type BookingProduct = BookingType | 'all';

/** `attention` narrows to bookings a person has to act on; api-v2 says why on each row. */
export type BookingView = 'all' | 'attention';

export interface AdminBooking {
    id:       string;
    /** Empty string when the row has no user, never undefined — the API guarantees that. */
    userId:   string;
    type:     BookingType;
    brand?: 'CheapestGo' | 'AirangGo' | 'Unattributed';
    /** Free text from the database, `'unknown'` when the column is null. Not an enum. */
    status:   string;
    totalAmount: number;
    amountKnown?: boolean;
    estimatedMarginPhp?: number;
    markupAmount?: number;
    currency: string;
    /** Typed as `string | Date` server-side; it is always a string by the time JSON lands. */
    createdAt: string;
    /** `booking_id` for a hotel, `pnr` for a flight. Absent on a row that has neither. */
    reference?: string;
    source?: 'bookings' | 'hotel_bookings' | 'flight_bookings' | 'booking_sessions' | 'golf_bookings';
    supplierReference?: string | null;
    canCheckDuffelOrder?: boolean;
    ticketingStatus?: string | null;
    /** Names the trip — "Hilton · 9 Sep – 11 Sep", or "PR 101 · MNL→NRT · 9 Sep · ABC123". */
    summary?: string;
    /** The booker's name — the hotel holder, or the flight's first-submitted passenger. Absent when the row has none to give. */
    customerName?: string;
    /** Why this booking needs a person (a stuck ticket, a failed refund), or null when it does not. */
    attention?: string | null;
}

/** The endpoint answers with the page itself, not a `{ success, data }` envelope. */
export interface BookingsPage {
    bookings:   AdminBooking[];
    total:      number;
    page:       number;
    totalPages: number;
}
