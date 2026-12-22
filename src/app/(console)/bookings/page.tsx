'use client';

import { Suspense, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowRight, Search } from 'lucide-react';

import { useSession } from '@/shared/auth/useSession';
import { ApiError } from '@/shared/lib/http';
import { Button } from '@/shared/components/ui/button';
import { useBookings } from '@/features/bookings/hooks/queries';
import { BookingsTable, BookingsTableSkeleton } from '@/features/bookings/components/BookingsTable';
import type { BookingProduct, BookingView } from '@/features/bookings/types';

/**
 * Brand is deliberately absent. The console's own Brand control already scopes every
 * `/admin/` read, so this screen only has to say which product the reader wants; the two
 * compose, and asking for AirangGo flights means choosing one in each place.
 */
const PRODUCTS: { value: BookingProduct; label: string }[] = [
    { value: 'all',    label: 'All products' },
    { value: 'hotel',  label: 'Hotels' },
    { value: 'flight', label: 'Flights' },
    { value: 'golf',   label: 'Golf' },
];

export default function BookingsPage() {
    return <Suspense><BookingsSearch /></Suspense>;
}

function BookingsSearch() {
    const params = useSearchParams();
    const q = params.get('q') ?? '';
    // A linked or bookmarked URL may name the product too, so a teammate can be sent straight
    // to the flights. Anything else falls back to all products rather than to an empty screen.
    //
    // The key is the search alone. Were the product in it, writing the chosen product back to
    // the address bar would remount this and throw away whatever was being typed.
    const product = PRODUCTS.find(p => p.value === params.get('product'))?.value ?? 'all';
    const view: BookingView = params.get('view') === 'attention' ? 'attention' : 'all';
    return <BookingResults key={q} initialQuery={q} initialProduct={product} initialView={view} />;
}

