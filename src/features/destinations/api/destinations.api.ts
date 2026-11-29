import { http } from '@/shared/lib/http';
import type { Destination, DestinationsPage, NewDestination } from '@/features/destinations/types';

/**
 * One page of destinations, searched and paged by the server.
 *
 * Unlike `/admin/customers` and `/admin/users`, this endpoint does the work: `q` is a
 * case-insensitive `contains` on city or country, `page` and `pageSize` are honoured (the
 * service caps `pageSize`), and `total` counts the whole match rather than a capped window.
 * So nothing here is narrowed on the client.
 *
 * The envelope is `{ success: true, ...paged() }` — the page's own fields spread onto the
 * success flag, the same shape the payments routes use.
 */
export function fetchDestinations(page: number, pageSize: number, q: string): Promise<DestinationsPage> {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (q) params.set('q', q);
    return http.get<DestinationsPage>(`/admin/destinations?${params.toString()}`);
}

/**
 * Create one destination.
 *
 * `action` is what selects the operation — the same route also serves `update` and `delete`,
 * neither of which this console sends. `city` and `country` are required by the service and a
 * missing one is a 400 `VALIDATION_ERROR`; `image_url` and `average_price` are optional.
 *
 * `average_price` must be a **number**: the service tests `typeof body.average_price ===
 * 'number'` and silently substitutes null for anything else, so a numeric string would be
 * accepted by the request and then quietly discarded.
 */
export function createDestination(input: NewDestination): Promise<{ success: boolean; data: Destination }> {
    return http.post<{ success: boolean; data: Destination }>('/admin/destinations', {
        action: 'create',
        ...input,
    });
}
