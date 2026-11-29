'use client';

import { useState } from 'react';

import { useSession } from '@/shared/auth/useSession';
import { ApiError } from '@/shared/lib/http';
import { Button } from '@/shared/components/ui/button';
import { useAuditLog } from '@/features/audit/hooks/queries';
import { AuditTable, AuditTableSkeleton } from '@/features/audit/components/AuditTable';
import { KNOWN_ACTIONS, UUID_PATTERN } from '@/features/audit/types';

/**
 * Who did what (#12C).
 *
 * Read-only in the strongest sense available: there is no endpoint that writes or amends an
 * audit row from a session, and this feature contains one HTTP call. A record of what was done
 * is worth nothing if the console that displays it can also edit it.
 *
 * Every filter is applied by the server — `action` and `targetId` exact, `adminId` a uuid, `q`
 * across action and admin email — so the counts in the footer are exact rather than a count of
 * what happened to be on screen.
 *
 * `details` is not shown, and not asked for: the endpoint does not select that column.
 */

/** The endpoint's own bounds: default 20, capped at 100. */
const PAGE_SIZES = [10, 20, 50, 100];

const FIELD =
    'h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

const EMPTY = { q: '', action: '', adminId: '', targetId: '' };

export default function AuditPage() {
    const { can, loading: sessionLoading } = useSession();

    const [draft, setDraft] = useState(EMPTY);
    const [applied, setApplied] = useState(EMPTY);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(20);

    const { data, isPending, isFetching, isError, error } =
        useAuditLog({ ...applied, page, pageSize });

    // Nothing is drawn until it is known what may be drawn — the same rule as the sidebar.
    if (sessionLoading) return null;

    if (!can('audit_logs.view')) {
        return (
            <div className="space-y-6 p-8">
                <h1 className="text-xl font-semibold">Audit log</h1>
                <p className="text-sm text-muted-foreground">This account may not read the audit log.</p>
            </div>
        );
    }

    const set = (key: keyof typeof EMPTY) => (value: string) =>
        setDraft(d => ({ ...d, [key]: value }));

    /**
     * A warning, not a block.
     *
     * The endpoint answers an empty page for a non-uuid `adminId` rather than an error, which is
     * correct but indistinguishable from "this admin did nothing". Saying so here is the only
     * place a reader can learn the difference.
     */
    const badAdminId = draft.adminId.trim() !== '' && !UUID_PATTERN.test(draft.adminId.trim());

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        setApplied({
            q: draft.q.trim(),
            action: draft.action.trim(),
            adminId: draft.adminId.trim(),
            targetId: draft.targetId.trim(),
        });
        setPage(1);
    };

    const status = isError && error instanceof ApiError ? error.status : null;
    const filtered = Object.values(applied).some(Boolean);
    const totalPages = data ? Math.max(1, data.totalPages) : 1;
    const current = data?.page ?? page;

    return (
        <div className="space-y-6 p-8">
            <header className="space-y-1">
                <h1 className="text-xl font-semibold">Audit log</h1>
                <p className="text-sm text-muted-foreground">
                    Privileged actions, newest first. <span className="font-medium">Read-only</span> —
                    nothing here changes a record.
                </p>
            </header>

            <form onSubmit={submit} className="space-y-2">
                <div className="flex flex-wrap items-end gap-2">
                    <div className="flex flex-col gap-1">
                        <label htmlFor="q" className="text-xs text-muted-foreground">Search</label>
                        <input id="q" type="search" value={draft.q} onChange={e => set('q')(e.target.value)}
                               placeholder="Action or administrator email" className={`${FIELD} w-60`} />
                    </div>

                    <div className="flex flex-col gap-1">
                        <label htmlFor="action" className="text-xs text-muted-foreground">Action (exact)</label>
                        {/* A datalist, not a select: there is no endpoint reporting the distinct
                            actions, so a closed list would hide any action added after this one
                            was written. Suggestions that can be ignored. */}
                        <input id="action" list="audit-actions" value={draft.action}
                               onChange={e => set('action')(e.target.value)}
                               placeholder="refund_booking" className={`${FIELD} w-56`} />
                        <datalist id="audit-actions">
                            {KNOWN_ACTIONS.map(a => <option key={a} value={a} />)}
                        </datalist>
                    </div>

                    <div className="flex flex-col gap-1">
                        <label htmlFor="adminId" className="text-xs text-muted-foreground">Administrator ID</label>
                        <input id="adminId" value={draft.adminId} onChange={e => set('adminId')(e.target.value)}
                               placeholder="UUID" aria-invalid={badAdminId || undefined}
                               className={`${FIELD} w-64 font-mono text-xs`} />
                    </div>

                    <div className="flex flex-col gap-1">
                        <label htmlFor="targetId" className="text-xs text-muted-foreground">Target ID</label>
                        <input id="targetId" value={draft.targetId} onChange={e => set('targetId')(e.target.value)}
                               placeholder="Booking or payment id" className={`${FIELD} w-52 font-mono text-xs`} />
                    </div>

                    <div className="flex flex-col gap-1">
                        <label htmlFor="pageSize" className="text-xs text-muted-foreground">Per page</label>
                        <select id="pageSize" value={pageSize}
                                onChange={e => { setPageSize(Number(e.target.value)); setPage(1); }}
                                className={`${FIELD} w-20`}>
                            {PAGE_SIZES.map(n => <option key={n} value={n}>{n}</option>)}
                        </select>
                    </div>

                    <Button type="submit" size="sm" variant="secondary">Search</Button>
                    {filtered && (
                        <Button type="button" size="sm" variant="ghost"
                                onClick={() => { setDraft(EMPTY); setApplied(EMPTY); setPage(1); }}>
                            Clear
                        </Button>
                    )}
                </div>

                {badAdminId && (
                    <p className="text-xs text-destructive">
                        An administrator ID must be a full UUID. Anything else matches nothing, which
                        looks the same as an administrator who did nothing.
                    </p>
                )}
            </form>

            {isPending && <AuditTableSkeleton />}

            {isError && (
                <p className="text-sm text-destructive">
                    {status === 401
                        ? 'Your session is not recognised — sign in again.'
                        : status === 403
                            ? 'This account may not read the audit log — the API refused the request.'
                            : 'The audit log could not be read.'}
                </p>
            )}

            {data && (
                <section className="space-y-3" aria-busy={isFetching}>
                    {data.data.length === 0 ? (
                        <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
                            {filtered
                                ? 'No action matches these filters.'
                                : 'Nothing recorded yet. Entries appear as staff take privileged actions.'}
                        </p>
                    ) : (
                        <>
                            <AuditTable rows={data.data} />

                            <footer className="flex flex-wrap items-center justify-between gap-4 text-sm text-muted-foreground">
                                <span>
                                    Page {current} of {totalPages}
                                    {' · '}{data.total.toLocaleString()} entr{data.total === 1 ? 'y' : 'ies'}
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

                    {/* Said plainly, because a log that looks complete and is not is worse than
                        no log: only successful actions are written. A refused attempt — a
                        non-admin turned away, a validation failure — leaves no row at all. */}
                    <p className="text-xs text-muted-foreground">
                        Successful actions only. Attempts that were refused are not recorded.
                    </p>
                </section>
            )}
        </div>
    );
}
