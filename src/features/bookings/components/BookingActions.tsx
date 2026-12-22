'use client';

import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Ban, Mail, NotebookPen, PlaneTakeoff } from 'lucide-react';

import { Button } from '@/shared/components/ui/button';
import { useTypedConfirmation } from '@/shared/components/TypedConfirmation';
import { useSession } from '@/shared/auth/useSession';
import { ApiError, http } from '@/shared/lib/http';
import type { AdminBooking } from '../types';

/**
 * What a member of staff can do to a booking from its drawer: cancel it under its own terms,
 * leave a note, resend the confirmation, and ask Duffel whether the airline changed it.
 *
 * Each runs only on an explicit press, and the two that reach a supplier or a customer —
 * cancelling and resending — say exactly what will happen before they do it. The API checks
 * every permission again; hiding a button here is a courtesy, not the control.
 */
export function BookingActions({ booking }: { booking: AdminBooking }) {
    const { can } = useSession();
    const canCancel = can('bookings.cancel') && (booking.source === 'bookings' || booking.source === 'flight_bookings');
    const canResend = can('bookings.modify') && booking.source === 'flight_bookings';
    const canCheck = can('bookings.view') && booking.source === 'flight_bookings' && booking.canCheckDuffelOrder;
    const canNote = can('bookings.view') && !!booking.source;
    if (!canCancel && !canResend && !canCheck && !canNote) return null;
    return (
        <section aria-label="Booking actions" className="space-y-4 border-t pt-5">
            <h3 className="section-title">Actions</h3>
            {canCancel && <CancelBooking booking={booking} />}
            {canResend && <ResendConfirmation booking={booking} />}
            {canCheck && <CheckScheduleChanges booking={booking} />}
            {canNote && <StaffNote booking={booking} />}
        </section>
    );
}

function failure(error: unknown) {
    // ApiError carries the API's own sentence; an Error thrown here says why in words already.
    return error instanceof ApiError || error instanceof Error ? error.message : 'The request did not complete. Try again.';
}

function useRefreshBooking() {
    const client = useQueryClient();
    return () => Promise.all([
        client.invalidateQueries({ queryKey: ['bookings'] }),
        client.invalidateQueries({ queryKey: ['schedule-changes'] }),
    ]);
}

// ── Cancel ───────────────────────────────────────────────────────────────────

interface HotelPreview {
    cancellable: boolean;
    reason?: 'already_cancelled' | 'refund_retry' | 'not_cancellable';
    paid: { amount: number; currency: string };
    refund: { amount: number; currency: string };
    penalty: { amount: number; currency: string };
    deadline: string | null;
    message: string;
}

interface FlightQuote {
    success: boolean;
    refundAmount?: number;
    refundCurrency?: string;
    penaltyAmount?: number;
    cancellationId?: string | null;
    requiresManualCancellation?: boolean;
    alreadyCancelled?: boolean;
    noQuote?: boolean;
    status?: string;
    error?: string;
}

type Terms = { refund: string; penalty: string; note?: string; cancellationId?: string | null };

const amount = (value: number | undefined, currency: string | undefined) =>
    value == null ? 'Unknown' : `${currency ?? ''} ${value.toLocaleString(undefined, { maximumFractionDigits: 2 })}`.trim();

/** The other storefront's supplier accounts are only reachable from its own API. */
export function cancelBlockedReason(booking: AdminBooking): string | null {
    if (booking.brand === 'AirangGo') return 'AirangGo bookings are held in AirangGo’s own supplier accounts. Cancel this one from the AirangGo supplier dashboard for now.';
    return null;
}

