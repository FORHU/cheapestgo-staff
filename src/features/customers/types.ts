/**
 * A customer as `GET /admin/customers` reports them.
 *
 * Derived per request from `users LEFT JOIN bookings`, grouped by user — so the booking counts
 * are live rather than stored, and a customer with no bookings still appears.
 */
export type CustomerStatus = 'active' | 'banned';

export interface Customer {
    id: string;
    /** First and last name joined, or the local part of the email when no name is stored. */
    name: string;
    email: string;
    /** Derived by api-v2 from `banned_at`, not a column. */
    status: CustomerStatus;
    totalBookings: number;
    /**
     * Deliberately not displayed — see the note in `customers.api.ts`. Kept on the type because
     * the API sends it and a reader of this file should know it exists and why it is ignored.
     */
    totalSpend: number;
    /** Null for a customer who has never booked. */
    lastBooking: string | null;
    joined: string;
}

export interface CustomersResponse {
    customers: Customer[];
    total: number;
}

/** Narrowing done on the client, because the endpoint accepts no parameters at all. */
export interface CustomerView {
    search: string;
    status: CustomerStatus | '';
    sort: 'joined' | 'bookings' | 'name';
}
