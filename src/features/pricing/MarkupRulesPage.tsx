'use client';

import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { Button } from '@/shared/components/ui/button';
import { useTypedConfirmation } from '@/shared/components/TypedConfirmation';
import { useSession } from '@/shared/auth/useSession';
import { isStaffAdmin } from '@/shared/auth/permissions';
import { ApiError, http } from '@/shared/lib/http';
import { HotelMarkupSettings } from '@/features/operations/HotelMarkupSettings';
import { describeRule, fromPercent, pct, usd } from './format';

type Product = 'flight' | 'hotel';
type Brand = 'CheapestGo' | 'AirangGo';
interface Spec { rate: number; flat: number; cap: number }
export interface MarkupRule {
    id: string; product: Product; brand: Brand | null; origin: string | null; destination: string | null;
    rate: number; flatUsd: number; cap: number; startsAt: string | null; endsAt: string | null;
    enabled: boolean; note: string | null; createdBy: string | null; updatedAt: string;
}
interface RulesResponse { defaults: Record<Product, Spec>; rules: MarkupRule[] }
interface Preview {
    baseUsd: number;
    default: { spec: Spec; chargedUsd: number };
    live: { ruleId: string; spec: Spec; chargedUsd: number } | null;
    ifAllEnabled: { ruleId: string; spec: Spec; chargedUsd: number } | null;
}

const KEY = ['markup-rules'];
const failure = (e: unknown) => e instanceof ApiError ? e.message : 'The request did not complete. Try again.';

export function MarkupRulesPage() {
    const { user, can, loading } = useSession();
    const admin = isStaffAdmin(user?.role) && can('system_settings.manage');
    const query = useQuery({
        queryKey: KEY, enabled: admin, retry: false,
        queryFn: ({ signal }) => http.get<RulesResponse>('/admin/pricing/markup-rules', signal, 'no-store'),
    });
    if (loading) return null;
    if (!admin) return <div className="console-page"><h1 className="page-title">Pricing</h1><p>Only administrators can change prices.</p></div>;
    return (
        <div className="console-page space-y-5">
            <header className="space-y-1.5">
                <h1 className="page-title">Pricing</h1>
                <p className="text-sm text-muted-foreground">
                    Markup rules change what travellers are charged. Each rule replaces the rate, flat fee and cap for the bookings it matches.
                    The most specific rule wins. A rule starts switched off, and a quote a traveller is already looking at keeps its price.
                </p>
            </header>
            <HotelMarkupSettings />
            {query.isPending && <p role="status">Loading markup rules…</p>}
            {query.isError && <p role="alert" className="text-destructive">Markup rules could not be read.</p>}
            {query.data && <>
                <section aria-label="Default markup" className="surface space-y-2 p-5">
                    <h2 className="section-title">Default markup</h2>
                    <p className="text-sm text-muted-foreground">Applies wherever no rule matches. Set in the server’s settings.</p>
                    <dl className="grid gap-2 text-sm sm:grid-cols-2">
                        {(['flight', 'hotel'] as const).map(p => <div key={p}>
                            <dt className="font-semibold">{p === 'flight' ? 'Flights' : 'Hotels'}</dt>
                            <dd>{pct(query.data.defaults[p].rate)} + {usd(query.data.defaults[p].flat)}, capped at {pct(query.data.defaults[p].cap)}</dd>
                        </div>)}
                    </dl>
                </section>
                <section aria-label="Markup rules" className="surface space-y-3 p-5">
                    <h2 className="section-title">Rules</h2>
                    {query.data.rules.length === 0
                        ? <p className="text-sm text-muted-foreground">No rules yet. Every booking uses the default.</p>
                        : <ul className="divide-y">{query.data.rules.map(r => <RuleRow key={r.id} rule={r} />)}</ul>}
                </section>
                <RuleForm />
                <PreviewCalculator />
            </>}
        </div>
    );
}