function CancelBooking({ booking }: { booking: AdminBooking }) {
    const [terms, setTerms] = useState<Terms | null>(null);
    const [reason, setReason] = useState('');
    const [done, setDone] = useState<string | null>(null);
    const { confirm, dialog } = useTypedConfirmation();
    const refresh = useRefreshBooking();
    const hotel = booking.source === 'bookings';
    const reference = booking.reference || booking.id;
    const blocked = cancelBlockedReason(booking);

    // A flight quote is created at Duffel, so it is fetched on a press rather than on opening.
    const quote = useMutation({
        mutationFn: async (): Promise<Terms> => {
            if (hotel) {
                const { data } = await http.get<{ data: HotelPreview }>(
                    `/admin/bookings/hotel/${encodeURIComponent(reference)}/cancel-preview`, undefined, 'no-store');
                if (!data.cancellable) {
                    throw new Error(data.reason === 'already_cancelled' ? 'This stay is already cancelled.' : 'This stay cannot be cancelled from here.');
                }
                return {
                    refund: amount(data.refund.amount, data.refund.currency),
                    penalty: amount(data.penalty.amount, data.penalty.currency),
                    note: data.message + (data.deadline ? ` These terms apply until ${new Date(data.deadline).toLocaleString()}.` : ''),
                };
            }
            const q = await http.get<FlightQuote>(
                `/admin/bookings/flight/${encodeURIComponent(booking.id)}/cancel-quote`, undefined, 'no-store');
            if (q.alreadyCancelled) throw new Error(`The airline order is already cancelled. The booking now reads ${q.status ?? 'cancelled'}.`);
            if (q.requiresManualCancellation) throw new Error('Duffel does not allow this order to be cancelled online. Cancel it in the Duffel dashboard.');
            if (q.noQuote) throw new Error('This flight was not booked through Duffel, so it cannot be cancelled from here.');
            if (!q.success) throw new Error(q.error ?? 'The airline did not price the cancellation.');
            return {
                refund: amount(q.refundAmount, q.refundCurrency),
                penalty: amount(q.penaltyAmount, q.refundCurrency),
                note: 'The airline’s refund is passed to the traveller’s card. Anything above it goes through a refund request.',
                cancellationId: q.cancellationId,
            };
        },
        onSuccess: setTerms,
    });

    const cancel = useMutation({
        mutationFn: () => hotel
            ? http.post<{ status?: string }>(`/admin/bookings/hotel/${encodeURIComponent(reference)}/cancel`, { reason: reason.trim() || undefined })
            : http.post<{ status?: string }>(`/admin/bookings/flight/${encodeURIComponent(booking.id)}/cancel`,
                { reason: reason.trim() || undefined, cancellationId: terms?.cancellationId ?? undefined }),
        onSuccess: async (result) => {
            setDone(`Cancellation sent. The booking now reads ${result?.status ?? 'cancelled'}.`);
            setTerms(null);
            await refresh();
        },
    });

    if (done) return <p role="status" className="rounded-lg bg-secondary/60 p-3 text-sm">{done}</p>;
    if (blocked) return <p className="text-sm text-muted-foreground">{blocked}</p>;

    return (
        <div className="space-y-3 rounded-lg border p-3">
            <p className="flex items-center gap-2 text-sm font-semibold"><Ban size={16} aria-hidden />Cancel this booking</p>
            {!terms && (
                <Button size="sm" variant="outline" disabled={quote.isPending} onClick={() => quote.mutate()}>
                    {quote.isPending ? 'Checking the terms…' : hotel ? 'Check cancellation terms' : 'Get the airline’s cancellation quote'}
                </Button>
            )}
            {quote.isError && <p role="alert" className="text-sm text-destructive">{failure(quote.error)}</p>}
            {terms && (
                <form className="space-y-3" onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    confirm({
                        title: 'Cancel booking',
                        phrase: reference,
                        consequence: hotel
                            ? 'The supplier is asked to cancel first. The refund below goes back to the traveller’s card only if the supplier agrees.'
                            : 'The airline order is cancelled at Duffel. This cannot be undone.',
                        details: { Booking: reference, 'Refund to traveller': terms.refund, Penalty: terms.penalty,
                            ...(reason.trim() ? { Reason: reason.trim() } : {}) },
                        onConfirm: () => cancel.mutate(),
                    });
                }}>
                    <dl className="grid grid-cols-2 gap-3 text-sm">
                        <div><dt>Refund to traveller</dt><dd className="font-semibold">{terms.refund}</dd></div>
                        <div><dt>Penalty</dt><dd className="font-semibold">{terms.penalty}</dd></div>
                    </dl>
                    {terms.note && <p className="text-xs text-muted-foreground">{terms.note}</p>}
                    <label className="block text-sm">
                        Reason (kept in the audit log)
                        <textarea className="staff-field block w-full" maxLength={500} value={reason} onChange={e => setReason(e.target.value)} />
                    </label>
                    {cancel.isError && <p role="alert" className="text-sm text-destructive">{failure(cancel.error)}</p>}
                    <div className="flex gap-2">
                        <Button size="sm" variant="destructive" type="submit" disabled={cancel.isPending}>
                            {cancel.isPending ? 'Cancelling…' : 'Cancel booking'}
                        </Button>
                        <Button size="sm" variant="ghost" type="button" onClick={() => setTerms(null)}>Keep booking</Button>
                    </div>
                </form>
            )}
            {dialog}
        </div>
    );
}

