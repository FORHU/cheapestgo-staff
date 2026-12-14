import { useQuery } from '@tanstack/react-query';
import { Plane, RefreshCw } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import { ApiError, http } from '@/shared/lib/http';
import { StatusBadge } from './StatusBadge';
import type { AdminBooking } from '../types';

interface DuffelOrder {
    status: 'ticketed' | 'booked' | 'awaiting_payment' | 'cancelled';
    ticketCount: number;
    airlineReference: string | null;
    orderedAt: string | null;
    cancelledAt: string | null;
    checkedAt: string;
}

function Timestamp({ value }: { value: string }) {
    const date = new Date(value);
    return <time dateTime={value}>{date.toLocaleString(undefined, {
        year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
    })}</time>;
}

export function DuffelOrderPanel({ bookingId, userId, brand }: { bookingId: string; userId?: string; brand?: AdminBooking['brand'] }) {
    const account = brand === 'CheapestGo' || brand === 'AirangGo' ? '?brand=' + brand : '';
    const query = useQuery({
        queryKey: ['bookings', 'duffel-order', userId, bookingId, brand],
        queryFn: ({ signal }) => http.get<DuffelOrder>(
            `/admin/bookings/flight_bookings/${encodeURIComponent(bookingId)}/duffel-order${account}`, signal, 'no-store'),
        retry: false,
        staleTime: 60_000,
        refetchOnWindowFocus: false,
    });
    const order = query.data;
    return <section aria-labelledby="duffel-order-title" className="space-y-3 rounded-xl border bg-secondary/35 p-4">
        <div className="flex items-center justify-between gap-3">
            <h3 id="duffel-order-title" className="section-title flex items-center gap-2"><Plane size={18} aria-hidden />Duffel order</h3>
            <Button type="button" size="sm" variant="outline" disabled={query.isFetching} onClick={() => query.refetch()}>
                <RefreshCw aria-hidden />{query.isFetching ? 'Checking…' : query.isError ? 'Retry check' : 'Check again'}
            </Button>
        </div>
        {query.isPending && <p role="status" className="text-sm text-muted-foreground">Checking the order with Duffel…</p>}
        {query.isError && <p role="alert" className="text-sm">{
            query.error instanceof ApiError && query.error.code?.startsWith('DUFFEL_')
                ? query.error.message : 'Couldn’t check the order with Duffel. Try again shortly.'
        }</p>}
        {order && <>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                <div><dt>Supplier status</dt><dd><StatusBadge status={order.status} /></dd></div>
                <div><dt>E-tickets on file</dt><dd className="font-semibold tabular-nums">{order.ticketCount}</dd></div>
                {order.airlineReference && <div><dt>Airline booking reference</dt><dd className="break-all font-mono">{order.airlineReference}</dd></div>}
                {order.orderedAt && <div><dt>Order placed</dt><dd><Timestamp value={order.orderedAt} /></dd></div>}
                {order.cancelledAt && <div><dt>Cancelled on</dt><dd><Timestamp value={order.cancelledAt} /></dd></div>}
            </dl>
            <p className="border-t pt-2 text-xs text-muted-foreground">Last checked with Duffel <Timestamp value={order.checkedAt} /></p>
        </>}
    </section>;
}
