'use client';

import { useQuery } from '@tanstack/react-query';

import { useSession } from '@/shared/auth/useSession';
import { http } from '@/shared/lib/http';

type Amount = { amount: number; currency: string };
interface StripeOverview {
    isLive: boolean;
    stats: { openDisputes: number };
    balance: { available: Amount[]; pending: Amount[] };
    payouts: (Amount & { id: string; status: string; arrivalDate: number })[];
    disputes: (Amount & { id: string; status: string; reason: string; created: number })[];
}
interface Rates { rates: Record<string, number>; cachedAt: string; source?: string }

const fmt = (a: Amount) => `${a.currency} ${a.amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
const WATCHED = ['PHP', 'KRW', 'JPY', 'EUR', 'CNY', 'SGD', 'AUD'];

/**
 * Money held and moving: the Stripe balance, recent payouts, disputes that need an answer, and
 * the exchange rates prices are converted at. Read-only; payouts and disputes are answered in
 * Stripe itself.
 */
export function FinancePage() {
    const { can, loading } = useSession();
    const stripe = useQuery({
        queryKey: ['finance', 'stripe'], enabled: can('payments.view'), retry: false,
        queryFn: ({ signal }) => http.get<StripeOverview & { success: boolean }>('/admin/stripe', signal, 'no-store'),
    });
    const rates = useQuery({
        queryKey: ['finance', 'rates'], enabled: can('payments.view'), retry: false,
        queryFn: ({ signal }) => http.get<Rates>('/exchange-rates', signal, 'no-store'),
    });
    if (loading) return null;
    if (!can('payments.view')) return <div className="console-page"><h1 className="page-title">Finance</h1><p>This account may not read payments.</p></div>;
    const s = stripe.data;
    return (
        <div className="console-page space-y-5">
            <header className="space-y-1.5">
                <h1 className="page-title">Finance</h1>
                <p className="text-sm text-muted-foreground">The Stripe balance, payouts and disputes, and the exchange rates prices use today.</p>
            </header>
            <section aria-label="Stripe balance" className="surface space-y-3 p-5">
                <h2 className="section-title">Stripe balance {s && !s.isLive && <span className="ml-2 rounded bg-amber-500/15 px-2 py-0.5 text-xs">Sandbox</span>}</h2>
                {stripe.isPending && <p role="status">Reading Stripe…</p>}
                {stripe.isError && <p role="alert" className="text-destructive">Stripe could not be read.</p>}
                {s && <dl className="grid gap-3 text-sm sm:grid-cols-3">
                    <div><dt>Available</dt><dd className="font-semibold">{s.balance.available.map(fmt).join(' · ') || '—'}</dd></div>
                    <div><dt>Pending</dt><dd className="font-semibold">{s.balance.pending.map(fmt).join(' · ') || '—'}</dd></div>
                    <div><dt>Disputes needing an answer</dt><dd className={s.stats.openDisputes ? 'font-semibold text-destructive' : 'font-semibold'}>{s.stats.openDisputes}</dd></div>
                </dl>}
            </section>
            {s && <section aria-label="Recent payouts" className="surface space-y-2 p-5">
                <h2 className="section-title">Recent payouts</h2>
                {s.payouts.length === 0 ? <p className="text-sm text-muted-foreground">No payouts yet.</p> :
                    <ul className="space-y-1 text-sm">{s.payouts.map(p => (
                        <li key={p.id}>{fmt(p)} · {p.status} · arrives {new Date(p.arrivalDate).toLocaleDateString()}</li>
                    ))}</ul>}
            </section>}
            {s && <section aria-label="Disputes" className="surface space-y-2 p-5">
                <h2 className="section-title">Recent disputes</h2>
                {s.disputes.length === 0 ? <p className="text-sm text-muted-foreground">No disputes.</p> :
                    <ul className="space-y-1 text-sm">{s.disputes.map(d => (
                        <li key={d.id}>{fmt(d)} · {d.status.replaceAll('_', ' ')} · {d.reason.replaceAll('_', ' ')} · opened {new Date(d.created).toLocaleDateString()}</li>
                    ))}</ul>}
                <p className="text-xs text-muted-foreground">Evidence for a dispute can be exported as a PDF from the payment in Payments.</p>
            </section>}
            <section aria-label="Exchange rates" className="surface space-y-2 p-5">
                <h2 className="section-title">Exchange rates</h2>
                {rates.isError && <p role="alert" className="text-destructive">Exchange rates are unavailable. Prices that need converting cannot be quoted until they return.</p>}
                {rates.data && <>
                    <p className="text-xs text-muted-foreground">Value of one unit in US dollars, as of {new Date(rates.data.cachedAt).toLocaleString()}.</p>
                    <dl className="grid gap-2 text-sm sm:grid-cols-4">{WATCHED.filter(c => rates.data.rates[c] != null).map(c => (
                        <div key={c}><dt>{c}</dt><dd className="tabular-nums">{rates.data.rates[c].toPrecision(4)} USD</dd></div>
                    ))}</dl>
                </>}
            </section>
        </div>
    );
}
