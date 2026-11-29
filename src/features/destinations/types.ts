/**
 * A row of `popular_destinations`, as `GET /admin/destinations` returns it.
 *
 * Only six columns exist, which is why this is the one content screen with a complete and
 * simple write path. There is no `published` or `active` column: every row is live on the
 * landing pages the moment it exists.
 */
export interface Destination {
    id: string;
    city: string;
    country: string;
    image_url: string | null;
    /**
     * `Decimal(10,2)` in Postgres.
     *
     * Typed as both because the two sides disagree and only one can be right at runtime:
     * Prisma's `Decimal` serialises to a JSON **string**, while app-v2's existing consumer of
     * this same endpoint declares `number | null`. Rather than trust either, the table coerces
     * with `Number()` and checks the result — a string arrives correctly, a number passes
     * through, and neither renders as `[object Object]`.
     */
    average_price: number | string | null;
    created_at: string | null;
}

/** The `paged()` envelope from `adminContent.repository`, under `{ success: true, ... }`. */
export interface DestinationsPage {
    success?: boolean;
    data: Destination[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
}

/** Exactly what `createDestination` reads off the body — nothing else is looked at. */
export interface NewDestination {
    city: string;
    country: string;
    image_url: string | null;
    /** A number or null. The service tests `typeof === 'number'`, so a numeric string is dropped. */
    average_price: number | null;
}
