'use client';

import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/shared/components/ui/button';
import { useSession } from '@/shared/auth/useSession';
import { auditExportUrl, fetchAuditLog, PAGE_SIZE } from '@/features/audit/api/audit.api';
import { AuditTable, AuditTableSkeleton } from '@/features/audit/components/AuditTable';
import { KNOWN_ACTIONS, type AuditFilters } from '@/features/audit/types';

const empty: AuditFilters = { staff: '', action: '', resource: '', from: '', to: '' };

export default function AuditPage() {
    const { loading, can, user } = useSession();
    if (loading) return null;
    if (!user || !can('audit_logs.view'))
        return <p className="console-page">This account cannot view the audit log.</p>;
    return <AuditViewer key={user.id} userId={user.id} />;
}

function AuditViewer({ userId }: { userId: string }) {
    const [draft, setDraft] = useState(empty);
    const [filters, setFilters] = useState(empty);
    const [page, setPage] = useState(1);
    const result = useQuery({
        queryKey: ['audit', userId, filters, page],
        queryFn: ({ signal }) => fetchAuditLog(filters, page, signal),
        gcTime: 0,
        retry: false,
    });
    const fields = (key: keyof AuditFilters) => ({
        value: draft[key],
        onChange: (e: React.ChangeEvent<HTMLInputElement>) => setDraft({ ...draft, [key]: e.target.value }),
        className: 'staff-field w-full',
    });
    function apply(event: FormEvent) {
        event.preventDefault();
        setFilters(draft);
        setPage(1);
    }
    const dirty = (Object.keys(draft) as (keyof AuditFilters)[]).some((key) => draft[key] !== filters[key]);
    const canExport = filters.from && filters.to && !dirty && result.isSuccess;
    const pages = Math.max(1, Math.ceil((result.data?.total ?? 0) / PAGE_SIZE));

    return (
        <div className="console-page">
            <h1>Audit log</h1>
            <form aria-label="Audit filters" onSubmit={apply} className="surface space-y-4 p-4">
                <div className="grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-5 [&_label]:grid [&_label]:gap-1.5 [&_label]:text-xs [&_label]:font-medium [&_label]:text-muted-foreground">
                    <label>
                        <span>Staff email or ID</span>
                        <input {...fields('staff')} type="search" maxLength={200} />
                    </label>
                    <label>
                        <span>Action</span>
                        <input {...fields('action')} list="audit-actions" maxLength={80} placeholder="All actions" />
                    </label>
                    <datalist id="audit-actions">
                        {KNOWN_ACTIONS.map((action) => (
                            <option key={action} value={action} />
                        ))}
                    </datalist>
                    <label>
                        <span>Resource ID</span>
                        <input {...fields('resource')} type="search" maxLength={120} />
                    </label>
                    <label>
                        <span>From (UTC)</span>
                        <input {...fields('from')} type="date" max={draft.to || undefined} />
                    </label>
                    <label>
                        <span>Through (UTC)</span>
                        <input {...fields('to')} type="date" min={draft.from || undefined} />
                    </label>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <Button type="submit">Apply filters</Button>
                    <Button
                        type="button"
                        variant="ghost"
                        onClick={() => {
                            setDraft(empty);
                            setFilters(empty);
                            setPage(1);
                        }}
                    >
                        Clear filters
                    </Button>
                    {canExport ? (
                        <Button asChild variant="outline">
                            <a href={auditExportUrl(filters)}>Export JSON</a>
                        </Button>
                    ) : (
                        <Button type="button" variant="outline" disabled>
                            Export JSON
                        </Button>
                    )}
                    {(!filters.from || !filters.to || dirty) && (
                        <span className="text-xs text-muted-foreground">Apply a start and end date to export.</span>
                    )}
                </div>
            </form>
            {result.isPending && (
                <div role="status" aria-label="Loading records">
                    <AuditTableSkeleton />
                </div>
            )}
            {result.isError && (
                <div role="alert" className="flex items-center gap-3">
                    {result.error.message}
                    <Button variant="outline" onClick={() => result.refetch()}>
                        Retry
                    </Button>
                </div>
            )}
            {result.isSuccess && (
                <>
                    <p role="status" className="text-sm text-muted-foreground">
                        {result.data.total === 0
                            ? 'No records match these filters.'
                            : `${result.data.total.toLocaleString()} ${result.data.total === 1 ? 'record' : 'records'}`}
                    </p>
                    {result.data.items.length > 0 && <AuditTable rows={result.data.items} />}
                    {pages > 1 && (
                        <nav aria-label="Audit pages" className="flex items-center gap-3 text-sm">
                            <Button variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                                Previous
                            </Button>
                            <span>
                                Page {page} of {pages}
                            </span>
                            <Button variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>
                                Next
                            </Button>
                        </nav>
                    )}
                </>
            )}
        </div>
    );
}
