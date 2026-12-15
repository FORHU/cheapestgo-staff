'use client';

import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/shared/components/ui/button';
import { http } from '@/shared/lib/http';

type Mode = 'auto' | 'manual';
type Rule = { persona: string; routingMode: Mode; pinnedModel: string | null;
    toolOverrides: Record<string, string>; updatedBy: string | null; updatedAt: string | null };
type Rules = { defaultModel: string; items: Rule[] };
const empty = (persona: string): Rule => ({ persona, routingMode: 'auto', pinnedModel: null,
    toolOverrides: {}, updatedAt: null, updatedBy: null });

export function RoutingPage() {
    const cache = useQueryClient();
    const query = useQuery({ queryKey: ['ai-routing'], queryFn: ({ signal }) => http.get<Rules>('/admin/persona-routing', signal) });
    const [newPersona, setNewPersona] = useState('');
    const [draft, setDraft] = useState('');
    function save(row: Rule) {
        cache.setQueryData<Rules>(['ai-routing'], prior => prior && ({ ...prior,
            items: [...prior.items.filter(item => item.persona !== row.persona), row].sort((a,b) => a.persona.localeCompare(b.persona)) }));
        if (draft === row.persona) setDraft('');
    }
    const data = query.data;
    return <div className="console-page">
        <header><h1>AI model routing</h1><p className="mt-2 text-muted-foreground">Choose how each assistant picks a model. These settings apply to both brands.</p></header>
        {query.isPending && <p role="status">Loading routing settings…</p>}
        {query.isError && <p role="alert">Routing settings could not be loaded. <Button onClick={() => query.refetch()} variant="link">Try again</Button></p>}
        {data && <>
            <datalist id="ai-models">{Array.from(new Set([data.defaultModel, ...data.items.flatMap(r =>
                [r.pinnedModel, ...Object.values(r.toolOverrides)])])).filter(Boolean).map(model => <option key={model} value={model!} />)}</datalist>
            {[...data.items, ...(draft && !data.items.some(r => r.persona === draft) ? [empty(draft)] : [])].map(row =>
                <RoutingForm key={row.persona} row={row} onSaved={save} />)}
            <form className="surface flex flex-wrap items-end gap-3 p-5" onSubmit={e => {
                e.preventDefault(); setDraft(newPersona); setNewPersona('');
            }}><label className="grid gap-1 text-sm">New persona ID
                <input className="staff-field" required pattern="[a-z0-9][a-z0-9_\-]{0,79}" placeholder="e.g. trip_planner" value={newPersona} onChange={e => setNewPersona(e.target.value)} /></label>
                <Button variant="outline" disabled={!!draft || data.items.some(r => r.persona === newPersona)}>Add persona</Button>
                {draft && <Button type="button" variant="ghost" onClick={() => setDraft('')}>Discard new persona</Button>}</form>
        </>}
    </div>;
}

function RoutingForm({ row, onSaved }: { row: Rule; onSaved: (row: Rule) => void }) {
    const [mode, setMode] = useState(row.routingMode);
    const [model, setModel] = useState(row.pinnedModel ?? '');
    const [tools, setTools] = useState(Object.entries(row.toolOverrides).map(([tool, model]) => ({ tool, model })));
    const [saving, setSaving] = useState(false);
    const [feedback, setFeedback] = useState('');
    async function submit(e: FormEvent) {
        e.preventDefault();
        const overrides = Object.fromEntries(tools.map(t => [t.tool.trim(), t.model.trim()]));
        if (Object.keys(overrides).length !== tools.length) { setFeedback('Each tool can have one model.'); return; }
        setSaving(true); setFeedback('');
        try {
            const updated = await http.patch<Rule>('/admin/persona-routing/' + encodeURIComponent(row.persona), {
                routingMode: mode, pinnedModel: mode === 'manual' ? model.trim() : null, toolOverrides: overrides });
            onSaved(updated); setFeedback('Changes saved.');
        } catch { setFeedback('Could not save these settings. Check the model and try again.'); }
        finally { setSaving(false); }
    }
    return <form className="surface space-y-4 p-5" onSubmit={submit}>
        <header><h2 className="section-title">{row.persona}</h2><p className="text-sm text-muted-foreground">{row.updatedAt ?
            'Last changed by ' + row.updatedBy + ' · ' + new Date(row.updatedAt).toLocaleString() : 'No saved changes'}</p></header>
        <fieldset disabled={saving} className="space-y-4">
            <div className="flex flex-wrap gap-4"><label className="grid gap-1 text-sm">Model selection<select className="staff-field" value={mode} onChange={e => setMode(e.target.value as Mode)}>
                <option value="auto">Automatic — let the assistant choose</option><option value="manual">Manual — use one model</option>
            </select></label>
            {mode === 'manual' && <label className="grid gap-1 text-sm">Pinned model<input className="staff-field" list="ai-models" required maxLength={160} value={model}
                onChange={e => setModel(e.target.value)} placeholder="Choose or enter a model ID" /></label>}</div>
            <details open={tools.length > 0 || undefined}><summary className="text-sm font-medium">Models for individual tools</summary>
                {tools.map((t, i) => <div className="my-3 flex flex-wrap items-end gap-2" key={i}>
                    <label className="grid gap-1 text-sm">Tool ID<input className="staff-field" required pattern="[a-z0-9][a-z0-9_\-]{0,79}" value={t.tool}
                        onChange={e => setTools(tools.map((v,j) => j === i ? { ...v, tool: e.target.value } : v))} /></label>
                    <label className="grid gap-1 text-sm">Model ID<input className="staff-field" required list="ai-models" maxLength={160} value={t.model}
                        onChange={e => setTools(tools.map((v,j) => j === i ? { ...v, model: e.target.value } : v))} /></label>
                    <Button type="button" variant="ghost" onClick={() => setTools(tools.filter((_,j) => j !== i))}>Remove</Button>
                </div>)}
                <Button className="mt-2" type="button" variant="outline" onClick={() => setTools([...tools, { tool: '', model: '' }])}>Add tool</Button>
            </details>
            <Button>{saving ? 'Saving…' : 'Save settings'}</Button> <span role="status" className="text-sm">{feedback}</span>
        </fieldset>
    </form>;
}
