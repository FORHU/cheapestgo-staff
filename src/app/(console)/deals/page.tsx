'use client';

import { useState } from 'react';

import { useSession } from '@/shared/auth/useSession';
import { ApiError } from '@/shared/lib/http';
import { Button } from '@/shared/components/ui/button';
import { useDeals } from '@/features/deals/hooks/queries';
import {
    DealsTableSkeleton, FlightDealsTable, HotelDealsTable, VouchersTable,
} from '@/features/deals/components/DealsTables';
import { NewVoucherForm } from '@/features/deals/components/VoucherControls';
import { DEALS_PAGE_SIZE } from '@/features/deals/types';
import type { DealsTab, FlightDeal, HotelDeal, Voucher } from '@/features/deals/types';

/**
 * Curated offers the landing pages read (#116 / Task 9).
 *
 * Promo codes can be created, switched on and off, and deleted while unused, by anyone holding
 * `content.manage`, through the validated `/admin/vouchers` routes. A redeemed code cannot be
 * deleted, because its usage rows record what travellers were charged. Flight and hotel deals
 * are written by sync jobs and stay read-only.
 */
const TABS: { id: DealsTab; label: string; writable: boolean }[] = [
    { id: 'vouchers', label: 'Vouchers', writable: true },
    { id: 'flight_deals', label: 'Flight deals', writable: false },
    { id: 'hotel_deals', label: 'Hotel deals', writable: false },
];

const PLACEHOLDER: Record<DealsTab, string> = {
    vouchers: 'Code or description',
    flight_deals: 'Origin or destination',
    hotel_deals: 'Name or destination',
};

const FIELD =
    'staff-field';

export default function DealsPage() {
    const { can, loading: sessionLoading } = useSession();

    const [tab, setTab] = useState<DealsTab>('vouchers');
    const [draft, setDraft] = useState('');
    const [query, setQuery] = useState('');
    const [page, setPage] = useState(1);

    const { data, isPending, isFetching, isError, error } =
        useDeals<Voucher | FlightDeal | HotelDeal>(tab, page, query, can('suppliers.view'));

    // Nothing is drawn until it is known what may be drawn — the same rule as the sidebar.
    if (sessionLoading) return null;

    if (!can('suppliers.view')) {
        return (
            <div className="console-page">
                <h1 className="page-title">Deals</h1>
                <p className="text-sm text-muted-foreground">This account may not read deals.</p>
            </div>
        );
    }

    /** A new search, or a different table, starts at its own first page. */
    const openTab = (id: DealsTab) => {
        setTab(id);
        setPage(1);
        setDraft('');
        setQuery('');
    };

    const submitSearch = (e: React.FormEvent) => {
        e.preventDefault();
        setQuery(draft.trim());
        setPage(1);
    };

    const status = isError && error instanceof ApiError ? error.status : null;
    const total = data?.total ?? 0;
    const totalPages = Math.max(1, Math.ceil(total / DEALS_PAGE_SIZE));
    const current = data?.page ?? page;
    const rows = data?.items ?? [];

    return (
        <div className="console-page">
            <header className="space-y-1">
                <h1 className="page-title">Deals</h1>
                <p className="text-sm text-muted-foreground">
                    Curated offers the landing pages read. <span className="font-medium">Read-only</span> —
                    nothing on this page changes a deal.
                </p>
            </header>

            <nav className="segmented">
                {TABS.map(t => (
                    <Button
                        key={t.id}
                        size="sm"
                        variant="ghost"
                        onClick={() => openTab(t.id)}
                        aria-pressed={tab === t.id}
                    >
                        {t.label}
                    </Button>
                ))}
            </nav>

            {/* Said per tab, because the reason differs: vouchers have a write path this console
                does not use, while these two have none in the API to use. */}
            {!TABS.find(t => t.id === tab)?.writable && (
                <p className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">
                    These rows are maintained by a sync job — the API has no endpoint to create or
                    edit them, so they can only be read here.
                </p>
            )}

            {tab === 'vouchers' && can('content.manage') && <NewVoucherForm />}

            <form onSubmit={submitSearch} className="filter-bar">
                <div className="flex flex-col gap-1">
                    <label htmlFor="q" className="text-xs text-muted-foreground">Search</label>
                    <input
                        id="q"
                        type="search"
                        value={draft}
                        onChange={e => setDraft(e.target.value)}
                        placeholder={PLACEHOLDER[tab]}
                        className={`${FIELD} w-64`}
                    />
                </div>
                <Button type="submit" size="sm" variant="secondary">Search</Button>
                {query && (
                    <Button type="button" size="sm" variant="ghost"
                            onClick={() => { setDraft(''); setQuery(''); setPage(1); }}>
                        Clear
                    </Button>
                )}
            </form>

            {isPending && <DealsTableSkeleton />}

            {isError && (
                <p className="callout callout-error text-destructive">
                    {status === 401
                        ? 'Your session is not recognised — sign in again.'
                        : status === 403
                            ? 'This account may not read deals — the API refused the request.'
                            : 'The deals could not be read.'}
                </p>
            )}

            {data && (
                <section className="space-y-3" aria-busy={isFetching}>
                    {rows.length === 0 ? (
                        <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
                            {query
                                ? `Nothing matches “${query}”.`
                                : tab === 'vouchers'
                                    ? 'No vouchers yet.'
                                    : 'None recorded yet — these arrive from the sync job.'}
                        </p>
                    ) : (
                        <>
                            {/* One cast per tab, and it is the tab that makes it sound: the route
                                returns whichever table `tab` named, and the rows carry no
                                discriminator field for TypeScript to narrow on. */}
                            {tab === 'vouchers' && <VouchersTable rows={rows as Voucher[]} manage={can('content.manage')} />}
                            {tab === 'flight_deals' && <FlightDealsTable rows={rows as FlightDeal[]} />}
                            {tab === 'hotel_deals' && <HotelDealsTable rows={rows as HotelDeal[]} />}

                            <footer className="flex flex-wrap items-center justify-between gap-4 text-sm text-muted-foreground">
                                <span>
                                    Page {current} of {totalPages}
                                    {' · '}{total.toLocaleString()} record{total === 1 ? '' : 's'}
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
