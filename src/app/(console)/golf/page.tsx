'use client';

import { useState } from 'react';

import { useSession } from '@/shared/auth/useSession';
import { ApiError } from '@/shared/lib/http';
import { Button } from '@/shared/components/ui/button';
import { useGolfCourses } from '@/features/golf/hooks/queries';
import { CoursesTable, CoursesTableSkeleton } from '@/features/golf/components/CoursesTable';
import { CourseDetail } from '@/features/golf/components/CourseDetail';

/**
 * The curated golf catalogue (#116 / Task 11).
 *
 * **Read-only.** The admin Golf API also offers create, update, publish/unpublish, delete,
 * schedule add/remove, extras replace and booking confirm/decline/cancel. None is wired here:
 * publishing a course puts it on the storefront, and confirming or declining a booking is an
 * answer to a real customer. Both belong behind their own ticket and confirmation.
 *
 * These are hand-added courses, not supplier inventory. The supplier integration (api-v2 #72,
 * app-v2 #55) is a separate effort and is unaffected by this screen.
 */

/** `readPage` in api-v2: default 20, capped at 100. */
const PAGE_SIZES = [10, 20, 50, 100];

const FIELD =
    'h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

export default function GolfPage() {
    const { can, loading: sessionLoading } = useSession();

    const [draft, setDraft] = useState('');
    const [query, setQuery] = useState('');
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(20);
    const [openId, setOpenId] = useState<string | null>(null);

    const { data, isPending, isFetching, isError, error } = useGolfCourses(page, pageSize, query, can('bookings.view'));

    // Nothing is drawn until it is known what may be drawn — the same rule as the sidebar.
    if (sessionLoading) return null;

    if (!can('bookings.view')) {
        return (
            <div className="space-y-6 p-8">
                <h1 className="text-xl font-semibold">Golf</h1>
                <p className="text-sm text-muted-foreground">This account may not read golf courses.</p>
            </div>
        );
    }

    const submitSearch = (e: React.FormEvent) => {
        e.preventDefault();
        setQuery(draft.trim());
        setPage(1);
        setOpenId(null);   // the open course may not be on the new first page
    };

    const status = isError && error instanceof ApiError ? error.status : null;
    const totalPages = data ? Math.max(1, data.totalPages) : 1;
    const current = data?.page ?? page;
    const open = data?.data.find(c => c.id === openId) ?? null;

    return (
        <div className="space-y-6 p-8">
            <header className="space-y-1">
                <h1 className="text-xl font-semibold">Golf</h1>
                <p className="text-sm text-muted-foreground">
                    Courses, their schedules and their extras. <span className="font-medium">Read-only</span> —
                    nothing here publishes a course or answers a booking.
                </p>
            </header>

            <form onSubmit={submitSearch} className="flex flex-wrap items-end gap-2">
                <div className="flex flex-col gap-1">
                    <label htmlFor="q" className="text-xs text-muted-foreground">Search</label>
                    <input
                        id="q"
                        type="search"
                        value={draft}
                        onChange={e => setDraft(e.target.value)}
                        placeholder="Course, city or country"
                        className={`${FIELD} w-64`}
                    />
                </div>

                <div className="flex flex-col gap-1">
                    <label htmlFor="pageSize" className="text-xs text-muted-foreground">Per page</label>
                    <select
                        id="pageSize"
                        value={pageSize}
                        onChange={e => { setPageSize(Number(e.target.value)); setPage(1); setOpenId(null); }}
                        className={`${FIELD} w-24`}
                    >
                        {PAGE_SIZES.map(n => <option key={n} value={n}>{n}</option>)}
                    </select>
                </div>

                <Button type="submit" size="sm" variant="secondary">Search</Button>
                {query && (
                    <Button type="button" size="sm" variant="ghost"
                            onClick={() => { setDraft(''); setQuery(''); setPage(1); setOpenId(null); }}>
                        Clear
                    </Button>
                )}
            </form>

            {/* There is deliberately no status filter: the endpoint's WHERE matches only name,
                city and country, so a draft/published control would filter the rows on screen
                and silently ignore the rest of the catalogue. */}

            {isPending && <CoursesTableSkeleton />}

            {isError && (
                <p className="text-sm text-destructive">
                    {status === 401
                        ? 'Your session is not recognised — sign in again.'
                        : status === 403
                            ? 'This account may not read golf courses — the API refused the request.'
                            : 'The courses could not be read.'}
                </p>
            )}

            {data && (
                <section className="space-y-3" aria-busy={isFetching}>
                    {data.data.length === 0 ? (
                        <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
                            {query ? `No course matches “${query}”.` : 'No golf courses yet.'}
                        </p>
                    ) : (
                        <>
                            <CoursesTable
                                rows={data.data}
                                selectedId={openId}
                                onSelect={id => setOpenId(c => (c === id ? null : id))}
                            />

                            <footer className="flex flex-wrap items-center justify-between gap-4 text-sm text-muted-foreground">
                                <span>
                                    Page {current} of {totalPages}
                                    {' · '}{data.total.toLocaleString()} course{data.total === 1 ? '' : 's'}
                                    {isFetching && ' · updating…'}
                                </span>
                                <span className="flex gap-2">
                                    <Button size="sm" variant="outline" disabled={current <= 1 || isFetching}
                                            onClick={() => { setPage(p => Math.max(1, p - 1)); setOpenId(null); }}>
                                        Previous
                                    </Button>
                                    <Button size="sm" variant="outline" disabled={current >= totalPages || isFetching}
                                            onClick={() => { setPage(p => p + 1); setOpenId(null); }}>
                                        Next
                                    </Button>
                                </span>
                            </footer>
                        </>
                    )}
                </section>
            )}

            {open && <CourseDetail course={open} onClose={() => setOpenId(null)} />}
        </div>
    );
}
