'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { Button } from '@/shared/components/ui/button';
import { useTypedConfirmation } from '@/shared/components/TypedConfirmation';
import { useSession } from '@/shared/auth/useSession';
import { isStaffAdmin } from '@/shared/auth/permissions';
import { ApiError, http } from '@/shared/lib/http';

interface Connections {
    oauthClients: { clientId: string; name: string; redirectUris: string[]; scopes: string[]; active: boolean;
        createdAt: string; activeConsents: number; lastActivity: string | null }[];
    linkedAccounts: { provider: string; linked: number; latest: string | null }[];
    partnerEvents: { provider: string; total: number; unfinished: number; latest: string | null }[];
    recentOauthEvents: { event: string; clientId: string | null; at: string }[];
}
const when = (v: string | null) => (v ? new Date(v).toLocaleString() : 'Never');
const KEY = ['platform', 'connections'];

/**
 * Other systems that sign people in with us: apps using "Sign in with CheapestGo", and partner
 * accounts such as SHOPRO linked to traveller accounts. Switching an app off is reversible.
 */
export function PartnerSignInsPage() {
    const { user, can, loading } = useSession();
    const admin = isStaffAdmin(user?.role) && can('system_settings.manage');
    const client = useQueryClient();
    const { confirm, dialog } = useTypedConfirmation();
    const data = useQuery({
        queryKey: KEY, enabled: admin, retry: false,
        queryFn: ({ signal }) => http.get<Connections>('/admin/platform/connections', signal, 'no-store'),
    });
    const toggle = useMutation({
        mutationFn: ({ clientId, active }: { clientId: string; active: boolean }) =>
            http.patch(`/admin/platform/oauth-clients/${encodeURIComponent(clientId)}`, { active }),
        onSuccess: () => client.invalidateQueries({ queryKey: KEY }),
    });
    if (loading) return null;
    if (!admin) return <div className="console-page"><h1 className="page-title">Partner sign-ins</h1><p>Only administrators can see partner sign-ins.</p></div>;
    const d = data.data;
    return (
        <div className="console-page space-y-5">
            <header className="space-y-1.5">
                <h1 className="page-title">Partner sign-ins</h1>
                <p className="text-sm text-muted-foreground">Apps that use Sign in with CheapestGo, and partner accounts linked to traveller accounts.</p>
            </header>
            {data.isPending && <p role="status">Loading…</p>}
            {data.isError && <p role="alert" className="text-destructive">Partner sign-ins could not be read.</p>}
            {d && <>
                <section aria-label="Apps" className="surface space-y-3 p-5">
                    <h2 className="section-title">Apps using Sign in with CheapestGo</h2>
                    {d.oauthClients.length === 0 ? <p className="text-sm text-muted-foreground">No apps registered.</p> :
                        <ul className="divide-y">{d.oauthClients.map(c => (
                            <li key={c.clientId} className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm">
                                <div className="min-w-0 space-y-1">
                                    <p className="font-semibold">{c.name} <span className="font-mono text-xs text-muted-foreground">{c.clientId}</span></p>
                                    <p>{c.activeConsents} traveller{c.activeConsents === 1 ? '' : 's'} connected · last activity {when(c.lastActivity)}</p>
                                    <p className="break-all text-xs text-muted-foreground">Returns to {c.redirectUris.join(', ') || 'no address'} · {c.scopes.join(', ')}</p>
                                </div>
                                <Button size="sm" variant={c.active ? 'default' : 'outline'} role="switch" aria-checked={c.active}
                                    aria-label={`${c.name} sign-in`} disabled={toggle.isPending}
                                    onClick={() => c.active ? confirm({
                                        title: 'Switch off app', phrase: c.clientId,
                                        consequence: 'Travellers can no longer sign in to this app with their account until it is switched back on.',
                                        details: { App: c.name, 'Connected travellers': String(c.activeConsents) },
                                        onConfirm: () => toggle.mutate({ clientId: c.clientId, active: false }),
                                    }) : toggle.mutate({ clientId: c.clientId, active: true })}>{c.active ? 'On' : 'Off'}</Button>
                            </li>
                        ))}</ul>}
                    {toggle.isError && <p role="alert" className="text-sm text-destructive">{toggle.error instanceof ApiError ? toggle.error.message : 'The change did not complete.'}</p>}
                </section>
                <section aria-label="Linked partner accounts" className="surface space-y-2 p-5">
                    <h2 className="section-title">Linked partner accounts</h2>
                    {d.linkedAccounts.length === 0 ? <p className="text-sm text-muted-foreground">No linked accounts.</p> :
                        <ul className="space-y-1 text-sm">{d.linkedAccounts.map(l => (
                            <li key={l.provider}><span className="font-semibold">{l.provider}</span> · {l.linked} account{l.linked === 1 ? '' : 's'} · latest {when(l.latest)}</li>
                        ))}</ul>}
                    {d.partnerEvents.map(e => (
                        <p key={e.provider} className={e.unfinished ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'}>
                            {e.provider}: {e.total} sign-in events in 30 days, {e.unfinished} not finished.
                        </p>
                    ))}
                </section>
                <section aria-label="Recent sign-in activity" className="surface space-y-2 p-5">
                    <h2 className="section-title">Recent sign-in activity</h2>
                    {d.recentOauthEvents.length === 0 ? <p className="text-sm text-muted-foreground">None.</p> :
                        <ul className="space-y-1 text-sm">{d.recentOauthEvents.map((e, i) => (
                            <li key={i}>{e.event.replaceAll('_', ' ')}{e.clientId && ` · ${e.clientId}`} · {when(e.at)}</li>
                        ))}</ul>}
                </section>
            </>}
            {dialog}
        </div>
    );
}
