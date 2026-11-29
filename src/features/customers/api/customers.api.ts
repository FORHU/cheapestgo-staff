import { http } from '@/shared/lib/http';
import type { CustomersResponse } from '@/features/customers/types';

/**
 * Every customer the endpoint will return, in one read.
 *
 * `GET /admin/customers` takes no parameters whatsoever — its handler's request argument is
 * literally named `_req`. No page, no search, no filter, no sort: it answers with up to 500
 * rows and that is the entire contract. So this fetches once and the screen narrows the result
 * itself, which is honest here in a way it would not be for `/admin/bookings`: there, a filter
 * would hide rows the server never sent, while here the client already holds everything the
 * API is ever going to give for this view.
 *
 * Returned bare, like `/admin/stats` and `/admin/bookings` — no `{ success, data }` envelope.
 *
 * **`totalSpend` is not displayed.** api-v2 computes it as `SUM(bookings.total_price)` with no
 * currency beside it, so a customer who paid once in PHP and once in USD has those two figures
 * added together. That is the same fault api-v2's own `/admin/stats` comment describes as
 * "adding PHP to USD and calling the result money". A number whose unit cannot be stated is not
 * shown as money, even though it is what the endpoint sorts by.
 */
export function fetchCustomers(): Promise<CustomersResponse> {
    return http.get<CustomersResponse>('/admin/customers');
}
