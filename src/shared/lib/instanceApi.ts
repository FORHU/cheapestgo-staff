// The public staff host sends /api/v2 directly to CheapestGo. This prefix reaches the staff app.
export const STAFF_API_PREFIX = '/staff/api/v2';

// Earnings records are shared. The owning instance can additionally refresh a Stripe charge.
export const isHotelEarningsRead = (path: string) => /^\/admin\/bookings\/bookings\/[^/]+\/earnings$/.test(path);

export function isAirangGoRead(path: string, query: URLSearchParams) {
    if (query.get('brand') !== 'AirangGo') return false;
    if (path.startsWith('/admin/monitoring/')) return path !== '/admin/monitoring/incidents/history';
    return /^\/admin\/operations\/(?:communication|settings|suppliers|duffel|travelgatex)$/.test(path)
        || isHotelEarningsRead(path)
        || /^\/admin\/bookings\/flight_bookings\/[^/]+\/duffel-order$/.test(path);
}
