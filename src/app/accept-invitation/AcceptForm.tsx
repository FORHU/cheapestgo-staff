'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { acceptInvitation } from '@/features/staff/api/staff.api';
import { Button } from '@/shared/components/ui/button';
import { ApiError } from '@/shared/lib/http';

export function AcceptForm({ token }: { token: string }) {
    const [password, setPassword] = useState('');
    const accept = useMutation({
        mutationFn: () => acceptInvitation(token, password),
        onSuccess: () => setPassword(''),
    });
    const invalid = accept.error instanceof ApiError && accept.error.code?.startsWith('INVITATION_');
    if (accept.isSuccess) return <div className="space-y-4">
        <h1 className="page-title">Account ready</h1>
        <p className="text-sm text-muted-foreground">Sign in with your staff email and new password to set up your authenticator.</p>
        <Button asChild><Link href="/login" replace>Continue to sign-in</Link></Button>
    </div>;
    return <div className="space-y-4">
        <h1 className="page-title">Accept your invitation</h1>
        {!token || invalid ? <>
            <p role="alert" className="text-sm">{invalid ? accept.error?.message : 'Your invitation link is missing its code. Open the link in your invitation email.'}</p>
            <Link className="text-sm text-primary underline" href="/login">Staff sign-in</Link>
        </> : <form className="grid gap-4" onSubmit={e => { e.preventDefault(); if (!accept.isPending) accept.mutate(); }}>
            <label className="grid gap-1 text-sm font-medium">Create a password
                <input type="password" className="staff-field" required minLength={8} autoComplete="new-password"
                    aria-describedby="password-rules" value={password} disabled={accept.isPending} onChange={e => setPassword(e.target.value)} />
            </label>
            <p id="password-rules" className="text-xs text-muted-foreground">Use at least 8 characters, including an uppercase letter and a number.</p>
            {accept.isError && <p role="alert" className="text-sm text-destructive">{accept.error instanceof ApiError ? accept.error.message : 'Could not accept the invitation. Try again.'}</p>}
            <Button disabled={accept.isPending}>{accept.isPending ? 'Creating account…' : 'Create staff account'}</Button>
        </form>}
    </div>;
}
