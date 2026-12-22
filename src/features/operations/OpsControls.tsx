'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { Button } from '@/shared/components/ui/button';
import { useTypedConfirmation } from '@/shared/components/TypedConfirmation';
import { useSession } from '@/shared/auth/useSession';
import { ApiError, http } from '@/shared/lib/http';

const failure = (e: unknown) => (e instanceof ApiError ? e.message : 'The request did not complete. Try again.');

/** The job name in an endpoint such as `/api/v2/cron/hotel-reconciliation`. */
export const jobName = (endpoint: string) => endpoint.split('?')[0].split('/').filter(Boolean).pop() ?? endpoint;

/**
 * Run one scheduled job now. Only jobs the API allows are offered; the job runs through its own
 * checks exactly as the scheduler runs it, and the run is recorded in the audit log.
 */
export function RunJobNow({ name }: { name: string }) {
    const client = useQueryClient();
    const { confirm, dialog } = useTypedConfirmation();
    const run = useMutation({
        mutationFn: () => http.post<{ success: boolean; ms: number }>('/admin/run-cron', { cron: name }),
        onSettled: () => client.invalidateQueries({ queryKey: ['operations'] }),
    });
    return (
        <span className="inline-flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" disabled={run.isPending} onClick={() => confirm({
                title: 'Run job now', phrase: name,
                consequence: 'The job runs once now, as the scheduler would run it. Its next scheduled run is not affected.',
                details: { Job: name }, onConfirm: () => run.mutate(),
            })}>{run.isPending ? 'Running…' : 'Run now'}</Button>
            {run.isSuccess && <span role="status" className="text-xs">Finished in {Math.round(run.data.ms / 100) / 10}s</span>}
            {run.isError && <span role="alert" className="text-xs text-destructive">{failure(run.error)}</span>}
            {dialog}
        </span>
    );
}

/**
 * Run the stays supplier check now. The same check the scheduler runs: it can switch stays
 * maintenance on or off, so the result says where that left it.
 */
export function SupplierCheckNow() {
    const { can } = useSession();
    const client = useQueryClient();
    const check = useMutation({
        mutationFn: () => http.get<{ status: string; maintenance: boolean }>('/admin/supplier-health', undefined, 'no-store'),
        onSettled: () => client.invalidateQueries({ queryKey: ['operations'] }),
    });
    if (!can('suppliers.manage')) return null;
    return (
        <div className="flex flex-wrap items-center gap-3">
            <Button size="sm" variant="outline" disabled={check.isPending} onClick={() => check.mutate()}>
                {check.isPending ? 'Checking…' : 'Check the stays supplier now'}
            </Button>
            {check.isSuccess && <p role="status" className="text-sm">
                Supplier is {check.data.status}. Stays maintenance is {check.data.maintenance ? 'on' : 'off'}.
            </p>}
            {check.isError && <p role="alert" className="text-sm text-destructive">{failure(check.error)}</p>}
        </div>
    );
}

/** Acknowledge (someone is on it) or resolve an incident by hand. Both take an optional note. */
export function IncidentActions({ id, status }: { id: string; status: string }) {
    const client = useQueryClient();
    const [note, setNote] = useState('');
    const act = useMutation({
        mutationFn: (step: 'acknowledge' | 'resolve') =>
            http.post(`/admin/monitoring/incidents/${encodeURIComponent(id)}/${step}`, note.trim() ? { note: note.trim() } : {}),
        onSuccess: () => { setNote(''); return client.invalidateQueries({ queryKey: ['monitoring'] }); },
    });
    return (
        <span className="flex flex-wrap items-center gap-2">
            <input aria-label="Incident note" className="staff-field h-8 w-36 text-xs" maxLength={500} placeholder="Note"
                value={note} onChange={e => setNote(e.target.value)} />
            {status !== 'acknowledged' && <Button size="sm" variant="outline" disabled={act.isPending} onClick={() => act.mutate('acknowledge')}>Acknowledge</Button>}
            <Button size="sm" variant="outline" disabled={act.isPending} onClick={() => act.mutate('resolve')}>Resolve</Button>
            {act.isError && <span role="alert" className="text-xs text-destructive">{failure(act.error)}</span>}
        </span>
    );
}