function RuleRow({ rule }: { rule: MarkupRule }) {
    const client = useQueryClient();
    const { confirm, dialog } = useTypedConfirmation();
    const toggle = useMutation({
        mutationFn: (enabled: boolean) => http.patch<MarkupRule>(`/admin/pricing/markup-rules/${rule.id}`, { enabled }),
        onSuccess: () => client.invalidateQueries({ queryKey: KEY }),
    });
    const label = describeRule(rule);
    const period = [rule.startsAt && `from ${new Date(rule.startsAt).toLocaleDateString()}`, rule.endsAt && `until ${new Date(rule.endsAt).toLocaleDateString()}`].filter(Boolean).join(' ');
    return (
        <li className="flex flex-wrap items-start justify-between gap-3 py-3" aria-label={label}>
            <div className="min-w-0 space-y-1 text-sm">
                <p className="font-semibold">{label}</p>
                <p>{pct(rule.rate)} + {usd(rule.flatUsd)}, capped at {pct(rule.cap)}{period && ` · ${period}`}</p>
                {rule.note && <p className="text-muted-foreground">{rule.note}</p>}
                <p className="text-xs text-muted-foreground">Last changed {new Date(rule.updatedAt).toLocaleString()}{rule.createdBy && ` · made by ${rule.createdBy}`}</p>
                {toggle.isError && <p role="alert" className="text-destructive">{failure(toggle.error)}</p>}
            </div>
            <Button size="sm" variant={rule.enabled ? 'default' : 'outline'} role="switch" aria-checked={rule.enabled}
                aria-label={`${label} rule`} disabled={toggle.isPending}
                onClick={() => rule.enabled
                    ? toggle.mutate(false)
                    : confirm({
                        title: 'Switch on rule',
                        phrase: 'CHANGE PRICES',
                        consequence: 'New quotes that match this rule will be priced with it straight away.',
                        details: { Rule: label, Markup: `${pct(rule.rate)} + ${usd(rule.flatUsd)}, capped at ${pct(rule.cap)}` },
                        onConfirm: () => toggle.mutate(true),
                    })}>
                {rule.enabled ? 'On' : 'Off'}
            </Button>
            {dialog}
        </li>
    );
}

function RuleForm() {
    const client = useQueryClient();
    const [product, setProduct] = useState<Product>('flight');
    const [brand, setBrand] = useState<'' | Brand>('');
    const [origin, setOrigin] = useState('');
    const [destination, setDestination] = useState('');
    const [rate, setRate] = useState('');
    const [flat, setFlat] = useState('');
    const [cap, setCap] = useState('');
    const [startsAt, setStartsAt] = useState('');
    const [endsAt, setEndsAt] = useState('');
    const [note, setNote] = useState('');
    const create = useMutation({
        mutationFn: () => http.post<MarkupRule>('/admin/pricing/markup-rules', {
            product, brand: brand || null,
            origin: product === 'flight' && origin.trim() ? origin.trim().toUpperCase() : null,
            destination: product === 'flight' && destination.trim() ? destination.trim().toUpperCase() : null,
            rate: fromPercent(rate), flatUsd: Number(flat), cap: fromPercent(cap),
            startsAt: startsAt || null, endsAt: endsAt || null, note: note.trim() || null,
        }),
        onSuccess: async () => {
            setOrigin(''); setDestination(''); setRate(''); setFlat(''); setCap(''); setStartsAt(''); setEndsAt(''); setNote('');
            await client.invalidateQueries({ queryKey: KEY });
        },
    });
    const code = '[A-Za-z]{2,3}';
    return (
        <form aria-label="New markup rule" className="surface space-y-3 p-5" onSubmit={(e: FormEvent) => { e.preventDefault(); create.mutate(); }}>
            <h2 className="section-title">New rule</h2>
            <p className="text-sm text-muted-foreground">A route end is a 3-letter airport (NRT) or a 2-letter country (JP). Leave it empty to match anywhere.</p>
            <fieldset disabled={create.isPending} className="grid gap-3 sm:grid-cols-3">
                <label className="text-sm">Product
                    <select className="staff-field block w-full" value={product} onChange={e => setProduct(e.target.value as Product)}>
                        <option value="flight">Flights</option><option value="hotel">Hotels</option>
                    </select>
                </label>
                <label className="text-sm">Brand
                    <select className="staff-field block w-full" value={brand} onChange={e => setBrand(e.target.value as '' | Brand)}>
                        <option value="">Both brands</option><option>CheapestGo</option><option>AirangGo</option>
                    </select>
                </label>
                {product === 'flight' && <>
                    <label className="text-sm">From
                        <input className="staff-field block w-full" pattern={code} maxLength={3} value={origin} onChange={e => setOrigin(e.target.value)} />
                    </label>
                    <label className="text-sm">To
                        <input className="staff-field block w-full" pattern={code} maxLength={3} value={destination} onChange={e => setDestination(e.target.value)} />
                    </label>
                </>}
                <label className="text-sm">Rate (%)
                    <input className="staff-field block w-full" required inputMode="decimal" type="number" min={0} max={50} step={0.1} value={rate} onChange={e => setRate(e.target.value)} />
                </label>
                <label className="text-sm">Flat fee (USD)
                    <input className="staff-field block w-full" required inputMode="decimal" type="number" min={0} max={50} step={0.01} value={flat} onChange={e => setFlat(e.target.value)} />
                </label>
                <label className="text-sm">Cap (%)
                    <input className="staff-field block w-full" required inputMode="decimal" type="number" min={0} max={100} step={0.1} value={cap} onChange={e => setCap(e.target.value)} />
                </label>
                <label className="text-sm">Starts
                    <input className="staff-field block w-full" type="datetime-local" value={startsAt} onChange={e => setStartsAt(e.target.value)} />
                </label>
                <label className="text-sm">Ends
                    <input className="staff-field block w-full" type="datetime-local" value={endsAt} onChange={e => setEndsAt(e.target.value)} />
                </label>
                <label className="text-sm sm:col-span-3">Note
                    <input className="staff-field block w-full" maxLength={300} value={note} onChange={e => setNote(e.target.value)} />
                </label>
            </fieldset>
            {create.isError && <p role="alert" className="text-sm text-destructive">{failure(create.error)}</p>}
            {create.isSuccess && <p role="status" className="text-sm">Rule saved, switched off. Switch it on from the list when you’re ready.</p>}
            <Button type="submit" disabled={create.isPending}>Save rule</Button>
        </form>
    );
}

