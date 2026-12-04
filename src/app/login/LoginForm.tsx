'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';

import { ApiError, http } from '@/shared/lib/http';
import { env } from '@/shared/lib/env';
import { Button } from '@/shared/components/ui/button';
import { holds, resolvePermissions, type Permission } from '@/shared/auth/permissions';
import { landingFor } from '@/shared/nav/sections';
import { MfaForm, type MfaStep } from './MfaForm';

/**
 * Only ever a path on this host. `?next=` is a value the middleware wrote and a browser can
 * rewrite before it comes back — a request, never a permission to redirect anywhere a caller
 * names. `//host/...` and `/\host/...` are both browser-parsed as a scheme-relative URL, not a
 * path on this origin.
 */
function safeNext(value: string | null): string | null {
    if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return null;
    if (value === '/login' || value.startsWith('/login?') || value.startsWith('/login/')) return null;
    return value;
}

const CREDENTIAL_ERROR: Record<string, string> = {
    INVALID_CREDENTIALS: 'That email and password do not match.',
    ACCOUNT_BANNED:       'This account has been suspended.',
    RATE_LIMITED:         'Too many attempts. Wait a few minutes and try again.',
    MFA_UNAVAILABLE:      'Staff sign-in is temporarily unavailable. Contact your administrator.',
    MFA_ENROLLMENT_UNAVAILABLE: 'We could not send your setup code. Try signing in again.',
};

/** What a console shows for each way the Google round trip can come back having failed. */
const OAUTH_ERROR: Record<string, string> = {
    oauth_not_configured: 'Google sign-in is not set up on this environment.',
    oauth_denied:         'Google sign-in was cancelled.',
    oauth_missing_params: 'Google sign-in did not complete. Try again.',
    oauth_state:          'That sign-in link expired. Try again.',
    oauth_failed:         'Google sign-in failed. Try again.',
    oauth_no_email:       'That Google account has no email address to sign in with.',
    account_banned:       'This account has been suspended.',
};

export function LoginForm() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const queryClient = useQueryClient();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [mfaStep, setMfaStep] = useState<MfaStep | null>(() => {
        const step = searchParams.get('mfa');
        return step === 'enroll' || step === 'verify' ? step : null;
    });
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(
        () => OAUTH_ERROR[searchParams.get('error') ?? ''] ?? null,
    );

    const finishSignIn = async () => {
        const next = safeNext(searchParams.get('next'));

        try {
            // The login response itself carries no permission list (#107 only widened
            // /auth/me) — read that directly rather than waiting on useSession's own
            // query to refetch, so the very next render already knows where to land.
            const me = await http.get<{ user: { role: string; permissions?: string[] } }>('/auth/me');
            // The whole cache, not just `['session']`: a previous account's cached bookings,
            // payments, etc. would otherwise sit in memory and can render — stale-while-
            // revalidate — for whoever is signing in now, on a tab that never reloaded.
            queryClient.clear();

            const granted = resolvePermissions(me.user.permissions, me.user.role);
            const can = (permission: Permission) => holds(granted, permission);

            router.replace(next ?? landingFor(can));
        } catch {
            // Nothing left to choose a screen with, so `/` chooses: (console)/page.tsx
            // reads the session itself and redirects on what it finds. Cleared first so it
            // reads fresh rather than trusting what this page's failed call left behind.
            queryClient.clear();
            router.replace(next ?? '/');
        }
    };

    const onSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        setError(null);
        try {
            const result = await http.post<{ mfaRequired: true; step: MfaStep } | { user: unknown }>('/auth/login', { email, password });
            if ('mfaRequired' in result) {
                if (result.step !== 'enroll' && result.step !== 'verify') throw new Error('Unknown MFA step');
                setPassword('');
                setMfaStep(result.step);
                setSubmitting(false);
                return;
            }
            await finishSignIn();
        } catch (err) {
            setError(err instanceof ApiError ? (CREDENTIAL_ERROR[err.code ?? ''] ?? err.message) : 'Something went wrong. Try again.');
            setSubmitting(false);
        }
    };

    if (mfaStep) {
        return <MfaForm initialStep={mfaStep} onVerified={finishSignIn} onRestart={() => {
            const next = safeNext(searchParams.get('next'));
            router.replace(next ? `/login?next=${encodeURIComponent(next)}` : '/login');
            setMfaStep(null);
            setError(null);
        }} />;
    }

    return (
        <div className="w-full max-w-sm space-y-6">
            <header className="space-y-1">
                <h1 className="page-title">Staff sign-in</h1>
                <p className="text-sm text-muted-foreground">Use your staff email to access your workspace.</p>
            </header>

            <form onSubmit={onSubmit} className="space-y-4">
                <div className="space-y-1.5">
                    <label htmlFor="email" className="text-sm font-medium">Email</label>
                    <input
                        id="email" type="email" autoComplete="email" required
                        value={email} onChange={e => setEmail(e.target.value)}
                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    />
                </div>
                <div className="space-y-1.5">
                    <label htmlFor="password" className="text-sm font-medium">Password</label>
                    <input
                        id="password" type="password" autoComplete="current-password" required
                        value={password} onChange={e => setPassword(e.target.value)}
                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    />
                </div>

                {error && <p className="text-sm text-destructive" role="alert">{error}</p>}

                <Button type="submit" disabled={submitting} className="w-full">
                    {submitting ? 'Signing in…' : 'Sign in'}
                </Button>
            </form>

            <div className="relative">
                <div className="absolute inset-0 flex items-center"><span className="w-full border-t" /></div>
                <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-card px-2 text-muted-foreground">Or</span>
                </div>
            </div>

            {/* A real navigation, not a fetch — same-origin so api-v2 sees this host's request
               and knows where the signed-in cookie belongs (see api-v2's /auth/google). */}
            <Button asChild variant="outline" className="w-full">
                <a href={`${env.NEXT_PUBLIC_API_URL}/auth/google`}>Sign in with Google</a>
            </Button>
        </div>
    );
}
