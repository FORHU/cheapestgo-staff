'use client';

import { useState } from 'react';

import { useSession } from '@/shared/auth/useSession';
import { ApiError } from '@/shared/lib/http';
import { Button } from '@/shared/components/ui/button';
import { useDestinations } from '@/features/destinations/hooks/queries';
import { DestinationsTable, DestinationsTableSkeleton } from '@/features/destinations/components/DestinationsTable';
import { AddDestinationForm } from '@/features/destinations/components/AddDestinationForm';

/**
 * The places we present, and their content (#116 / Task 8).
 *
 * The one content screen whose endpoint does the work: `q`, `page` and `pageSize` are all
 * honoured server-side, and `total` counts the whole match rather than a capped window — so
 * unlike Customers and Staff, nothing is narrowed on the client and the counts are exact.
 *
 * Creating is offered; editing and deleting are not. `update` and `delete` actions do exist on
 * the route, but delete is a hard delete that also accepts a list of ids, and neither belongs
 * beside a list somebody is reading without a confirmation step of its own.
 */

/** The service's own bounds: `DEFAULT_PAGE_SIZE = 20`, `MAX_PAGE_SIZE = 100`. */
const PAGE_SIZES = [10, 20, 50, 100];

const FIELD =
    'h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

export default function DestinationsPage() {
    const { can, loading: sessionLoading } = useSession();

    const [draft, setDraft] = useState('');
    const [query, setQuery] = useState('');
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(20);
    const [adding, setAdding] = useState(false);
    const [created, setCreated] = useState<string | null>(null);

    const { data, isPending, isFetching, isError, error } = useDestinations(page, pageSize, query, can('suppliers.view'));

    // Nothing is drawn until it is known what may be drawn — the same rule as the sidebar.
    if (sessionLoading) return null;

    if (!can('suppliers.view')) {
        return (
            <div className="space-y-6 p-8">
                <h1 className="text-xl font-semibold">Destinations</h1>
                <p className="text-sm text-muted-foreground">This account may not read destinations.</p>
            </div>
        );
    }

    /**
     * Reading and writing are separate permissions.
     *
     * The nav gates this screen on `suppliers.view`; creating content is a write, so the button
     * asks for `suppliers.manage` — the permission the TravelgateX and Duffel sections already
     * use. This only ever hides a control: api-v2 still decides every request on its own, so
     * nothing here grants anything.
     */
    const mayCreate = can('suppliers.manage');

    const submitSearch = (e: React.FormEvent) => {
        e.preventDefault();
        setQuery(draft.trim());
        setPage(1);   // a new search starts at its own first page
    };

    const status = isError && error instanceof ApiError ? error.status : null;
    const totalPages = data ? Math.max(1, data.totalPages) : 1;
    const current = data?.page ?? page;

    return (
        <div className="space-y-6 p-8">
            <header className="flex flex-wrap items-end justify-between gap-4">
                <div className="space-y-1">
                    <h1 className="text-xl font-semibold">Destinations</h1>
                    <p className="text-sm text-muted-foreground">
                        The places we present, and their content.
                    </p>
                </div>

                {mayCreate && !adding && (
                    <Button size="sm" onClick={() => { setAdding(true); setCreated(null); }}>
                        Add destination
                    </Button>
                )}
            </header>

            {/* Success is reported by the page, not the form, so it survives the form closing. */}
            {created && (
                <p className="rounded-md border border-dashed p-3 text-sm" role="status">
                    <span className="font-medium">{created}</span> was created.
                </p>
            )}

            {adding && (
                <AddDestinationForm
                    onCreated={city => { setAdding(false); setCreated(city); setPage(1); }}
                    onCancel={() => setAdding(false)}
                />
            )}

            <form onSubmit={submitSearch} className="flex flex-wrap items-end gap-2">
                <div className="flex flex-col gap-1">
                    <label htmlFor="q" className="text-xs text-muted-foreground">Search</label>
                    {/* Submitted rather than debounced: every other server-side search in this
                        console (Bookings, Payments) submits, and there is no debounce helper to
                        reuse. One pattern, so a reader knows when a search has been sent. */}
                    <input
                        id="q"
                        type="search"
                        value={draft}
                        onChange={e => setDraft(e.target.value)}
                        placeholder="City or country"
                        className={`${FIELD} w-64`}
                    />
                </div>

                <div className="flex flex-col gap-1">
                    <label htmlFor="pageSize" className="text-xs text-muted-foreground">Per page</label>
                    <select
                        id="pageSize"
                        value={pageSize}
                        onChange={e => { setPageSize(Number(e.target.value)); setPage(1); }}
                        className={`${FIELD} w-24`}
                    >
                        {PAGE_SIZES.map(n => <option key={n} value={n}>{n}</option>)}
                    </select>
                </div>

                <Button type="submit" size="sm" variant="secondary">Search</Button>
                {query && (
                    <Button type="button" size="sm" variant="ghost"
                            onClick={() => { setDraft(''); setQuery(''); setPage(1); }}>
                        Clear
                    </Button>
                )}
            </form>

            {isPending && <DestinationsTableSkeleton />}

            {isError && (
                <p className="text-sm text-destructive">
                    {status === 401
                        ? 'Your session is not recognised — sign in again.'
                        : status === 403
                            ? 'This account may not read destinations — the API refused the request.'
                            : 'The destinations could not be read.'}
                </p>
            )}

            {data && (
                <section className="space-y-3" aria-busy={isFetching}>
                    {data.data.length === 0 ? (
                        <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
                            {query
                                ? `No destination matches “${query}”.`
                                : 'No destinations yet. Add one to have it appear on the landing pages.'}
                        </p>
                    ) : (
                        <>
                            <DestinationsTable rows={data.data} />

                            <footer className="flex flex-wrap items-center justify-between gap-4 text-sm text-muted-foreground">
                                <span>
                                    Page {current} of {totalPages}
                                    {' · '}{data.total.toLocaleString()} destination{data.total === 1 ? '' : 's'}
                                    {isFetching && ' · updating…'}
                                </span>
                                <span className="flex gap-2">
                                    <Button size="sm" variant="outline" disabled={current <= 1 || isFetching}
                                            onClick={() => setPage(p => Math.max(1, p - 1))}>
                                        Previous
                                    </Button>
                                    <Button size="sm" variant="outline" disabled={current >= totalPages || isFetching}
                                            onClick={() => setPage(p => p + 1)}>
                                        Next
                                    </Button>
                                </span>
                            </footer>
                        </>
                    )}
                </section>
            )}
        </div>
    );
}
