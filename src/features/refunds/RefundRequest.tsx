'use client';

import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/shared/components/ui/button';
import { useSession } from '@/shared/auth/useSession';
import { http } from '@/shared/lib/http';
import type { AdminBooking } from '@/features/bookings/types';

type Props = { booking: AdminBooking; conversationId?: never } | { conversationId: string; booking?: never };
const inputClass = 'block w-full rounded-md border bg-background p-2 text-sm';

export function RefundRequest(props: Props) {
    const [open, setOpen] = useState(false);
    const { can } = useSession();
    if (!can('payments.refund.request')) return null;
    return open ? (
        <RefundForm {...props} close={() => setOpen(false)} />
    ) : (
        <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
            Request refund
        </Button>
    );
}

function RefundForm({ booking, conversationId, close }: Props & { close: () => void }) {
    const { user } = useSession();
    const client = useQueryClient();
    const [reference, setReference] = useState('');
    const [amount, setAmount] = useState('');
    const [currency, setCurrency] = useState(booking?.currency ?? '');
    const [reason, setReason] = useState('');
    const linked = useQuery({
        queryKey: ['support', conversationId, 'linked-bookings'],
        enabled: !!conversationId,
        queryFn: () =>
            http.get<{ data: { linked: { bookingReference: string; known: boolean }[] } }>(
                `/admin/support/conversations/${conversationId}/bookings`,
            ),
    });
    const mutation = useMutation({
        mutationFn: async () => {
            const target = booking ? { source: booking.source, bookingId: booking.id } : { conversationId, reference };
            const body = {
                target,
                amount: amount.trim(),
                currency: currency.trim().toUpperCase(),
                reason: reason.trim(),
            };
            // Preserve the request identity if the response is lost and the form is reopened.
            const digest = await crypto.subtle.digest(
                'SHA-256',
                new TextEncoder().encode(JSON.stringify([user?.id, body])),
            );
            const storageKey = `refund-${Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')}`;
            const requestId = sessionStorage.getItem(storageKey) ?? crypto.randomUUID();
            sessionStorage.setItem(storageKey, requestId);
            await http.post('/admin/refunds', { ...body, requestId });
            sessionStorage.removeItem(storageKey);
        },
        onSuccess: () => {
            void client.invalidateQueries({ queryKey: ['bookings', 'history'] });
        },
    });
    function submit(event: FormEvent) {
        event.preventDefault();
        if (!mutation.isPending) mutation.mutate();
    }
    if (mutation.isSuccess)
        return (
            <div className="flex items-center gap-3">
                <p role="status">Refund requested. Awaiting approval.</p>
                <Button size="sm" variant="ghost" onClick={close}>
                    Done
                </Button>
            </div>
        );
    return (
        <form onSubmit={submit} aria-label="Request refund" className="space-y-3 border-t p-3">
            <h3 className="font-semibold">Request refund{booking && ` for ${booking.reference || booking.id}`}</h3>
            <fieldset disabled={mutation.isPending} className="space-y-3">
                {conversationId && (
                    <label className="block text-sm">
                        Linked booking
                        <select
                            className={inputClass}
                            required
                            value={reference}
                            onChange={(e) => setReference(e.target.value)}
                        >
                            <option value="">Choose a booking</option>
                            {linked.data?.data.linked
                                .filter((b) => b.known)
                                .map((b) => (
                                    <option key={b.bookingReference}>{b.bookingReference}</option>
                                ))}
                        </select>
                    </label>
                )}
                {linked.isError && <p role="alert">Linked bookings could not be read.</p>}
                {conversationId && linked.data && !linked.data.data.linked.some((b) => b.known) && (
                    <p>No matching booking is linked to this conversation.</p>
                )}
                <div className="flex flex-wrap gap-3">
                    <label className="text-sm">
                        Refund amount
                        <input
                            className={inputClass}
                            required
                            inputMode="decimal"
                            pattern="[0-9]+(\.[0-9]{1,2})?"
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                        />
                    </label>
                    <label className="text-sm">
                        Charge currency
                        <input
                            className={inputClass}
                            required
                            maxLength={3}
                            pattern="[A-Za-z]{3}"
                            value={currency}
                            onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                        />
                    </label>
                </div>
                <label className="block text-sm">
                    Reason
                    <textarea
                        className={inputClass}
                        required
                        maxLength={1000}
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                    />
                </label>
                {mutation.isError && (
                    <p role="alert" className="text-destructive">
                        {mutation.error.message}
                    </p>
                )}
                <Button size="sm" type="submit">
                    Submit request
                </Button>
                <Button size="sm" type="button" variant="ghost" onClick={close}>
                    Cancel
                </Button>
            </fieldset>
        </form>
    );
}