function PreviewCalculator() {
    const [product, setProduct] = useState<Product>('flight');
    const [brand, setBrand] = useState<Brand>('CheapestGo');
    const [origin, setOrigin] = useState('');
    const [destination, setDestination] = useState('');
    const [base, setBase] = useState('300');
    const end = (v: string) => {
        const s = v.trim().toUpperCase();
        return s.length === 3 ? { airport: s } : s.length === 2 ? { country: s } : {};
    };
    const preview = useMutation({
        mutationFn: () => {
            const o = end(origin), d = end(destination);
            return http.post<Preview>('/admin/pricing/markup-preview', {
                product, brand, baseUsd: Number(base),
                ...(product === 'flight' ? {
                    ...(o.airport ? { origin: o.airport } : {}), ...(o.country ? { originCountry: o.country } : {}),
                    ...(d.airport ? { destination: d.airport } : {}), ...(d.country ? { destinationCountry: d.country } : {}),
                } : {}),
            });
        },
    });
    const p = preview.data;
    return (
        <form aria-label="Preview a price" className="surface space-y-3 p-5" onSubmit={(e: FormEvent) => { e.preventDefault(); preview.mutate(); }}>
            <h2 className="section-title">Preview a price</h2>
            <div className="grid gap-3 sm:grid-cols-5">
                <label className="text-sm">Product
                    <select className="staff-field block w-full" value={product} onChange={e => setProduct(e.target.value as Product)}>
                        <option value="flight">Flights</option><option value="hotel">Hotels</option>
                    </select>
                </label>
                <label className="text-sm">Brand
                    <select className="staff-field block w-full" value={brand} onChange={e => setBrand(e.target.value as Brand)}>
                        <option>CheapestGo</option><option>AirangGo</option>
                    </select>
                </label>
                {product === 'flight' && <>
                    <label className="text-sm">From<input className="staff-field block w-full" maxLength={3} value={origin} onChange={e => setOrigin(e.target.value)} /></label>
                    <label className="text-sm">To<input className="staff-field block w-full" maxLength={3} value={destination} onChange={e => setDestination(e.target.value)} /></label>
                </>}
                <label className="text-sm">Base price (USD)
                    <input className="staff-field block w-full" required type="number" min={1} step={0.01} value={base} onChange={e => setBase(e.target.value)} />
                </label>
            </div>
            <Button type="submit" variant="outline" disabled={preview.isPending}>Preview</Button>
            {preview.isError && <p role="alert" className="text-sm text-destructive">{failure(preview.error)}</p>}
            {p && <dl className="grid gap-2 text-sm sm:grid-cols-3" aria-label="Preview result">
                <div><dt>Default</dt><dd className="font-semibold">{usd(p.default.chargedUsd)}</dd></div>
                <div><dt>With rules switched on now</dt><dd className="font-semibold">{p.live ? usd(p.live.chargedUsd) : 'No rule matches'}</dd></div>
                {p.ifAllEnabled && <div><dt>If every rule were on</dt><dd className="font-semibold">{usd(p.ifAllEnabled.chargedUsd)}</dd></div>}
            </dl>}
            {product === 'hotel' && <p className="text-xs text-muted-foreground">Hotel prices also have a minimum margin, so a cheap stay can be charged more than shown.</p>}
        </form>
    );
}
