import { http } from '@/shared/lib/http';
import type { BookingsPage } from '@/features/bookings/types';

/** A server-paginated search across all booking products and their references. */
export function fetchBookings(page: number, q: string): Promise<BookingsPage> {
    const params = new URLSearchParams({ page: String(page) });
    if (q) params.set('q', q);
    return http.get<BookingsPage>(`/admin/bookings?${params.toString()}`);
}
