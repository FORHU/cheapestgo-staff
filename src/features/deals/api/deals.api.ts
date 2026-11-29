import { http } from '@/shared/lib/http';
import type { DealsPage, DealsTab, FlightDeal, HotelDeal, Voucher } from '@/features/deals/types';

/**
 * One page of one tab.
 *
 * Search and pagination are the server's: `q` is a case-insensitive match (code or description
 * for vouchers, origin or destination for flights, name or destination for hotels), `total` is a
 * real `COUNT(*)` over the same predicate, and the page size is fixed at 25 server-side with no
 * parameter to change it.
 *
 * `q` is omitted when empty rather than sent blank — the route trims and ignores it either way,
 * but an empty `q=` in the URL reads as a search for nothing having been made.
 *
 * Returned bare as `{ items, total, page }`. An unrecognised `tab` is a 400, which is why the
 * tab is a union type rather than a string.
 */
export function fetchDeals<T = Voucher | FlightDeal | HotelDeal>(
    tab: DealsTab,
    page: number,
    q: string,
): Promise<DealsPage<T>> {
    const params = new URLSearchParams({ tab, page: String(page) });
    if (q) params.set('q', q);
    return http.get<DealsPage<T>>(`/admin/deals?${params.toString()}`);
}
