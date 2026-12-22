import { http } from '@/shared/lib/http';
import type { BookingsPage, BookingProduct, BookingView } from '@/features/bookings/types';

/**
 * A server-paginated search across booking products and their references.
 *
 * Brand is not a parameter here. `http.get` puts the console's own brand on every `/admin/`
 * read through `scopedRead`, so a second brand sent from this call would be overwritten by it
 * and the two would disagree about which brand the reader is looking at.
 */
export function fetchBookings(page: number, q: string, product: BookingProduct, view: BookingView = 'all'): Promise<BookingsPage> {
    const params = new URLSearchParams({ page: String(page) });
    if (q) params.set('q', q);
    // Omitted rather than sent as 'all', so the request says what was asked for.
    if (product !== 'all') params.set('product', product);
    if (view !== 'all') params.set('view', view);
    return http.get<BookingsPage>(`/admin/bookings?${params.toString()}`);
}
