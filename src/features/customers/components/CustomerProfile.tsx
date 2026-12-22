'use client';

import { useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Bookmark, MessageSquare, Tag, X } from 'lucide-react';

import { Button } from '@/shared/components/ui/button';
import { useTypedConfirmation } from '@/shared/components/TypedConfirmation';
import { useSession } from '@/shared/auth/useSession';
import { ApiError, http } from '@/shared/lib/http';
import type { AdminBooking } from '@/features/bookings/types';

export interface CustomerProfileData {
    customer: { id: string; email: string; name: string; role: string; joined: string; status: 'active' | 'banned'; bannedAt: string | null };
    bookings: { total: number; recent: AdminBooking[] };
    priceAlerts: { id: string; origin: string; destination: string; cabinClass: string; adults: number; currentPrice: number | null;
        targetPrice: number | null; currency: string; active: boolean; lastCheckedAt: string | null; createdAt: string }[];
    savedTrips: { id: string; type: string; title: string; subtitle: string | null; price: number | null; currency: string; createdAt: string }[];
    conversations: { id: string; reference: string; status: string; createdAt: string; lastMessageAt: string }[];
    vouchersUsed: { id: string; code: string; bookingId: string | null; discount: number | null; currency: string | null; usedAt: string | null }[];
}

const day = (v: string | null) => (v ? new Date(v).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const money = (n: number | null, c: string | null) => (n == null ? '—' : `${c ?? ''} ${n.toLocaleString(undefined, { maximumFractionDigits: 2 })}`.trim());
const failure = (e: unknown) => (e instanceof ApiError ? e.message : 'The request did not complete. Try again.');

/**
 * One customer, everything the site keeps for them, in a drawer over the customer list.
 * Suspending signs them out everywhere, so it asks for their email address to be typed.
 */
export function CustomerProfile({ customerId, onClose }: { customerId: string; onClose: () => void }) {
    const dialog = useRef<HTMLDialogElement>(null);
    const { user, can } = useSession();
    const client = useQueryClient();
    const { confirm, dialog: confirmation } = useTypedConfirmation();
    const key = ['customers', 'profile', user?.id, customerId];
    const profile = useQuery({
        queryKey: key, retry: false,
        queryFn: ({ signal }) => http.get<CustomerProfileData>(`/admin/customers/${encodeURIComponent(customerId)}/profile`, signal, 'no-store'),
    });
    const refresh = () => Promise.all([
        client.invalidateQueries({ queryKey: ['customers'] }),
    ]);
    const status = useMutation({
        mutationFn: (action: 'ban' | 'unban') => http.post('/admin/customers', { action, userId: customerId }),
        onSuccess: refresh,
    });
    const alert = useMutation({
        mutationFn: ({ id, active }: { id: string; active: boolean }) =>
            http.post('/admin/price-alerts', { action: active ? 'activate' : 'deactivate', id }),
        onSuccess: refresh,
    });
    useEffect(() => { dialog.current?.showModal(); }, []);
    const data = profile.data;
    const manage = can('users.manage');

    return (
        <dialog ref={dialog} aria-labelledby="customer-title" onClose={onClose}
            onClick={e => { if (e.target === dialog.current) dialog.current.close(); }}
            className="booking-drawer fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-dvh w-full max-w-[38rem] overflow-y-auto bg-card text-foreground shadow-2xl backdrop:bg-slate-950/45">
            <header className="flex items-start justify-between gap-4 border-b bg-secondary/60 px-5 py-5 sm:px-8">
                <div className="min-w-0 space-y-1">
                    <h2 id="customer-title" className="break-all text-2xl font-semibold tracking-tight">{data?.customer.name ?? 'Customer'}</h2>
                    {data && <p className="break-all text-sm text-muted-foreground">{data.customer.email}</p>}
                </div>
                <Button variant="outline" size="icon" aria-label="Close customer" onClick={() => dialog.current?.close()}><X /></Button>
            </header>
            <div className="space-y-7 px-5 py-6 sm:px-8">
                {profile.isPending && <p role="status">Loading customer…</p>}
                {profile.isError && <p role="alert" className="text-destructive">{failure(profile.error)}</p>}
                {data && <>
                    <dl className="grid grid-cols-2 gap-4 text-sm">
                        <div><dt>Status</dt><dd className={data.customer.status === 'banned' ? 'font-semibold text-destructive' : 'font-semibold'}>
                            {data.customer.status === 'banned' ? `Suspended ${day(data.customer.bannedAt)}` : 'Active'}</dd></div>
                        <div><dt>Joined</dt><dd>{day(data.customer.joined)}</dd></div>
                        <div><dt>Bookings</dt><dd>{data.bookings.total}</dd></div>
                        <div><dt>Support chats</dt><dd>{data.conversations.length}</dd></div>
                    </dl>
                    {manage && data.customer.role === 'user' && (
                        <div className="space-y-2">
                            {data.customer.status === 'active'
                                ? <Button size="sm" variant="destructive" disabled={status.isPending} onClick={() => confirm({
                                    title: 'Suspend account',
                                    phrase: data.customer.email,
                                    consequence: 'They are signed out everywhere and cannot sign in until the account is reactivated. Their bookings are not changed.',
                                    details: { Customer: data.customer.name, Email: data.customer.email },
                                    onConfirm: () => status.mutate('ban'),
                                })}>Suspend account</Button>
                                : <Button size="sm" variant="outline" disabled={status.isPending} onClick={() => status.mutate('unban')}>Reactivate account</Button>}
                            {status.isError && <p role="alert" className="text-sm text-destructive">{failure(status.error)}</p>}
                        </div>
                    )}

                    <section aria-label="Bookings" className="space-y-2 border-t pt-5">
                        <h3 className="section-title">Bookings</h3>
                        {data.bookings.recent.length === 0 ? <p className="text-sm text-muted-foreground">No bookings.</p> :
                            <ul className="space-y-1 text-sm">{data.bookings.recent.slice(0, 10).map(b => (
                                <li key={b.source + b.id} className="flex flex-wrap justify-between gap-2">
                                    <span><span className="font-medium">{b.reference || b.id}</span> · {b.summary ?? b.type}</span>
                                    <span className="text-muted-foreground">{b.status}{b.attention && <span className="text-destructive"> · {b.attention}</span>}</span>
                                </li>
                            ))}</ul>}
                        {data.bookings.total > 0 && <a className="text-sm text-primary underline" href={`/bookings?q=${encodeURIComponent(data.customer.id)}`}>
                            Open all {data.bookings.total} in Bookings</a>}
                    </section>

                    <section aria-label="Support chats" className="space-y-2 border-t pt-5">
                        <h3 className="section-title flex items-center gap-2"><MessageSquare size={17} aria-hidden />Support chats</h3>
                        {data.conversations.length === 0 ? <p className="text-sm text-muted-foreground">No chats.</p> :
                            <ul className="space-y-1 text-sm">{data.conversations.map(c => (
                                <li key={c.id}>{c.reference} · {c.status} · last message {day(c.lastMessageAt)}</li>
                            ))}</ul>}
                    </section>

                    <section aria-label="Price alerts" className="space-y-2 border-t pt-5">
                        <h3 className="section-title flex items-center gap-2"><Bell size={17} aria-hidden />Price alerts</h3>
                        {data.priceAlerts.length === 0 ? <p className="text-sm text-muted-foreground">No price alerts.</p> :
                            <ul className="space-y-2 text-sm">{data.priceAlerts.map(a => (
                                <li key={a.id} className="flex flex-wrap items-center justify-between gap-2">
                                    <span>{a.origin} → {a.destination} · {a.adults} adult{a.adults === 1 ? '' : 's'} · target {money(a.targetPrice, a.currency)}
                                        {' · '}last seen {money(a.currentPrice, a.currency)}</span>
                                    {manage
                                        ? <Button size="sm" variant={a.active ? 'default' : 'outline'} role="switch" aria-checked={a.active}
                                            aria-label={`Price alert ${a.origin} to ${a.destination}`} disabled={alert.isPending}
                                            onClick={() => alert.mutate({ id: a.id, active: !a.active })}>{a.active ? 'On' : 'Off'}</Button>
                                        : <span>{a.active ? 'On' : 'Off'}</span>}
                                </li>
                            ))}</ul>}
                        {alert.isError && <p role="alert" className="text-sm text-destructive">{failure(alert.error)}</p>}
                    </section>

                    <section aria-label="Saved trips" className="space-y-2 border-t pt-5">
                        <h3 className="section-title flex items-center gap-2"><Bookmark size={17} aria-hidden />Saved trips</h3>
                        {data.savedTrips.length === 0 ? <p className="text-sm text-muted-foreground">No saved trips.</p> :
                            <ul className="space-y-1 text-sm">{data.savedTrips.map(t => (
                                <li key={t.id}>{t.title}{t.subtitle && ` · ${t.subtitle}`} · {money(t.price, t.currency)} · saved {day(t.createdAt)}</li>
                            ))}</ul>}
                    </section>

                    <section aria-label="Promo codes used" className="space-y-2 border-t pt-5">
                        <h3 className="section-title flex items-center gap-2"><Tag size={17} aria-hidden />Promo codes used</h3>
                        {data.vouchersUsed.length === 0 ? <p className="text-sm text-muted-foreground">None.</p> :
                            <ul className="space-y-1 text-sm">{data.vouchersUsed.map(v => (
                                <li key={v.id}>{v.code} · {money(v.discount, v.currency)} off · {day(v.usedAt)}</li>
                            ))}</ul>}
                    </section>
                </>}
            </div>
            {confirmation}
        </dialog>
    );
}
