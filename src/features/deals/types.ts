/**
 * Three tables behind one tabbed endpoint, `GET /admin/deals`.
 *
 * Each tab is a `SELECT *`, so the response row *is* the database row. The three are typed
 * separately rather than as one all-optional shape: they share almost nothing but `id`, and a
 * union of optionals lets a flight column be rendered on the voucher tab without complaint.
 */
export const DEALS_PAGE_SIZE = 25;

export type DealsTab = 'vouchers' | 'flight_deals' | 'hotel_deals';

/**
 * A Postgres `Decimal` on the wire.
 *
 * Prisma's `Decimal` serialises to a JSON string, and the existing app-v2 consumer of this very
 * endpoint declares `number | string` for exactly these fields. Neither side can be trusted
 * alone, so every one of them goes through `toNumber`.
 */
export type Decimalish = number | string | null;

/**
 * `hotel_ids` and `location_codes` are returned by `SELECT *` and deliberately absent here:
 * omitted from the type so no table can render a raw Postgres array by accident.
 */
export interface Voucher {
    id: string;
    code: string;
    description: string | null;
    discount_type: 'percent' | 'fixed';
    discount_value: Decimalish;
    min_booking_amount: Decimalish;
    max_discount_amount: Decimalish;
    category: string | null;
    valid_from: string | null;
    valid_until: string | null;
    /** Null means unlimited — not zero. */
    usage_limit: number | null;
    times_used: number | null;
    active: boolean | null;
}

export interface FlightDeal {
    id: string;
    origin: string;
    destination: string;
    price: Decimalish;
    currency: string | null;
    airline: string | null;
    departure_date: string | null;
    return_date: string | null;
    discount_tag: string | null;
    original_price: Decimalish;
    last_refreshed_at: string | null;
    cabin_class: string | null;
}

export interface HotelDeal {
    id: string;
    name: string;
    destination: string;
    /** Distinct from `destination` — the narrower place, where it is filled in. */
    location: string | null;
    /** `Decimal(3,1)` — a guest score. Not the same thing as `stars`. */
    rating: Decimalish;
    /** An integer count of stars, 0 when unset. A property classification, not a score. */
    stars: number | null;
    price: Decimalish;
    original_price: Decimalish;
    currency: string | null;
    discount_tag: string | null;
    discount_pct: number | null;
    check_in: string | null;
    check_out: string | null;
}

/** The endpoint's envelope. No `totalPages` — the client derives it from `DEALS_PAGE_SIZE`. */
export interface DealsPage<T> {
    items: T[];
    total: number;
    page: number;
}