// ── Resend confirmation ──────────────────────────────────────────────────────

function ResendConfirmation({ booking }: { booking: AdminBooking }) {
    const refresh = useRefreshBooking();
    const resend = useMutation({
        mutationFn: () => http.post(`/admin/bookings/flight_bookings/${encodeURIComponent(booking.id)}/resend-confirmation`),
        onSuccess: () => refresh(),
    });
    return (
        <div className="flex flex-wrap items-center gap-3">
            <Button size="sm" variant="outline" disabled={resend.isPending || resend.isSuccess} onClick={() => resend.mutate()}>
                <Mail aria-hidden />{resend.isPending ? 'Sending…' : 'Resend confirmation email'}
            </Button>
            <span className="text-xs text-muted-foreground">Goes to the contact address the booking was made with.</span>
            {resend.isSuccess && <p role="status" className="text-sm">Confirmation sent again.</p>}
            {resend.isError && <p role="alert" className="text-sm text-destructive">{failure(resend.error)}</p>}
        </div>
    );
}

// ── Airline schedule changes ─────────────────────────────────────────────────

function CheckScheduleChanges({ booking }: { booking: AdminBooking }) {
    const refresh = useRefreshBooking();
    const check = useMutation({
        mutationFn: () => http.post<{ found: number }>('/admin/schedule-changes/sync', { flightBookingId: booking.id }),
        onSuccess: () => refresh(),
    });
    return (
        <div className="flex flex-wrap items-center gap-3">
            <Button size="sm" variant="outline" disabled={check.isPending} onClick={() => check.mutate()}>
                <PlaneTakeoff aria-hidden />{check.isPending ? 'Checking…' : 'Check for airline schedule changes'}
            </Button>
            {check.isSuccess && <p role="status" className="text-sm">
                {check.data.found === 0 ? 'Duffel reports no schedule changes.' : <>Duffel reports {check.data.found} change{check.data.found === 1 ? '' : 's'}. <a className="text-primary underline" href="/schedule-changes">Review schedule changes</a></>}
            </p>}
            {check.isError && <p role="alert" className="text-sm text-destructive">{failure(check.error)}</p>}
        </div>
    );
}

// ── Notes ────────────────────────────────────────────────────────────────────

function StaffNote({ booking }: { booking: AdminBooking }) {
    const [note, setNote] = useState('');
    const client = useQueryClient();
    const save = useMutation({
        mutationFn: () => http.post(`/admin/bookings/${booking.source}/${encodeURIComponent(booking.id)}/notes`, { note: note.trim() }),
        onSuccess: async () => {
            setNote('');
            await client.invalidateQueries({ queryKey: ['bookings', 'history'] });
        },
    });
    return (
        <form className="space-y-2" onSubmit={(e: FormEvent) => { e.preventDefault(); if (note.trim()) save.mutate(); }}>
            <label className="block text-sm font-semibold">
                <span className="flex items-center gap-2"><NotebookPen size={16} aria-hidden />Staff note</span>
                <textarea className="staff-field mt-1.5 block w-full" maxLength={2000} value={note}
                    placeholder="Visible to staff only. Appears in the booking history."
                    onChange={e => setNote(e.target.value)} />
            </label>
            {save.isError && <p role="alert" className="text-sm text-destructive">{failure(save.error)}</p>}
            {save.isSuccess && <p role="status" className="text-sm">Note added to the history.</p>}
            <Button size="sm" type="submit" disabled={save.isPending || !note.trim()}>Add note</Button>
        </form>
    );
}
