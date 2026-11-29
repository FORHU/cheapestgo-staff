import { http } from '@/shared/lib/http';
import type { BookingsPage } from '@/features/bookings/types';

/**
 * One page of both kinds of booking, newest first.
 *
 * `page` is 1-based and the size is the server's (20); there is no parameter for it. `q` is the
 * only filter the endpoint accepts — it matches a hotel on id, user id, reference, property
 * name or holder email, and a flight on id, user id or PNR. Sent only when non-empty, because
 * `q=` would otherwise be a search for the empty string.
 *
 * Not unwrapped: this route returns the page object directly, unlike the support desk's routes.
 */
export function fetchBookings(page: number, q: string): Promise<BookingsPage> {
    const params = new URLSearchParams({ page: String(page) });
    if (q) params.set('q', q);
    return http.get<BookingsPage>(`/admin/bookings?${params.toString()}`);
}
