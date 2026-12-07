'use client';

import { useState } from 'react';

import { useSession } from '@/shared/auth/useSession';
import { ApiError } from '@/shared/lib/http';
import { Button } from '@/shared/components/ui/button';
import { usePayments } from '@/features/payments/hooks/queries';
import { PaymentsTable, PaymentsTableSkeleton } from '@/features/payments/components/PaymentsTable';
import { StripeActivity } from '@/features/payments/components/StripeActivity';
import { PaymentDetail } from '@/features/payments/components/PaymentDetail';
import type { PaymentProduct } from '@/features/payments/types';

/**
 * Charges as the money actually happened (#116).
 *
 * Read-only by design, and not an oversight: refunding lives at `POST /admin/stripe`, so there
 * is exactly one route in api-v2 that moves money and this screen is not it. Nothing here
 * asserts that a service was delivered either — see ADR-0003.
 *
 * One row is one Stripe PaymentIntent, not one booking, because a payment is the only id every
 * source agrees on.
 */
const PRODUCTS: { id: PaymentProduct | ''; label: string }[] = [
    { id: '', label: 'All products' },
    { id: 'hotel', label: 'Hotel' },
    { id: 'flight', label: 'Flight' },
    { id: 'golf', label: 'Golf' },
    { id: 'unknown', label: 'Unknown' },
];

const FIELD =
    'h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

export default function PaymentsPage() {
    const { can, loading: sessionLoading } = useSession();

    const [view, setView] = useState<'stripe' | 'records'>('stripe');
    const [draft, setDraft] = useState('');
    const [search, setSearch] = useState('');
    const [product, setProduct] = useState<PaymentProduct | ''>('');
    const [currency, setCurrency] = useState('');
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const [page, setPage] = useState(1);
    const [openId, setOpenId] = useState<string | null>(null);

    const filters = { search, product, currency, from, to, page };
    const { data, isPending, isFetching, isError, error } = usePayments(filters, view === 'records' && can('payments.view'));

    // Nothing is drawn until it is known what may be drawn — the same rule as the sidebar.
    if (sessionLoading) return null;

    if (!can('payments.view')) {
        return (
            <div className="console-page">
                <h1 className="page-title">Payments</h1>
                <p className="text-sm text-muted-foreground">This account may not read payments.</p>
            </div>
        );
    }

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        setSearch(draft.trim());
        setPage(1);
    };

    /** Any filter change starts at its own first page, never page 7 of the previous result. */
    const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };

    const refused = isError && error instanceof ApiError && (error.status === 401 || error.status === 403);
    const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

    return (
        <div className="console-page">
            <header className="space-y-1">
                <h1 className="page-title">Payments</h1>
                <p className="text-sm text-muted-foreground">
                    Trace a Stripe payment to its booking and review the records behind it.
                </p>
            </header>

            <div className="flex gap-2" aria-label="Payment views">
                <Button variant={view === 'stripe' ? 'default' : 'outline'} onClick={() => { setView('stripe'); setOpenId(null); }}>Stripe activity</Button>
                <Button variant={view === 'records' ? 'default' : 'outline'} onClick={() => { setView('records'); setOpenId(null); }}>Booking payment records</Button>
            </div>
            {view === 'stripe' ? <StripeActivity onSelect={setOpenId} canReadBookings={can('bookings.view')} /> : <>
            <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
                <div className="flex flex-col gap-1">
                    <label htmlFor="search" className="text-xs text-muted-foreground">Search</label>
                    <input
                        id="search"
                        type="search"
                        value={draft}
                        onChange={e => setDraft(e.target.value)}
                        placeholder="Payment, booking reference, email"
                        className={`${FIELD} w-64`}
                    />
                </div>

                <div className="flex flex-col gap-1">
                    <label htmlFor="product" className="text-xs text-muted-foreground">Product</label>
                    <select
                        id="product"
                        value={product}
                        onChange={e => reset(setProduct)(e.target.value as PaymentProduct | '')}
                        className={`${FIELD} w-36`}
                    >
                        {PRODUCTS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                    </select>
                </div>

                <div className="flex flex-col gap-1">
                    <label htmlFor="currency" className="text-xs text-muted-foreground">Currency</label>
                    <input
                        id="currency"
                        value={currency}
                        onChange={e => reset(setCurrency)(e.target.value.toUpperCase().slice(0, 3))}
                        placeholder="USD"
                        maxLength={3}
                        className={`${FIELD} w-20 uppercase`}
                    />
                </div>

                <div className="flex flex-col gap-1">
                    <label htmlFor="from" className="text-xs text-muted-foreground">From</label>
                    <input id="from" type="date" value={from}
                           onChange={e => reset(setFrom)(e.target.value)} className={FIELD} />
                </div>

                <div className="flex flex-col gap-1">
                    <label htmlFor="to" className="text-xs text-muted-foreground">To</label>
                    <input id="to" type="date" value={to}
                           onChange={e => reset(setTo)(e.target.value)} className={FIELD} />
                </div>

                <Button type="submit" size="sm" variant="secondary">Search</Button>
                {(search || product || currency || from || to) && (
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                            setDraft(''); setSearch(''); setProduct(''); setCurrency('');
                            setFrom(''); setTo(''); setPage(1);
                        }}
                    >
                        Clear
                    </Button>
                )}
            </form>

            {isPending && <PaymentsTableSkeleton />}
            {isError && (
                <p className="text-sm text-destructive">
                    {refused
                        ? 'This account may not read payments — the API refused the request.'
                        : 'The payments could not be read.'}
                </p>
            )}

            {data && (
                <section className="space-y-3" aria-busy={isFetching}>
                    {data.items.length === 0 ? (
                        <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
                            No payment matches these filters.
                        </p>
                    ) : (
                        <>
                            <PaymentsTable
                                rows={data.items}
                                selectedId={openId}
                                onSelect={id => setOpenId(current => (current === id ? null : id))}
                            />

                            <footer className="flex items-center justify-between gap-4 text-sm text-muted-foreground">
                                <span>
                                    Page {data.page} of {totalPages}
                                    {' · '}{data.total.toLocaleString()} payments
                                    {isFetching && ' · updating…'}
                                </span>
                                <span className="flex gap-2">
                                    <Button size="sm" variant="outline" disabled={data.page <= 1 || isFetching}
                                            onClick={() => setPage(p => Math.max(1, p - 1))}>
                                        Previous
                                    </Button>
                                    <Button size="sm" variant="outline"
                                            disabled={data.page >= totalPages || isFetching}
                                            onClick={() => setPage(p => p + 1)}>
                                        Next
                                    </Button>
                                </span>
                            </footer>
                        </>
                    )}
                </section>
            )}

            </>}
            {openId && <PaymentDetail key={openId} id={openId} onClose={() => setOpenId(null)} />}
        </div>
    );
}
