'use client';

import { useMemo, useState } from 'react';

import { useSession } from '@/shared/auth/useSession';
import { ApiError } from '@/shared/lib/http';
import { Button } from '@/shared/components/ui/button';
import { useCustomers } from '@/features/customers/hooks/queries';
import { CustomersTable, CustomersTableSkeleton } from '@/features/customers/components/CustomersTable';
import { CustomerProfile } from '@/features/customers/components/CustomerProfile';
import type { CustomerStatus, CustomerView } from '@/features/customers/types';

/**
 * Accounts, and what they have booked (#116 / Task 4).
 *
 * A name opens the customer's profile, where suspending and reactivating live behind their own
 * confirmation rather than beside a listing somebody is reading. Deleting an account is not
 * offered here at all: it cannot be undone and needs a retention policy first.
 *
 * Narrowing happens on the client because `GET /admin/customers` accepts no parameters at all.
 * That is sound here and would not be on Bookings: this screen holds every row the endpoint
 * will ever return for this view, so a filter cannot hide something the server kept back.
 */
const PAGE_SIZE = 25;

/** The endpoint's own `LIMIT 500`. Hit it and the list is truncated, so the screen says so. */
const API_ROW_LIMIT = 500;

const STATUSES: { id: CustomerStatus | ''; label: string }[] = [
    { id: '', label: 'All accounts' },
    { id: 'active', label: 'Active' },
    { id: 'banned', label: 'Banned' },
];

const SORTS: { id: CustomerView['sort']; label: string }[] = [
    { id: 'joined', label: 'Newest first' },
    { id: 'bookings', label: 'Most bookings' },
    { id: 'name', label: 'Name A–Z' },
];

const FIELD =
    'staff-field';

export default function CustomersPage() {
    const { can, loading: sessionLoading } = useSession();

    const [search, setSearch] = useState('');
    const [status, setStatus] = useState<CustomerStatus | ''>('');
    const [sort, setSort] = useState<CustomerView['sort']>('joined');
    const [page, setPage] = useState(1);
    const [opened, setOpened] = useState<string | null>(null);

    const { data, isPending, isError, error } = useCustomers(can('users.view'));

    const shown = useMemo(() => {
        const all = data?.customers ?? [];
        const needle = search.trim().toLowerCase();

        const matched = all.filter(c => {
            if (status && c.status !== status) return false;
            if (!needle) return true;
            return c.name.toLowerCase().includes(needle) || c.email.toLowerCase().includes(needle);
        });

        // Sorted copy: the API's own order is by total spend, a figure this screen does not
        // show, so leaving it would look arbitrary to anybody reading the columns.
        return [...matched].sort((a, b) => {
            if (sort === 'name') return a.name.localeCompare(b.name);
            if (sort === 'bookings') return b.totalBookings - a.totalBookings;
            return new Date(b.joined).getTime() - new Date(a.joined).getTime();
        });
    }, [data, search, status, sort]);

    // Nothing is drawn until it is known what may be drawn — the same rule as the sidebar.
    if (sessionLoading) return null;

    if (!can('users.view')) {
        return (
            <div className="console-page">
                <h1 className="page-title">Customers</h1>
                <p className="text-sm text-muted-foreground">This account may not read customers.</p>
            </div>
        );
    }

    const refused = isError && error instanceof ApiError && (error.status === 401 || error.status === 403);
    const totalPages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
    // Clamped rather than reset in an effect: narrowing the list can strand the reader on a
    // page that no longer exists, and recomputing is cheaper than an effect that chases it.
    const current = Math.min(page, totalPages);
    const rows = shown.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

    return (
        <div className="console-page">
            <header className="space-y-1">
                <h1 className="page-title">Customers</h1>
                <p className="text-sm text-muted-foreground">Accounts, and what they have booked.</p>
            </header>

            <div className="filter-bar">
                <div className="flex flex-col gap-1">
                    <label htmlFor="q" className="text-xs text-muted-foreground">Search</label>
                    <input
                        id="q"
                        type="search"
                        value={search}
                        onChange={e => { setSearch(e.target.value); setPage(1); }}
                        placeholder="Name or email"
                        className={`${FIELD} w-64`}
                    />
                </div>

                <div className="flex flex-col gap-1">
                    <label htmlFor="status" className="text-xs text-muted-foreground">Status</label>
                    <select
                        id="status"
                        value={status}
                        onChange={e => { setStatus(e.target.value as CustomerStatus | ''); setPage(1); }}
                        className={`${FIELD} w-36`}
                    >
                        {STATUSES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                    </select>
                </div>

                <div className="flex flex-col gap-1">
                    <label htmlFor="sort" className="text-xs text-muted-foreground">Sort</label>
                    <select
                        id="sort"
                        value={sort}
                        onChange={e => { setSort(e.target.value as CustomerView['sort']); setPage(1); }}
                        className={`${FIELD} w-40`}
                    >
                        {SORTS.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                    </select>
                </div>

                {(search || status || sort !== 'joined') && (
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => { setSearch(''); setStatus(''); setSort('joined'); setPage(1); }}
                    >
                        Clear
                    </Button>
                )}
            </div>

            {isPending && <CustomersTableSkeleton />}

            {/* A refusal is its own answer, not an outage. api-v2 still guards `/admin` on the
                `admin` role literal alone — #106 is unmerged — so somebody holding `users.view`
                without that role lands here. */}
            {isError && (
                <p className="callout callout-error text-destructive">
                    {refused
                        ? 'This account may not read customers — the API refused the request.'
                        : 'The customers could not be read.'}
                </p>
            )}

            {data && (
                <section className="space-y-3">
                    {shown.length === 0 ? (
                        <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
                            {data.customers.length === 0
                                ? 'No customer accounts yet.'
                                : 'No account matches this search.'}
                        </p>
                    ) : (
                        <>
                            <CustomersTable rows={rows} onOpen={setOpened} />

                            <footer className="flex flex-wrap items-center justify-between gap-4 text-sm text-muted-foreground">
                                <span>
                                    Page {current} of {totalPages}
                                    {' · '}
                                    {shown.length === data.customers.length
                                        ? `${data.customers.length.toLocaleString()} accounts`
                                        : `${shown.length.toLocaleString()} of ${data.customers.length.toLocaleString()} accounts`}
                                </span>
                                <span className="flex gap-2">
                                    <Button size="sm" variant="outline" disabled={current <= 1}
                                            onClick={() => setPage(p => Math.max(1, p - 1))}>
                                        Previous
                                    </Button>
                                    <Button size="sm" variant="outline" disabled={current >= totalPages}
                                            onClick={() => setPage(p => p + 1)}>
                                        Next
                                    </Button>
                                </span>
                            </footer>
                        </>
                    )}

                    {/* Said plainly: at the cap the list is incomplete, and a reader who does
                        not find somebody needs to know it may not be their search's fault. */}
                    {data.total >= API_ROW_LIMIT && (
                        <p className="text-xs text-muted-foreground">
                            The API returns at most {API_ROW_LIMIT} accounts per request, and that limit
                            has been reached — accounts beyond it are not on this screen.
                        </p>
                    )}
                </section>
            )}
            {opened && <CustomerProfile customerId={opened} onClose={() => setOpened(null)} />}
        </div>
    );
}
