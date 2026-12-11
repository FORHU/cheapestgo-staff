'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@/shared/components/ui/button';
import { useTypedConfirmation } from '@/shared/components/TypedConfirmation';
import { ApiError } from '@/shared/lib/http';
import { inviteStaff } from '../api/staff.api';
import { roleName, type StaffRole } from '../types';

export function InviteStaff({ roles, onClose }: { roles: StaffRole[]; onClose: () => void }) {
    const [email, setEmail] = useState('');
    const [role, setRole] = useState<StaffRole>('support_agent');
    const { confirm, dialog } = useTypedConfirmation();
    const invite = useMutation({
        mutationFn: (target: { email: string; role: StaffRole }) => inviteStaff(target.email, target.role),
    });

    return <section aria-labelledby="invite-title" className="surface space-y-4 p-4 sm:p-6">
        <h2 id="invite-title" className="section-title">Invite a staff member</h2>
        {invite.data ? <>
            <p role="status" className="text-sm">Invitation created for <strong>{invite.data.invitation.email}</strong> as {roleName(invite.data.invitation.role)}.
                {' '}Their email link expires on {new Date(invite.data.invitation.expiresAt).toLocaleDateString()}.</p>
            <Button onClick={onClose}>Done</Button>
        </> : <form className="flex flex-wrap items-end gap-3" onSubmit={e => {
            e.preventDefault();
            if (invite.isPending) return;
            const target = { email: email.trim(), role };
            confirm({
                title: 'Send invitation', phrase: 'INVITE',
                consequence: 'The recipient can accept this invitation to gain staff access.',
                details: { Email: target.email, Role: roleName(target.role) },
                onConfirm: () => invite.mutate(target),
            });
        }}>
            <label className="grid w-full max-w-sm gap-1 text-sm font-medium">Work email
                <input type="email" autoComplete="off" required className="staff-field" value={email}
                    disabled={invite.isPending} onChange={e => { setEmail(e.target.value); invite.reset(); }} />
            </label>
            <label className="grid gap-1 text-sm font-medium">Invitation role
                <select className="staff-field" value={role} disabled={invite.isPending} onChange={e => { setRole(e.target.value as StaffRole); invite.reset(); }}>
                    {roles.map(value => <option value={value} key={value}>{roleName(value)}</option>)}
                </select>
            </label>
            <Button disabled={!email.trim() || invite.isPending}>{invite.isPending ? 'Sending…' : 'Send invitation'}</Button>
            <Button type="button" variant="ghost" disabled={invite.isPending} onClick={onClose}>Cancel</Button>
            {invite.isError && <p role="alert" className="w-full text-sm text-destructive">{invite.error instanceof ApiError ? invite.error.message : 'Could not send the invitation. Try again.'}</p>}
        </form>}
        {dialog}
    </section>;
}
