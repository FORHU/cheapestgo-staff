'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Monitor } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import { useTypedConfirmation } from '@/shared/components/TypedConfirmation';
import { ApiError } from '@/shared/lib/http';
import { useSession } from '@/shared/auth/useSession';
import { customerKeys } from '@/features/customers/hooks/queries';
import { changeRole, endSession, listSessions, setSuspended } from '../api/staff.api';
import { staffKeys } from '../hooks/queries';
import { accountRoles, roleName, type StaffMember, type StaffRole } from '../types';

function failure(error: Error) {
    return error instanceof ApiError ? error.message : 'Could not complete the request. Try again.';
}

export function MemberAccess({ member, roles, onBack }: { member: StaffMember; roles: StaffRole[]; onBack: () => void }) {
    const { can, user } = useSession();
    const client = useQueryClient();
    const self = user?.id === member.id;
    const [role, setRole] = useState(member.role);
    const { confirm, dialog } = useTypedConfirmation();
    const [notice, setNotice] = useState('');
    const refresh = () => Promise.all([
        client.invalidateQueries({ queryKey: staffKeys.list() }),
        client.invalidateQueries({ queryKey: customerKeys.list() }),
    ]);
    const updateRole = useMutation({
        mutationFn: (next: StaffRole | 'user') => changeRole(member.id, next),
        onSuccess: async (_, next) => { setNotice(`Role changed to ${roleName(next)}. A new sign-in is required.`); await refresh(); },
    });
    const status = useMutation({
        mutationFn: (suspend: boolean) => setSuspended(member.id, suspend),
        onSuccess: async (_, suspended) => {
            setNotice(suspended ? 'Account suspended.' : 'Account reactivated.');
            if (self && suspended) await client.invalidateQueries({ queryKey: ['session'] });
            await refresh();
        },
    });
    const busy = updateRole.isPending || status.isPending;
    const staff = member.role !== 'user';
    return <div className="console-page">
        <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft /> Staff directory</Button>
        <header className="space-y-1">
            <h1 className="page-title break-words">{member.fullName}</h1>
            <p className="text-sm text-muted-foreground break-all">{member.email}{self && ' · Your account'}</p>
        </header>
        {notice && <p role="status" className="text-sm font-medium text-positive">{notice}</p>}
        <section aria-labelledby="access-title" className="surface divide-y">
            <h2 id="access-title" className="section-title px-4 py-4 sm:px-6">Account access</h2>
            <div className="flex flex-wrap items-end justify-between gap-3 p-4 sm:px-6">
                <div><h3 className="text-sm font-semibold">Role</h3><p className="text-sm text-muted-foreground">{roleName(member.role)}</p></div>
                {self ? <p className="text-sm text-muted-foreground">Another administrator must change your role.</p>
                    : can('staff.manage') && <form className="flex flex-wrap items-end gap-2" onSubmit={e => {
                        e.preventDefault();
                        if (busy || role === member.role || !Object.hasOwn(accountRoles, role)) return;
                        const next = role as StaffRole | 'user';
                        confirm({
                            title: 'Change role', phrase: 'CHANGE ROLE',
                            consequence: 'This changes account permissions and requires a new sign-in.',
                            details: { Email: member.email, 'Current role': roleName(member.role), 'New role': roleName(next) },
                            onConfirm: () => updateRole.mutate(next),
                        });
                    }}>
                        <select aria-label="New role" className="staff-field" value={role} disabled={busy}
                            onChange={e => { setRole(e.target.value); updateRole.reset(); setNotice(''); }}>
                            {!Object.hasOwn(accountRoles, member.role) && <option value={member.role} disabled>{roleName(member.role)}</option>}
                            {roles.map(value => <option key={value} value={value}>{roleName(value)}</option>)}
                            <option value="user">Customer</option>
                        </select>
                        <Button variant="outline" disabled={busy || role === member.role}>{updateRole.isPending ? 'Saving…' : 'Save role'}</Button>
                    </form>}
                {updateRole.isError && <p role="alert" className="w-full text-sm text-destructive">{failure(updateRole.error)}</p>}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-6">
                <div><h3 className="text-sm font-semibold">Account status</h3><p className={member.isBanned ? 'text-sm text-destructive' : 'text-sm text-positive'}>{member.isBanned ? 'Suspended' : 'Active'}</p></div>
                {staff && can('users.manage') && <Button variant="outline" disabled={busy} onClick={() => {
                    const suspend = !member.isBanned;
                    setNotice('');
                    confirm({
                        title: suspend ? 'Suspend account' : 'Reactivate account',
                        phrase: suspend ? 'SUSPEND' : 'REACTIVATE',
                        consequence: !suspend ? 'This allows the member to sign in again.'
                            : self ? 'You are suspending your own account. You will be signed out and lose access.'
                                : 'This blocks the member from signing in and ends their access.',
                        details: { Email: member.email },
                        onConfirm: () => status.mutate(suspend),
                    });
                }}>{member.isBanned ? 'Reactivate account' : 'Suspend account'}</Button>}
                {status.isError && <p role="alert" className="w-full text-sm text-destructive">{failure(status.error)}</p>}
            </div>
        </section>
        {staff && can('staff.manage') && <MemberSessions member={member} self={self} />}
        {!staff && can('users.manage') && <section aria-labelledby="danger-title" className="space-y-3 rounded-xl border border-destructive/40 p-4 sm:p-6">
            <h2 id="danger-title" className="section-title">Danger Zone</h2>
            <p className="text-sm">Preview only. No account or booking data will be deleted.</p>
            <Button variant="outline" onClick={() => {
                setNotice('');
                confirm({
                    title: 'Preview permanent deletion', phrase: 'DELETE',
                    consequence: 'Preview only. No account or booking data will be deleted.',
                    details: { Customer: member.email },
                    onConfirm: () => setNotice('Preview complete. No data was deleted.'),
                });
            }}>Permanently Delete User (preview)</Button>
        </section>}
        {dialog}
    </div>;
}

