import { useQuery } from '@tanstack/react-query';
import { Button } from '@/shared/components/ui/button';
import { http } from '@/shared/lib/http';

type Amount = { amount: number; currency: string | null } | null;
type Earnings = {
    beforeMarkup: Amount; supplierCost: Amount; markup: Amount; travelerPaid: Amount;
    stripeFee: Amount; stripeNet: Amount; income: Amount; converted: boolean;
};

function format(value: Amount) {
    if (!value) return 'Unavailable';
    if (!value.currency) return value.amount.toLocaleString() + ' (currency unrecorded)';
    return new Intl.NumberFormat('en', { style: 'currency', currency: value.currency, currencyDisplay: 'code' }).format(value.amount);
}

export function HotelBookingEarnings({ id, brand, userId }: { id: string; brand?: string; userId: string }) {
    const result = useQuery({
        queryKey: ['hotel-booking-earnings', userId, id, brand],
        queryFn: ({ signal }) => http.get<Earnings>(
            '/admin/bookings/bookings/' + encodeURIComponent(id) + '/earnings' +
            (brand === 'AirangGo' || brand === 'CheapestGo' ? '?brand=' + brand : ''), signal, 'no-store'),
        retry: false, staleTime: 60000,
    });
    const d = result.data;
    const lines: [string, Amount][] = d ? [
        ['Hotel supplier cost', d.supplierCost], ['Original price before markup', d.beforeMarkup],
        ['Markup added', d.markup], ['Traveler paid', d.travelerPaid], ['Stripe fee deducted', d.stripeFee],
        ['Amount after Stripe fee', d.stripeNet],
    ] : [];
    return <section className="surface space-y-3 p-4" aria-label="Booking earnings">
        <div className="flex items-center justify-between gap-2">
            <h3 className="section-title">Booking earnings</h3>
            <Button size="sm" variant="outline" disabled={result.isFetching} onClick={() => result.refetch()}>Refresh amounts</Button>
        </div>
        {result.isPending && <p role="status">Loading booking amounts…</p>}
        {result.isError && <p role="alert">Couldn’t load the booking amounts.</p>}
        {d && <>
            <dl className="divide-y text-sm">
                {lines.map(([label, value]) => <div key={label} className="flex justify-between gap-3 py-2">
                    <dt>{label}</dt><dd className="text-right tabular-nums">{format(value)}</dd>
                </div>)}
                <div className="flex justify-between gap-3 py-3 font-semibold">
                    <dt>{d.converted ? 'Estimated income after hotel cost' : 'Income after hotel cost'}</dt>
                    <dd className="text-right tabular-nums">{format(d.income)}</dd>
                </div>
            </dl>
            <p className="text-sm text-muted-foreground">Income is the amount left after Stripe and the hotel supplier cost, before refunds and later bank charges.
                {d.converted && ' The supplier cost uses the recorded exchange rate.'}
                {!d.income && ' Calculating income requires the Stripe settlement and a supplier cost in a comparable currency.'}
            </p>
        </>}
    </section>;
}
