'use client';

import { useState } from 'react';

import { useSession } from '@/shared/auth/useSession';
import { ApiError } from '@/shared/lib/http';
import { Button } from '@/shared/components/ui/button';
import { useBookings } from '@/features/bookings/hooks/queries';
import { BookingsTable, BookingsTableSkeleton } from '@/features/bookings/components/BookingsTable';

/** Each table — hotel, flight — is capped at 500 rows by the API, independently of the other. */
const API_ROW_LIMIT = 500;

/**
 * Every reservation, hotels and flights in one list (#116).
 *
 * One list rather than a tab each: an agent taking a call has a reference and a name, not a
 * product category, and api-v2 merges both tables for exactly that reason.
 *
 * Search is the only filter the endpoint accepts. There is deliberately no status or type
 * filter here: `/admin/bookings` has no parameter for either, so anything offered would filter
 * the twenty rows on screen and silently ignore the rest — a control that looks like it works
 * and does not.
 */
export default function BookingsPage() {
    const { can, loading: sessionLoading } = useSession();

    const [draft, setDraft] = useState('');   // what is being typed
    const [query, setQuery] = useState('');   // what has been submitted
    const [page, setPage] = useState(1);

    const { data, isPending, isFetching, isError, error } = useBookings(page, query, can('bookings.view'));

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

    const refused = isError && error instanceof ApiError && (error.status === 401 || error.status === 403);

    return (
        <div className="console-page">
            <header className="flex flex-wrap items-end justify-between gap-4">
                <div className="space-y-1">
                    <h1 className="page-title">Bookings</h1>
                    <p className="text-sm text-muted-foreground">
                        Every reservation, across hotels and flights.
                    </p>
                </div>

                <form onSubmit={submit} className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                    <label htmlFor="q" className="sr-only">Search bookings</label>
                    <input
                        id="q"
                        type="search"
                        value={draft}
                        onChange={e => setDraft(e.target.value)}
                        placeholder="Reference, PNR, property, email or ID"
                        className="h-9 min-w-32 flex-1 rounded-md sm:w-72 border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    />
                    <Button type="submit" size="sm" variant="secondary">Search</Button>
                    {query && (
                        <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => { setDraft(''); setQuery(''); setPage(1); }}
                        >
                            Clear
                        </Button>
                    )}
                </form>
            </header>

            {isPending && <BookingsTableSkeleton />}

            {/* A refusal is its own answer, not an outage. api-v2 still guards `/admin` on the
                `admin` role literal alone — #106 is unmerged — so somebody holding
                `bookings.view` without that role lands here, and "could not be read" would
                send them hunting a fault that is really a policy. */}
            {isError && (
                <p className="text-sm text-destructive">
                    {refused
                        ? 'This account may not read bookings — the API refused the request.'
                        : 'The bookings could not be read.'}
                </p>
            )}

            {data && (
                <section className="space-y-3" aria-busy={isFetching}>
                    {data.bookings.length === 0 ? (
                        <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
                            {query ? `Nothing matches ${query}.` : 'No bookings recorded yet.'}
                        </p>
                    ) : (
                        <>
                            <BookingsTable rows={data.bookings} />

                            <footer className="flex items-center justify-between gap-4 text-sm text-muted-foreground">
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
                                        Previous
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        disabled={data.page >= data.totalPages || isFetching}
                                        onClick={() => setPage(p => p + 1)}
                                    >
                                        Next
                                    </Button>
                                </span>
                            </footer>

                            {/* Hedged, not asserted: hotel and flight bookings are each capped at
                                500 rows by the API, independently — so this total can be short,
                                but unlike Customers/Staff (one table, one cap) there is no way to
                                tell from here whether either side actually hit it. */}
                            {data.total >= API_ROW_LIMIT && (
                                <p className="text-xs text-muted-foreground">
                                    Hotel and flight bookings are each capped at {API_ROW_LIMIT} per
                                    request by the API — if either side has more than that, older
                                    bookings beyond the cap aren&rsquo;t shown, and the total above
                                    may be incomplete.
                                </p>
                            )}
                        </>
                    )}
                </section>
            )}
        </div>
    );
}
