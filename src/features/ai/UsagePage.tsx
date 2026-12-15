'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/shared/components/ui/button';
import { http } from '@/shared/lib/http';
import { useStaffBrand } from '@/shared/nav/BrandScope';

type Filters = { from: string; to: string; persona: string; model: string; mode: string; source: string };
type Report = { totals: { tokens: number; turns: number; sessions: number; bookings: number; cost: number | null;
    costPerSession: number | null; costPerBooking: number | null; missingCosts: number };
    models: { model: string; turns: number; cost: number | null }[];
    recent: { id: string; at: string; persona: string; model: string; mode: string; source: string;
        tokens: number; cost: number | null; success: boolean }[] };

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 8 });
const money = (value: number | null) => value === null ? '—' : usd.format(value);
function initial(): Filters {
    const end = new Date(), start = new Date(end);
    start.setUTCDate(end.getUTCDate() - 29);
    return { from: start.toISOString().slice(0,10), to: end.toISOString().slice(0,10), persona: '', model: '', mode: '', source: '' };
}
const fields = { persona: 'Persona', model: 'Model used', mode: 'Routing mode', source: 'Decision source' } as const;

export function UsagePage() {
    const { brand } = useStaffBrand();
    const [filters, setFilters] = useState(initial);
    const [draft, setDraft] = useState(filters);
    const query = useQuery({ queryKey: ['ai-usage', brand, filters], queryFn: ({ signal }) => {
        const params = new URLSearchParams(Object.entries(filters).filter(([,v]) => v));
        return http.get<Report>('/admin/ai-usage?' + params, signal);
    } });
    const report = query.data;
    return <div className="console-page">
        <header><h1>AI usage and cost</h1><p className="mt-2 text-muted-foreground">Estimated spending on assistant conversations, in US dollars.</p></header>
        <form className="surface flex flex-wrap items-end gap-3 p-4" onSubmit={e => { e.preventDefault(); setFilters({ ...draft }); }}>
            {(['from', 'to'] as const).map(k => <label className="grid gap-1 text-sm" key={k}>{k === 'from' ? 'Start date (UTC)' : 'End date (UTC)'}
                <input required className="staff-field" type="date" value={draft[k]} min={k === 'to' ? draft.from : undefined}
                    max={k === 'from' ? draft.to : undefined} onChange={e => setDraft({ ...draft, [k]: e.target.value })} /></label>)}
            {(Object.keys(fields) as (keyof typeof fields)[]).map(k => <label key={k} className="grid gap-1 text-sm">{fields[k]}
                <input list={'filter-' + k} placeholder="All" maxLength={160} className="staff-field w-36" value={draft[k]}
                    onChange={e => setDraft({ ...draft, [k]: e.target.value })} />
                <datalist id={'filter-' + k}>{[...new Set(report?.recent.map(row => row[k]) ?? [])].map(v => <option key={v} value={v} />)}</datalist>
            </label>)}
            <Button>Apply filters</Button>
        </form>
        {query.isPending && <p role="status">Loading usage…</p>}
        {query.isError && <p role="alert">Usage could not be loaded. <Button variant="link" onClick={() => query.refetch()}>Try again</Button></p>}
        {report && <UsageResults report={report} />}
    </div>;
}

function UsageResults({ report }: { report: Report }) {
    const { totals, models, recent } = report;
    const cards = [
        ['Total tokens', totals.tokens.toLocaleString(), 'Input and output across ' + totals.turns.toLocaleString() + ' turns'],
        ['Estimated cost', money(totals.cost), totals.missingCosts ? totals.missingCosts + ' turns have no cost estimate' : 'Total for the selected filters'],
        ['Cost per session', money(totals.costPerSession), totals.sessions.toLocaleString() + ' distinct conversations'],
        ['Cost per booking', money(totals.costPerBooking), totals.bookings.toLocaleString() + ' distinct bookings linked to these turns'],
    ];
    return <>
        <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{cards.map(([name,value,detail]) =>
            <div key={name} className="surface p-5"><dt className="text-sm text-muted-foreground">{name}</dt>
                <dd className="mt-2 text-2xl font-semibold tabular-nums">{value}</dd><dd className="mt-2 text-xs text-muted-foreground">{detail}</dd></div>)}</dl>
        {totals.missingCosts > 0 && <p className="text-sm">Averages are available once every turn in the selection has a cost estimate.</p>}
        {!totals.turns ? <section className="surface p-6"><h2 className="section-title">No usage reported</h2>
            <p className="mt-2 text-sm text-muted-foreground">Completed turns appear here when Chat-wonder reports them. You can also change the filters.</p></section> : <>
            <section className="surface space-y-3 p-5"><h2 className="section-title">Most used models</h2>
                {models.map(m => <div key={m.model} className="grid grid-cols-[minmax(7rem,1fr)_3fr_auto] items-center gap-3 text-sm">
                    <span className="break-all">{m.model}</span><div className="h-2 rounded-full bg-muted">
                        <div className="h-full rounded-full bg-primary" style={{ width: (100 * m.turns / models[0].turns) + '%' }} /></div>
                    <span className="tabular-nums">{m.turns.toLocaleString()} turns</span></div>)}</section>
            <section className="surface"><h2 className="section-title p-5">Latest turns</h2>
                <div className="overflow-x-auto"><table className="w-full text-left text-sm [&_th]:px-3 [&_td]:border-t [&_td]:px-3"><thead><tr>
                    {['Time (UTC)','Persona','Model','Routing','Decision source','Tokens','Cost (USD)','Outcome'].map(t => <th scope="col" key={t}>{t}</th>)}
                </tr></thead><tbody>{recent.map(r => <tr key={r.id}><td>{new Date(r.at).toLocaleString('en-GB',{ timeZone:'UTC' })}</td>
                    <td>{r.persona}</td><td>{r.model}</td><td>{r.mode}</td><td>{r.source}</td><td>{r.tokens.toLocaleString()}</td>
                    <td>{r.cost === null ? 'Unreported' : money(r.cost)}</td><td>{r.success ? 'Completed' : 'Failed'}</td></tr>)}</tbody></table></div>
            </section></>}
    </>;
}
