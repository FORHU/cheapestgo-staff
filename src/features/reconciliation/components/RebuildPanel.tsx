'use client';

import { useEffect, useState } from 'react';

import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { useTypedConfirmation } from '@/shared/components/TypedConfirmation';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { Textarea } from '@/shared/components/ui/textarea';
import { ApiError } from '@/shared/lib/http';
import { cn } from '@/shared/lib/utils';
import { useRebuildBooking, useRebuildDraft } from '@/features/reconciliation/hooks/queries';
import { when } from '@/features/reconciliation/lib/format';
import type { RebuildFields, RebuildProvenance, RebuildStatus } from '@/features/reconciliation/types';

/**
 * Writing the booking a guest paid for.
 *
 * Deliberately not one click. Money, customer and reference are shown and never editable —
 * those are the charge's and not a matter of opinion — while the stay itself is pre-filled and
 * editable, because the only authority on what was actually reserved is the supplier's own
 * dashboard and a person has to go and look.
 */

const SOURCE: Record<RebuildProvenance, { label: string; variant: 'default' | 'secondary' | 'outline'; tone?: string }> = {
    attempt: { label: 'from the attempt', variant: 'secondary' },
    stripe:  { label: 'from Stripe', variant: 'outline' },
    // The one that needs a human, so it is the one that does not blend in.
    missing: { label: 'not recorded — fill in', variant: 'default', tone: 'bg-destructive text-destructive-foreground' },
};

const FIELDS: Array<{ key: keyof RebuildFields; label: string; type?: string }> = [
    { key: 'propertyName',      label: 'Property' },
    { key: 'roomName',          label: 'Room' },
    { key: 'checkIn',           label: 'Check-in', type: 'date' },
    { key: 'checkOut',          label: 'Check-out', type: 'date' },
    { key: 'adults',            label: 'Adults', type: 'number' },
    { key: 'children',          label: 'Children', type: 'number' },
    { key: 'holderFirstName',   label: 'Holder first name' },
    { key: 'holderLastName',    label: 'Holder last name' },
    { key: 'holderEmail',       label: 'Holder email', type: 'email' },
    { key: 'supplierReference', label: 'Supplier reference' },
];

const FIELD =
    'h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

