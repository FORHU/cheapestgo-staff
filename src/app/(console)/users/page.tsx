'use client';

import { useMemo, useState } from 'react';
import { RefreshCw, UserPlus } from 'lucide-react';

import { useSession } from '@/shared/auth/useSession';
import { ApiError } from '@/shared/lib/http';
import { Button } from '@/shared/components/ui/button';
import { useStaff } from '@/features/staff/hooks/queries';
import { StaffTable, StaffTableSkeleton } from '@/features/staff/components/StaffTable';
import { InviteStaff } from '@/features/staff/components/InviteStaff';
import { MemberAccess } from '@/features/staff/components/MemberAccess';
import { availableStaffRoles, roleName, type StaffScope, type StaffStatus } from '@/features/staff/types';

/**
 * Who works here (#115).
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
    { id: 'banned', label: 'Suspended' },
];

const FIELD =
    'h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

export default function StaffPage() {
    const { can, user, loading: sessionLoading } = useSession();
    // The staging API also requires the administrator role on both admin routers.
    const administrator = user?.role === 'admin' && can('staff.view');
    const directory = administrator && can('users.view');
    const canInvite = administrator && can('staff.invite');
    const [memberId, setMemberId] = useState<string | null>(null);
    const [inviting, setInviting] = useState(false);

    const [search, setSearch] = useState('');
    const [scope, setScope] = useState<StaffScope>('staff');
    const [status, setStatus] = useState<StaffStatus>('any');
    const [page, setPage] = useState(1);

    const needle = search.trim().toLowerCase();
    const email = needle.includes('@') ? needle : undefined;
    const recent = useStaff(directory);
    const lookup = useStaff(directory && !!email, email);
    const { data, isPending, isFetching, isError, error, refetch } = email ? lookup : recent;
    const knownMembers = useMemo(() => [
        ...(recent.data?.users ?? []),
        ...(email ? lookup.data?.users ?? [] : []),
    ], [recent.data, email, lookup.data]);

    const scopes = useMemo(() => {
        const roles = new Set(knownMembers.map(u => u.role));
        if (scope !== 'all' && scope !== 'staff') roles.add(scope);
        roles.delete('user');
        return [
            { id: 'staff' as StaffScope, label: 'Staff only' },
            ...[...roles].sort().map(r => ({ id: r as StaffScope, label: roleName(r) })),
            { id: 'all' as StaffScope, label: 'All accounts (incl. customers)' },
        ];
    }, [knownMembers, scope]);

    const matches = useMemo(() => {
        const all = data?.users ?? [];
        if (email) return all.filter(u => u.email.toLowerCase() === email);
        if (!needle) return all;
        return all.filter(u => u.fullName.toLowerCase().includes(needle) || u.email.toLowerCase().includes(needle));
    }, [data, needle, email]);
    const shown = useMemo(() => matches.filter(u => {
        if (scope === 'staff' && u.role === 'user') return false;
        if (scope !== 'staff' && scope !== 'all' && u.role !== scope) return false;
        if (status === 'active' && u.isBanned) return false;
        if (status === 'banned' && !u.isBanned) return false;
        return true;
    }), [matches, scope, status]);

    // Nothing is drawn until it is known what may be drawn — the same rule as the sidebar.
    if (sessionLoading) return null;

    if (!administrator || (!directory && !canInvite)) {
        return (
            <div className="console-page">
                <h1 className="page-title">Staff</h1>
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
    const member = directory && data?.users.find(u => u.id === memberId);
    const roles = availableStaffRoles(user.permissions, knownMembers);
    if (member && !isError) return <MemberAccess key={member.id} member={member} roles={roles} onBack={() => setMemberId(null)} />;

    let emptyMessage = 'No account matches this search.';
    if (email && matches.length) emptyMessage = 'An account with this email exists outside the selected filters.';
    if (!needle && !data?.users.length) emptyMessage = 'No accounts returned.';
    else if (!needle && scope === 'staff' && status === 'any') emptyMessage = 'No staff accounts — every account returned holds the customer role.';

    return (
        <div className="console-page">
            <header className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="page-title">Staff directory</h1>
                {canInvite && !inviting && <Button onClick={() => setInviting(true)}><UserPlus /> Invite staff</Button>}
            </header>
            {canInvite && inviting && <InviteStaff roles={roles} onClose={() => setInviting(false)} />}
            {directory && <>
            <div className="flex flex-wrap items-end gap-3">
                <div className="flex flex-col gap-1">
                    <label htmlFor="q" className="text-xs text-muted-foreground">Search</label>
                    <input
                        id="q"
                        type="search"
                        value={search}
                        onChange={e => { setSearch(e.target.value); setPage(1); }}
                        placeholder="Name or exact email"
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
                <Button size="sm" variant="ghost" className="sm:ml-auto" disabled={isFetching} onClick={() => refetch()}>
                    <RefreshCw aria-hidden />{isFetching ? 'Refreshing…' : 'Refresh directory'}
                </Button>
            </div>

            {isPending && <StaffTableSkeleton />}

            {isError && (
                <p role="alert" className="text-sm text-destructive">
                    {refused
                        ? 'This account may not read staff — the API refused the request.'
                        : 'The staff list could not be read.'}
                    {!refused && <Button variant="ghost" size="sm" onClick={() => refetch()}>Retry</Button>}
                </p>
            )}

            {data && !isError && (
                <section className="space-y-3">
                    {shown.length === 0 ? (
                        <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
                            {emptyMessage}
                        </p>
                    ) : (
                        <>
                            <StaffTable rows={rows} onSelect={id => { setMemberId(id); setInviting(false); }} />

                            {!email && <footer className="flex flex-wrap items-center justify-between gap-4 text-sm text-muted-foreground">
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
                            </footer>}
                        </>
                    )}

                    {!email && data.total >= API_ROW_LIMIT && (
                        <p className="text-xs text-muted-foreground">
                            The API returns at most {API_ROW_LIMIT} accounts per request, and that limit
                            has been reached — accounts beyond it are not on this screen.
                        </p>
                    )}
                </section>
            )}
            </>}
        </div>
    );
}