function BookingResults({ initialQuery, initialProduct, initialView }: {
    initialQuery: string; initialProduct: BookingProduct; initialView: BookingView;
}) {
    const { can, loading: sessionLoading } = useSession();
    const router = useRouter();
    const pathname = usePathname();

    const [draft, setDraft] = useState(initialQuery);   // what is being typed
    const [query, setQuery] = useState(initialQuery);   // what has been submitted
    const [product, setProduct] = useState(initialProduct);
    const [view, setView] = useState<BookingView>(initialView);
    const [page, setPage] = useState(1);

    const { data, isPending, isFetching, isError, error } = useBookings(page, query, product, can('bookings.view'), view);

    // Nothing is drawn until it is known what may be drawn — the same rule as the sidebar.
    if (sessionLoading) return null;

    // Typing the URL directly is answered plainly rather than with a redirect: this screen was
    // asked for by name, so saying it is not yours to read is more use than arriving somewhere
    // else with no explanation. The API refuses it independently either way.
    if (!can('bookings.view')) {
        return (
            <div className="console-page">
                <h1 className="page-title">Bookings</h1>
                <p className="text-sm text-muted-foreground">This account may not read bookings.</p>
            </div>
        );
    }

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        setQuery(draft.trim());
        setPage(1);   // a new search starts at its own first page, not page 7 of the last one
    };

    // Narrowing returns to the first page for the same reason a search does: page 2 of the
    // hotels is rarely a page of the flights, and landing on an empty one reads as no flights.
    //
    // It is also written to the address bar, for two reasons. The filtered list becomes a link
    // a colleague can be sent, and changing the console's brand rebuilds everything below it —
    // without the URL, choosing Flights and then AirangGo would quietly widen back to every
    // product, which is the confusion this filter exists to end.
    const narrow = (next: BookingProduct, nextView: BookingView = view) => {
        setProduct(next);
        setView(nextView);
        setPage(1);
        const params = new URLSearchParams();
        if (query) params.set('q', query);
        if (next !== 'all') params.set('product', next);
        if (nextView !== 'all') params.set('view', nextView);
        const search = params.toString();
        router.replace(search ? `${pathname}?${search}` : pathname, { scroll: false });
    };
    const narrowed = product !== 'all' || view !== 'all';

    const refused = isError && error instanceof ApiError && (error.status === 401 || error.status === 403);

    return (
        <div className="console-page">
            <header className="space-y-1.5">
                <h1 className="page-title">Bookings</h1>
                <p className="text-sm text-muted-foreground">
                    Hotel, flight and golf reservations and failed booking attempts.
                </p>
            </header>
            <div className="surface">
                <form onSubmit={submit} className="flex flex-wrap items-end gap-2 p-4 sm:p-5">
                    <div className="min-w-0 basis-full sm:max-w-lg sm:flex-1">
                        <label htmlFor="q" className="mb-1.5 block text-sm font-semibold">Search bookings</label>
                        <div className="relative">
                            <Search size={16} aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
                            <input
                                id="q"
                                type="search"
                                value={draft}
                                onChange={e => setDraft(e.target.value)}
                                placeholder="Reference, property, email or ID"
                                className="staff-field w-full pl-9"
                            />
                        </div>
                    </div>
                    {/* Applied on change rather than on submit: a filter is a view of the list,
                        and making the reader press Search to see the flights is the thing that
                        hid them. The search box still waits for Enter — it is being typed. */}
                    <div>
                        <label htmlFor="product" className="mb-1.5 block text-sm font-semibold">Product</label>
                        <select
                            id="product"
                            className="staff-field"
                            value={product}
                            onChange={e => narrow(e.target.value as BookingProduct)}
                        >
                            {PRODUCTS.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
                        </select>
                    </div>
                    <div>
                        <label htmlFor="view" className="mb-1.5 block text-sm font-semibold">Show</label>
                        <select
                            id="view"
                            className="staff-field"
                            value={view}
                            onChange={e => narrow(product, e.target.value as BookingView)}
                        >
                            <option value="all">All bookings</option>
                            <option value="attention">Needs attention</option>
                        </select>
                    </div>
                    <Button type="submit">Search</Button>
                    {(query || narrowed) && (
                        <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                                setDraft(''); setQuery(''); setProduct('all'); setView('all'); setPage(1);
                                router.replace(pathname, { scroll: false });   // and the link stops carrying a filter nobody chose
                            }}
                        >
                            Clear
                        </Button>
                    )}
                </form>

                {isPending && <BookingsTableSkeleton />}
                {isError && (
                    <p role="alert" className="m-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                        {refused
                            ? 'This account may not read bookings — the API refused the request.'
                            : 'The bookings could not be read.'}
                    </p>
                )}

                {data && (
                    <section className="space-y-3" aria-busy={isFetching}>
                        {data.bookings.length === 0 ? (
                            <p className="m-4 rounded-lg border border-dashed bg-muted/30 p-6 text-sm text-muted-foreground">
                                {/* A filter that matches nothing is not an empty database.
                                    Saying "no bookings recorded yet" to someone who has just
                                    asked for one brand's flights is how a filter gets mistaken
                                    for a supplier that stopped reporting. */}
                                {view === 'attention' && !query
                                    ? 'Nothing needs attention right now.'
                                    : query
                                    ? `Nothing matches ${query}${narrowed ? ' in this view' : ''}.`
                                    : narrowed
                                        ? 'No bookings under this product and brand. Widen either to see the rest.'
                                        : 'No bookings recorded yet.'}
                            </p>
                        ) : (
                            <>
                                <BookingsTable key={`${query}-${page}`} rows={data.bookings} />

                                <footer className="flex items-center justify-between gap-3 border-t px-4 py-3 text-sm text-muted-foreground sm:px-5">
                                    <span>
                                        Page {data.page} of {Math.max(1, data.totalPages)}
                                        {' · '}{data.total.toLocaleString()} in total
                                        {isFetching && ' · updating…'}
                                    </span>
                                    <span className="flex gap-2">
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            disabled={data.page <= 1 || isFetching}
                                            onClick={() => setPage(p => Math.max(1, p - 1))}
                                        >
                                            <ArrowLeft aria-hidden />Previous
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            disabled={data.page >= data.totalPages || isFetching}
                                            onClick={() => setPage(p => p + 1)}
                                        >
                                            Next<ArrowRight aria-hidden />
                                        </Button>
                                    </span>
                                </footer>
                            </>
                        )}
                    </section>
                )}
            </div>
        </div>
    );
}