export function RebuildPanel({ paymentIntentId, onClose, onDone }: {
    paymentIntentId: string;
    onClose: () => void;
    onDone: (bookingReference: string) => void;
}) {
    const { data, isPending, isError, error } = useRebuildDraft(paymentIntentId);
    const rebuild = useRebuildBooking();
    const { confirm, dialog } = useTypedConfirmation();
    const draft = data?.draft;

    const [fields, setFields] = useState<RebuildFields | null>(null);
    const [status, setStatus] = useState<RebuildStatus>('confirmed');
    const [reason, setReason] = useState('');

    // Seeded from the draft once it arrives, and re-seeded if another payment is opened — an
    // edit in progress must never be carried onto a different charge.
    useEffect(() => {
        if (!draft) return;
        setFields(draft.fields);
        setStatus(draft.suggestedStatus);
        setReason('');
    }, [draft]);

    const set = (key: keyof RebuildFields, value: string) =>
        setFields(f => (f ? { ...f, [key]: key === 'adults' || key === 'children' ? Number(value) : value } : f));

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!fields || !draft || rebuild.isPending) return;
        const body = { ...fields, status, reason: reason.trim() };
        confirm({
            title: 'Record booking', phrase: 'REBUILD',
            consequence: 'This records the reviewed stay against the existing payment.',
            details: { Payment: paymentIntentId, Booking: draft.bookingReference, Status: status, 'Audit reason': body.reason },
            onConfirm: () => rebuild.mutate({ paymentIntentId, body }, { onSuccess: () => onDone(draft.bookingReference) }),
        });
    };

    const refused = isError && error instanceof ApiError && (error.status === 401 || error.status === 403);

    return (
        <section className="space-y-5 rounded-lg border p-6" aria-label={`Rebuild booking for ${paymentIntentId}`}>
            <header className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                    <h2 className="text-sm font-semibold">Rebuild booking</h2>
                    <p className="font-mono text-xs text-muted-foreground">{paymentIntentId}</p>
                </div>
                <Button size="sm" variant="ghost" onClick={onClose}>Close</Button>
            </header>

            {isPending && (
                <div className="space-y-2">
                    {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
                </div>
            )}

            {isError && (
                <p className="text-sm text-destructive">
                    {refused
                        ? 'This account may not rebuild a booking — the API refused the request.'
                        : 'The rebuild could not be prepared.'}
                </p>
            )}

            {draft && fields && (
                <form onSubmit={submit} className="space-y-5">
                    <div className="rounded-md border border-destructive/40 bg-destructive/5 p-4 text-sm">
                        <p className="font-medium text-destructive">Check the supplier first.</p>
                        <p className="mt-1 text-muted-foreground">
                            This writes the booking the guest paid for. Confirm the stay in the supplier&apos;s
                            dashboard and correct anything that differs before you submit.
                        </p>
                        {!draft.hasCancellationTerms && (
                            <p className="mt-2 text-muted-foreground">
                                No cancellation terms were recorded, so this booking will be non-refundable and a
                                cancellation will go to support.
                            </p>
                        )}
                    </div>

                    {/* The charge's own facts. Shown because the stay has to be checked against
                        them, read-only because they are not ours to restate. */}
                    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                        <dt className="text-muted-foreground">Reference</dt>
                        <dd className="font-medium">{draft.bookingReference}</dd>
                        <dt className="text-muted-foreground">Charged</dt>
                        <dd className="tabular-nums">{draft.amount} {draft.currency}</dd>
                        <dt className="text-muted-foreground">Paid</dt>
                        <dd>{when(draft.paidAt)}</dd>
                        {Number(draft.amountRefunded) > 0 && (
                            <>
                                <dt className="text-muted-foreground">Refunded</dt>
                                <dd className="tabular-nums">{draft.amountRefunded} {draft.currency}</dd>
                            </>
                        )}
                        <dt className="text-muted-foreground">Attempt</dt>
                        <dd>{draft.attempt?.status ?? 'none recorded'}</dd>
                    </dl>

                    <div className="grid gap-3 sm:grid-cols-2">
                        {FIELDS.map(({ key, label, type }) => (
                            <div key={key} className="flex flex-col gap-1">
                                <label htmlFor={`rebuild-${key}`} className="flex items-center justify-between gap-2">
                                    <span className="text-xs text-muted-foreground">{label}</span>
                                    <Badge
                                        variant={SOURCE[draft.provenance[key]].variant}
                                        className={cn('font-normal', SOURCE[draft.provenance[key]].tone)}
                                    >
                                        {SOURCE[draft.provenance[key]].label}
                                    </Badge>
                                </label>
                                <input
                                    id={`rebuild-${key}`}
                                    type={type ?? 'text'}
                                    value={String(fields[key] ?? '')}
                                    min={type === 'number' ? (key === 'adults' ? 1 : 0) : undefined}
                                    // Everything but the supplier reference: api-v2 defaults that to
                                    // empty, and a charge with no attempt row genuinely has none.
                                    required={key !== 'supplierReference'}
                                    onChange={e => set(key, e.target.value)}
                                    className={FIELD}
                                />
                            </div>
                        ))}
                    </div>

                    <div className="flex flex-col gap-1">
                        <label htmlFor="rebuild-status" className="text-xs text-muted-foreground">Record it as</label>
                        <select
                            id="rebuild-status"
                            value={status}
                            onChange={e => setStatus(e.target.value as RebuildStatus)}
                            className={`${FIELD} sm:w-96`}
                        >
                            <option value="confirmed">Confirmed — the guest holds the stay</option>
                            <option value="refunded">Refunded — cancelled and the money returned</option>
                            <option value="cancelled">Cancelled</option>
                        </select>
                    </div>

                    <div className="flex flex-col gap-1">
                        <label htmlFor="rebuild-reason" className="text-xs text-muted-foreground">
                            Why (kept in the audit log and on the booking)
                        </label>
                        <Textarea
                            id="rebuild-reason"
                            value={reason}
                            onChange={e => setReason(e.target.value)}
                            // api-v2 asks for a sentence, so the form asks for one too rather than
                            // letting a 400 teach it.
                            minLength={10}
                            required
                            rows={3}
                            placeholder="e.g. Supplier dashboard shows the stay confirmed under ref 31489968."
                        />
                    </div>

                    {rebuild.isError && (
                        <p role="alert" className="text-sm text-destructive">
                            {rebuild.error instanceof ApiError && rebuild.error.status === 403
                                ? 'This account may not rebuild a booking — the API refused the request.'
                                : rebuild.error instanceof Error
                                    ? rebuild.error.message
                                    : 'The booking could not be recorded.'}
                        </p>
                    )}

                    <Button type="submit" size="sm" disabled={rebuild.isPending}>
                        {rebuild.isPending ? 'Recording…' : 'Record booking'}
                    </Button>
                </form>
            )}
            {dialog}
        </section>
    );
}
