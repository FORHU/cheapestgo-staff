'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowRight, Search } from 'lucide-react';

import { useSession } from '@/shared/auth/useSession';
import { ApiError } from '@/shared/lib/http';
import { Button } from '@/shared/components/ui/button';
import { useBookings } from '@/features/bookings/hooks/queries';
import { BookingsTable, BookingsTableSkeleton } from '@/features/bookings/components/BookingsTable';

export default function BookingsPage() {
    return <Suspense><BookingsSearch /></Suspense>;
}

function BookingsSearch() {
    const q = useSearchParams().get('q') ?? '';
    return <BookingResults key={q} initialQuery={q} />;
}

function BookingResults({ initialQuery }: { initialQuery: string }) {
    const { can, loading: sessionLoading } = useSession();

    const [draft, setDraft] = useState(initialQuery);   // what is being typed
    const [query, setQuery] = useState(initialQuery);   // what has been submitted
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
                    <Button type="submit">Search</Button>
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
                                {query ? `Nothing matches ${query}.` : 'No bookings recorded yet.'}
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
