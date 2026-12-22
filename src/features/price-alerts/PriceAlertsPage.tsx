'use client';

import { useState, type FormEvent } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { Button } from '@/shared/components/ui/button';
import { useSession } from '@/shared/auth/useSession';
import { ApiError, http } from '@/shared/lib/http';

interface Alert {
    id: string; email: string; origin: string; destination: string; cabin_class: string; adults: number;
    current_price: string | number | null; target_price: string | number | null; currency: string;
    is_active: boolean; last_checked_at: string | null; created_at: string;
}
interface AlertsPage { data: Alert[]; total: number; page: number; totalPages: number }

const price = (v: string | number | null, c: string) => (v == null ? '—' : `${c} ${Number(v).toLocaleString(undefined, { maximumFractionDigits: 2 })}`);
const day = (v: string | null) => (v ? new Date(v).toLocaleString() : 'Never');

/**
 * Every price alert travellers have set. An alert that keeps emailing someone who asked support
 * to stop can be switched off here; switching off is reversible, so nothing asks twice.
 */
export function PriceAlertsPage() {
    const { can, loading } = useSession();
    const client = useQueryClient();
    const [status, setStatus] = useState<'' | 'active' | 'inactive'>('');
    const [draft, setDraft] = useState('');
    const [q, setQ] = useState('');
    const [page, setPage] = useState(1);
    const params = new URLSearchParams({ page: String(page), pageSize: '25' });
    if (status) params.set('status', status);
    if (q) params.set('q', q);
    const list = useQuery({
        queryKey: ['price-alerts', status, q, page], enabled: can('users.view'), placeholderData: keepPreviousData,
        queryFn: ({ signal }) => http.get<AlertsPage>(`/admin/price-alerts?${params}`, signal, 'no-store'),
    });
    const toggle = useMutation({
        mutationFn: (a: Alert) => http.post('/admin/price-alerts', { action: a.is_active ? 'deactivate' : 'activate', id: a.id }),
        onSuccess: () => client.invalidateQueries({ queryKey: ['price-alerts'] }),
    });
    if (loading) return null;
    if (!can('users.view')) return <div className="console-page"><h1 className="page-title">Price alerts</h1><p>This account may not read customers.</p></div>;
    return (
        <div className="console-page">
            <header className="space-y-1.5">
                <h1 className="page-title">Price alerts</h1>
                <p className="text-sm text-muted-foreground">Fare alerts travellers set. The site checks them on a schedule and emails when a fare drops.</p>
            </header>
            <div className="surface space-y-4 p-4 sm:p-5">
                <form className="flex flex-wrap items-end gap-2" onSubmit={(e: FormEvent) => { e.preventDefault(); setQ(draft.trim()); setPage(1); }}>
                    <label className="text-sm">Search<input className="staff-field block" type="search" placeholder="Route or email" value={draft} onChange={e => setDraft(e.target.value)} /></label>
                    <label className="text-sm">Show
                        <select className="staff-field block" value={status} onChange={e => { setStatus(e.target.value as typeof status); setPage(1); }}>
                            <option value="">All</option><option value="active">On</option><option value="inactive">Off</option>
                        </select>
                    </label>
                    <Button type="submit">Search</Button>
                </form>
                {list.isPending && <p role="status">Loading price alerts…</p>}
                {list.isError && <p role="alert" className="text-destructive">Price alerts could not be read.</p>}
                {toggle.isError && <p role="alert" className="text-destructive">{toggle.error instanceof ApiError ? toggle.error.message : 'The change did not complete.'}</p>}
                {list.data && (list.data.data.length === 0
                    ? <p className="text-sm text-muted-foreground">No price alerts match.</p>
                    : <div className="overflow-x-auto"><table className="w-full text-sm">
                        <thead className="text-left text-xs text-muted-foreground"><tr>
                            {['Route', 'Traveller', 'Target', 'Last seen', 'Last checked', 'Status'].map(h => <th key={h} scope="col" className="px-3 py-2">{h}</th>)}
                        </tr></thead>
                        <tbody className="divide-y">{list.data.data.map(a => (
                            <tr key={a.id}>
                                <td className="px-3 py-2 font-medium">{a.origin} → {a.destination}<span className="block text-xs text-muted-foreground">{a.adults} adult{a.adults === 1 ? '' : 's'} · {a.cabin_class}</span></td>
                                <td className="px-3 py-2">{a.email}</td>
                                <td className="px-3 py-2 tabular-nums">{price(a.target_price, a.currency)}</td>
                                <td className="px-3 py-2 tabular-nums">{price(a.current_price, a.currency)}</td>
                                <td className="px-3 py-2 text-muted-foreground">{day(a.last_checked_at)}</td>
                                <td className="px-3 py-2">{can('users.manage')
                                    ? <Button size="sm" variant={a.is_active ? 'default' : 'outline'} role="switch" aria-checked={a.is_active}
                                        aria-label={`Price alert ${a.origin} to ${a.destination} for ${a.email}`} disabled={toggle.isPending}
                                        onClick={() => toggle.mutate(a)}>{a.is_active ? 'On' : 'Off'}</Button>
                                    : (a.is_active ? 'On' : 'Off')}</td>
                            </tr>
                        ))}</tbody>
                    </table></div>)}
                {list.data && list.data.totalPages > 1 && <footer className="flex justify-between text-sm text-muted-foreground">
                    <span>Page {list.data.page} of {list.data.totalPages} · {list.data.total} alerts</span>
                    <span className="flex gap-2">
                        <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
                        <Button size="sm" variant="outline" disabled={page >= list.data.totalPages} onClick={() => setPage(p => p + 1)}>Next</Button>
                    </span>
                </footer>}
            </div>
        </div>
    );
}
