'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/shared/components/ui/button';
import { useTypedConfirmation } from '@/shared/components/TypedConfirmation';
import { useSession } from '@/shared/auth/useSession';
import { http } from '@/shared/lib/http';

const queues = {
    requested: 'Awaiting approval',
    approved: 'Ready to execute',
    processing: 'Processing',
    pending: 'Pending at Stripe',
    failed: 'Failed',
    complete: 'Complete',
};
type Status = keyof typeof queues;
type Refund = {
    id: string;
    bookingReference: string;
    amount: string;
    currency: string;
    reason: string;
    status: Status;
    attempt: number;
    providerReference: string | null;
    failureReason: string | null;
};

const refundActions = {
    requested: ['Approve refund', 'Approval allows this refund to proceed to execution.'],
    approved: ['Execute refund', 'This submits the approved refund to Stripe.'],
    failed: ['Retry refund', 'This starts another attempt to return the money.'],
    processing: ['Check attempt', 'Checking this processing attempt can resume the refund at Stripe.'],
    pending: ['Check attempt', 'This checks the refund with Stripe and updates its recorded status.'],
} as const;

function RefundAction({ row, busy, onConfirm }: { row: Refund; busy: boolean; onConfirm: () => void }) {
    const { confirm, dialog } = useTypedConfirmation();
    if (row.status === 'complete' || !Object.hasOwn(refundActions, row.status)) return null;
    const [title, consequence] = refundActions[row.status];
    return <>
        <Button size="sm" disabled={busy} onClick={() => confirm({
            title, consequence, phrase: row.status === 'requested' ? 'APPROVE' : 'REFUND',
            details: { Booking: row.bookingReference, Amount: `${row.currency} ${row.amount}`, Status: queues[row.status], Reason: row.reason },
            onConfirm,
        })}>{title}</Button>
        {dialog}
    </>;
}

export default function RefundsPage() {
    const { can, loading } = useSession();
    const [status, setStatus] = useState<Status>('requested');
    const [page, setPage] = useState(1);
    const client = useQueryClient();
    const mayApprove = can('payments.refund.approve');
    const mayExecute = can('payments.refund.execute');
    const queue = useQuery({
        queryKey: ['refunds', status, page],
        enabled: mayApprove,
        queryFn: () => http.get<{ items: Refund[]; hasMore: boolean }>(`/admin/refunds?status=${status}&page=${page}`),
    });
    const action = useMutation({
        mutationFn: ({ row, step }: { row: Refund; step: 'approve' | 'execute' }) =>
            http.post<Refund>(`/admin/refunds/${row.id}/${step}`, step === 'execute' ? { attempt: row.attempt } : {}),
        onSuccess: () => {
            void client.invalidateQueries({ queryKey: ['refunds'] });
        },
    });
    if (loading) return null;
    if (!mayApprove)
        return (
            <div className="console-page">
                <h1 className="page-title">Refunds</h1>
                <p>This account cannot access the refund queue.</p>
            </div>
        );
    return (
        <div className="console-page space-y-4">
            <h1 className="page-title">Refunds</h1>
            <div className="flex flex-wrap items-center gap-3">
                <label className="text-sm">
                    Refund status{' '}
                    <select
                        className="rounded-md border bg-background p-2"
                        value={status}
                        onChange={(e) => {
                            setStatus(e.target.value as Status);
                            setPage(1);
                            action.reset();
                        }}
                    >
                        {Object.entries(queues).map(([value, label]) => (
                            <option key={value} value={value}>
                                {label}
                            </option>
                        ))}
                    </select>
                </label>
                <Button size="sm" variant="outline" disabled={queue.isFetching} onClick={() => queue.refetch()}>
                    Refresh
                </Button>
            </div>
            {queue.isPending && <p role="status">Loading refunds…</p>}
            {queue.isError && <p role="alert">{queue.error.message}</p>}
            {action.isError && (
                <p role="alert" className="text-destructive">
                    {action.error.message}
                </p>
            )}
            {action.isSuccess && (
                <p role="status">
                    {action.data.bookingReference} · {queues[action.data.status]}
                </p>
            )}
            {queue.data?.items.length === 0 && <p>No refunds in this queue.</p>}
            <ul className="divide-y">
                {queue.data?.items.map((row) => (
                    <li key={row.id} className="space-y-2 py-3">
                        <p className="font-semibold">
                            {row.bookingReference} · {row.currency} {row.amount}
                        </p>
                        <p>{row.reason}</p>
                        {row.providerReference && <p className="font-mono text-sm">{row.providerReference}</p>}
                        {row.failureReason && <p>{row.failureReason}</p>}
                        {(row.status === 'requested' || mayExecute && row.status !== 'complete') && (
                            <RefundAction key={`${row.status}-${row.attempt}`} row={row} busy={action.isPending}
                                onConfirm={() => action.mutate({ row, step: row.status === 'requested' ? 'approve' : 'execute' })} />
                        )}
                    </li>
                ))}
            </ul>
            {(page > 1 || queue.data?.hasMore) && (
                <div className="flex items-center gap-3">
                    <Button size="sm" variant="outline" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
                        Previous
                    </Button>
                    <span>Page {page}</span>
                    <Button
                        size="sm"
                        variant="outline"
                        disabled={!queue.data?.hasMore}
                        onClick={() => setPage((p) => p + 1)}
                    >
                        Next
                    </Button>
                </div>
            )}
        </div>
    );
}
