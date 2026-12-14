/**
 * What `GET /admin/stats` answers with.
 *
 * These five names are a contract on api-v2's side, and its handler says so in as many words:
 * it once returned `bookingCount`/`revenue`/`userCount`, which left every field on the reading
 * screen `undefined` and killed it on `.toLocaleString()` with a 200 in the network tab.
 * Renaming either side breaks this screen silently, so they are spelled exactly as sent.
 */
export interface DashboardStats {
    totalBookings: number;
    salesByCurrency?: { currency: string; amount: string }[];
    totalRevenue:  number;
    activeUsers:   number;
    hotelDeals:    number;
    currency:      string;
}
