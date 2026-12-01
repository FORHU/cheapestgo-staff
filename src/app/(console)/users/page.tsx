'use client';

import { useMemo, useState } from 'react';

import { useSession } from '@/shared/auth/useSession';
import { ApiError } from '@/shared/lib/http';
import { Button } from '@/shared/components/ui/button';
import { useStaff } from '@/features/staff/hooks/queries';
import { StaffTable, StaffTableSkeleton } from '@/features/staff/components/StaffTable';
import type { StaffScope, StaffStatus } from '@/features/staff/types';

/**
 * Who works here (#115).
 *
 * Read-only. `POST /admin/users/:id/ban`, `/unban` and `/promote` all exist, and none is wired:
 * changing what a colleague may do is an action with real consequences, and `/promote` in
 * particular is the subject of an open question about who may grant what (#122, #135). It
 * belongs behind its own ticket, not beside a list somebody is reading.
 *
 * The list is narrowed to staff on the client because `GET /admin/users` returns every account
 * — customers included — and offers no role parameter. The scope control says so out loud, and
 * "All accounts" is always available so nothing is hidden irrecoverably.
 *
 * Row order is the API's own (`created_at DESC`, newest first), which is already the sensible
 * reading order, so there is no sort control inventing another one.
 */
const PAGE_SIZE = 25;

/** The endpoint's own `LIMIT 500`. Reached, and the list is incomplete — so the screen says so. */
const API_ROW_LIMIT = 500;

const STATUSES: { id: StaffStatus; label: string }[] = [
    { id: 'any', label: 'Any status' },
    { id: 'active', label: 'Active' },
    { id: 'banned', label: 'Banned' },
];

const FIELD =
    'h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

export default function StaffPage() {
    const { can, loading: sessionLoading } = useSession();

    const [search, setSearch] = useState('');
    const [scope, setScope] = useState<StaffScope>('staff');
    const [status, setStatus] = useState<StaffStatus>('any');
    const [page, setPage] = useState(1);

    const { data, isPending, isError, error } = useStaff(can('staff.view'));

    /** Built from the roles actually returned, so the control never offers an empty filter. */
    const scopes = useMemo(() => {
        const roles = [...new Set((data?.users ?? []).map(u => u.role))]
            .filter(r => r !== 'user')
            .sort();
        return [
            { id: 'staff' as StaffScope, label: 'Staff only' },
            ...roles.map(r => ({ id: r as StaffScope, label: r })),
            { id: 'all' as StaffScope, label: 'All accounts (incl. customers)' },
        ];
    }, [data]);

    const shown = useMemo(() => {
        const all = data?.users ?? [];
        const needle = search.trim().toLowerCase();

        return all.filter(u => {
            if (scope === 'staff' && u.role === 'user') return false;
            if (scope !== 'staff' && scope !== 'all' && u.role !== scope) return false;
            if (status === 'active' && u.isBanned) return false;
            if (status === 'banned' && !u.isBanned) return false;
            if (!needle) return true;
            return u.fullName.toLowerCase().includes(needle) || u.email.toLowerCase().includes(needle);
        });
    }, [data, search, scope, status]);

    // Nothing is drawn until it is known what may be drawn — the same rule as the sidebar.
    if (sessionLoading) return null;

    if (!can('staff.view')) {
        return (
            <div className="space-y-6 p-8">
                <h1 className="text-xl font-semibold">Staff</h1>
                <p className="text-sm text-muted-foreground">This account may not read staff.</p>
            </div>
        );
    }

    const refused = isError && error instanceof ApiError && (error.status === 401 || error.status === 403);
    const totalPages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
    // Clamped rather than reset in an effect: narrowing can strand the reader on a page that no
    // longer exists, and recomputing is cheaper than an effect chasing it.
    const current = Math.min(page, totalPages);
    const rows = shown.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

    return (
        <div className="space-y-6 p-8">
            <header className="space-y-1">
                <h1 className="text-xl font-semibold">Staff</h1>
                <p className="text-sm text-muted-foreground">Who works here, and the role they hold.</p>
            </header>

            <div className="flex flex-wrap items-end gap-2">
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
                    <label htmlFor="scope" className="text-xs text-muted-foreground">Show</label>
                    <select
                        id="scope"
                        value={scope}
                        onChange={e => { setScope(e.target.value); setPage(1); }}
                        className={`${FIELD} w-56`}
                    >
                        {scopes.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                    </select>
                </div>

                <div className="flex flex-col gap-1">
                    <label htmlFor="status" className="text-xs text-muted-foreground">Status</label>
                    <select
                        id="status"
                        value={status}
                        onChange={e => { setStatus(e.target.value as StaffStatus); setPage(1); }}
                        className={`${FIELD} w-36`}
                    >
                        {STATUSES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                    </select>
                </div>

                {(search || scope !== 'staff' || status !== 'any') && (
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => { setSearch(''); setScope('staff'); setStatus('any'); setPage(1); }}
                    >
                        Clear
                    </Button>
                )}
            </div>

            {isPending && <StaffTableSkeleton />}

            {/* A refusal is its own answer, not an outage. api-v2 still guards `/admin` on the
                `admin` role literal alone — #106 is unmerged — so somebody holding `staff.view`
                without that role lands here. */}
            {isError && (
                <p className="text-sm text-destructive">
                    {refused
                        ? 'This account may not read staff — the API refused the request.'
                        : 'The staff list could not be read.'}
                </p>
            )}

            {data && (
                <section className="space-y-3">
                    {shown.length === 0 ? (
                        <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
                            {data.users.length === 0
                                ? 'No accounts returned.'
                                : scope === 'staff' && !search && status === 'any'
                                    ? 'No staff accounts — every account returned holds the customer role.'
                                    : 'No account matches this search.'}
                        </p>
                    ) : (
                        <>
                            <StaffTable rows={rows} />

                            <footer className="flex flex-wrap items-center justify-between gap-4 text-sm text-muted-foreground">
                                <span>
                                    Page {current} of {totalPages}
                                    {' · '}
                                    {/* Both numbers, always: the gap between them is the customer
                                        accounts this endpoint also returns. */}
                                    {shown.length.toLocaleString()} shown of{' '}
                                    {data.users.length.toLocaleString()} accounts returned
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

                    {data.total >= API_ROW_LIMIT && (
                        <p className="text-xs text-muted-foreground">
                            The API returns at most {API_ROW_LIMIT} accounts per request, and that limit
                            has been reached — accounts beyond it are not on this screen.
                        </p>
                    )}
                </section>
            )}
        </div>
    );
}
