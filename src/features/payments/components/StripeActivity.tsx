'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/shared/components/ui/button';
import { http } from '@/shared/lib/http';

type Kind = 'intents' | 'charges' | 'disputes';
const statuses = {
    intents: [
        'requires_payment_method',
        'requires_confirmation',
        'requires_action',
        'processing',
        'requires_capture',
        'canceled',
        'succeeded',
    ],
    charges: ['succeeded', 'pending', 'failed'],
    disputes: [
        'warning_needs_response',
        'warning_under_review',
        'warning_closed',
        'needs_response',
        'under_review',
        'won',
        'lost',
        'prevented',
    ],
};
interface Activity {
    id: string;
    intent: string | null;
    live: boolean;
    created: number;
    status: string;
    currency: string;
    amount: string;
    capturable: string | null;
    captured: string | null;
    bookings: { id: string; reference: string }[];
}
const field = 'block h-9 rounded-md border bg-background px-2 text-sm';

export function StripeActivity({
    onSelect,
    canReadBookings,
}: {
    onSelect: (id: string) => void;
    canReadBookings: boolean;
}) {
    const [kind, setKind] = useState<Kind>('intents');
    return (
        <section className="space-y-4">
            <label className="block text-sm">
                Stripe records
                <select className={field} value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
                    <option value="intents">Transactions</option>
                    <option value="charges">Charge attempts</option>
                    <option value="disputes">Disputes</option>
                </select>
            </label>
            <ActivityList key={kind} kind={kind} onSelect={onSelect} canReadBookings={canReadBookings} />
        </section>
    );
}

function ActivityList({
    kind,
    onSelect,
    canReadBookings,
}: {
    kind: Kind;
    onSelect: (id: string) => void;
    canReadBookings: boolean;
}) {
    const [filters, setFilters] = useState('');
    const [cursors, setCursors] = useState<string[]>([]);
    const cursor = cursors.at(-1);
    const activity = useQuery({
        queryKey: ['payments', 'stripe', kind, filters, cursor],
        queryFn: () => {
            const params = new URLSearchParams(filters);
            params.set('kind', kind);
            if (cursor) params.set('cursor', cursor);
            return http.get<{ items: Activity[]; next: string | null }>(`/admin/stripe/activity?${params}`);
        },
    });
    function apply(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const params = new URLSearchParams();
        for (const [name, value] of data) {
            if (!value) continue;
            if (name === 'from' || name === 'to') {
                params.set(name, `${value}T${name === 'from' ? '00:00:00.000' : '23:59:59.999'}Z`);
            } else params.set(name, String(value));
        }
        setFilters(params.toString());
        setCursors([]);
    }
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    return (
        <>
            <form onSubmit={apply} className="flex flex-wrap items-end gap-3 text-sm">
                <label>
                    From (UTC)
                    <input
                        className={field}
                        name="from"
                        type="date"
                        max={to || undefined}
                        value={from}
                        onChange={(e) => setFrom(e.target.value)}
                    />
                </label>
                <label>
                    To (UTC)
                    <input
                        className={field}
                        name="to"
                        type="date"
                        min={from || undefined}
                        value={to}
                        onChange={(e) => setTo(e.target.value)}
                    />
                </label>
                <label>
                    Status
                    <select className={field} name="status">
                        <option value="">All statuses</option>
                        {statuses[kind].map((s) => (
                            <option key={s} value={s}>
                                {s.replaceAll('_', ' ')}
                            </option>
                        ))}
                    </select>
                </label>
                <label>
                    Exact amount
                    <input
                        className={`${field} w-32`}
                        type="text"
                        inputMode="decimal"
                        name="amount"
                        pattern="[0-9]{1,12}([.][0-9]{1,2})?"
                    />
                </label>
                <label>
                    Currency
                    <input
                        className={`${field} w-20 uppercase`}
                        name="currency"
                        maxLength={3}
                        pattern="[A-Za-z]{3}"
                        placeholder="USD"
                    />
                </label>
                <Button size="sm" type="submit">
                    Apply filters
                </Button>
            </form>
            {activity.isPending && <p role="status">Loading Stripe activity…</p>}
            {activity.isError && <p role="alert">Stripe activity could not be read.</p>}
            {activity.data && (
                <>
                    {activity.data.items.length === 0 ? (
                        <p className="rounded border p-4">
                            {activity.data.next
                                ? 'No matches in this batch. Continue to older records.'
                                : 'No matching Stripe records.'}
                        </p>
                    ) : (
                        <div className="overflow-x-auto rounded-lg border">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b bg-muted/40">
                                    <tr>
                                        {[
                                            'Stripe reference',
                                            'Date',
                                            'Status',
                                            'Amount',
                                            ...(kind === 'intents' ? ['Available to capture'] : []),
                                            ...(kind !== 'disputes' ? ['Captured'] : []),
                                            'Booking',
                                            'Payment records',
                                        ].map((c) => (
                                            <th scope="col" className="px-3 py-2" key={c}>
                                                {c}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {activity.data.items.map((r) => (
                                        <tr key={r.id}>
                                            <td className="px-3 py-2">
                                                <a
                                                    className="font-mono underline"
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    href={`https://dashboard.stripe.com/${r.live ? '' : 'test/'}${kind === 'disputes' ? 'disputes' : 'payments'}/${encodeURIComponent(r.id)}`}
                                                >
                                                    {r.id}
                                                </a>
                                            </td>
                                            <td className="px-3 py-2">
                                                {new Date(r.created * 1000).toLocaleDateString()}
                                            </td>
                                            <td className="px-3 py-2">{r.status.replaceAll('_', ' ')}</td>
                                            <td className="whitespace-nowrap px-3 py-2">
                                                {r.amount} {r.currency.toUpperCase()}
                                            </td>
                                            {kind === 'intents' && <td className="px-3 py-2">{r.capturable}</td>}
                                            {kind !== 'disputes' && <td className="px-3 py-2">{r.captured}</td>}
                                            <td className="px-3 py-2">
                                                {r.bookings.length
                                                    ? r.bookings.map((b) =>
                                                          canReadBookings ? (
                                                              <Link
                                                                  className="block underline"
                                                                  key={b.id}
                                                                  href={{ pathname: '/bookings', query: { q: b.id } }}
                                                              >
                                                                  {b.reference}
                                                              </Link>
                                                          ) : (
                                                              <span className="block" key={b.id}>
                                                                  {b.reference}
                                                              </span>
                                                          ),
                                                      )
                                                    : 'No linked booking'}
                                            </td>
                                            <td className="px-3 py-2">
                                                {r.intent ? (
                                                    <button className="underline" onClick={() => onSelect(r.intent!)}>
                                                        Inspect {r.intent}
                                                    </button>
                                                ) : (
                                                    'No PaymentIntent'
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                    <div className="flex justify-end gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={!cursors.length}
                            onClick={() => setCursors((c) => c.slice(0, -1))}
                        >
                            Previous
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={!activity.data.next}
                            onClick={() => setCursors((c) => [...c, activity.data.next!])}
                        >
                            Older records
                        </Button>
                    </div>
                </>
            )}
        </>
    );
}