function MemberSessions({ member, self }: { member: StaffMember; self: boolean }) {
    const id = member.id;
    const client = useQueryClient();
    const key = [...staffKeys.all, 'sessions', id];
    const sessions = useQuery({ queryKey: key, queryFn: ({ signal }) => listSessions(id, signal), staleTime: 0 });
    const { confirm, dialog } = useTypedConfirmation();
    const revoke = useMutation({
        mutationFn: (sessionId: string) => endSession(id, sessionId),
        onSettled: async (_, error) => {
            if (!error || (error instanceof ApiError && error.status === 404)) {
                await client.invalidateQueries({ queryKey: key });
                if (self) await client.invalidateQueries({ queryKey: ['session'] });
            }
        },
    });
    return <section aria-labelledby="sessions-title" className="surface divide-y">
        <h2 id="sessions-title" className="section-title px-4 py-4 sm:px-6">Sessions</h2>
        {sessions.isPending && <p className="p-4 text-sm" role="status">Loading sessions…</p>}
        {sessions.isError && <div role="alert" className="p-4 text-sm">Could not load sessions. <Button size="sm" variant="outline" onClick={() => sessions.refetch()}>Retry</Button></div>}
        {sessions.isSuccess && (sessions.data.sessions.length
            ? <ul className="divide-y">{sessions.data.sessions.map(s => <li key={s.id} className="flex flex-wrap items-center gap-3 p-4 sm:px-6">
                <Monitor size={18} className="shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0 flex-1 basis-56">
                    <p className="text-sm font-medium break-words">{s.user_agent || 'Unknown device'}</p>
                    <p className="text-xs text-muted-foreground">Started {new Date(s.created_at).toLocaleString()} · Expires {new Date(s.expires_at).toLocaleString()}</p>
                </div>
                <Button size="sm" variant="outline" disabled={revoke.isPending} onClick={() => {
                    revoke.reset();
                    confirm({
                        title: 'End session', phrase: 'SIGN OUT',
                        consequence: 'The member will need to sign in again on this device.',
                        details: { Email: member.email, Device: s.user_agent || 'Unknown device',
                            Started: new Date(s.created_at).toLocaleString(), Expires: new Date(s.expires_at).toLocaleString() },
                        onConfirm: () => revoke.mutate(s.id),
                    });
                }}>End session</Button>
            </li>)}</ul> : <p className="p-4 text-sm text-muted-foreground sm:px-6">No active sessions.</p>)}
        {revoke.isError && <p role="alert" className="p-4 text-sm text-destructive">{failure(revoke.error)}</p>}
        {revoke.isSuccess && <p role="status" className="p-4 text-sm text-positive">Session ended.</p>}
        {dialog}
    </section>;
}
