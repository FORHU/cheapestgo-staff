'use client';

import { useState, type FormEvent } from 'react';
import { QRCodeSVG } from 'qrcode.react';

import { Button } from '@/shared/components/ui/button';
import { ApiError, http } from '@/shared/lib/http';

export type MfaStep = 'enroll' | 'verify';

export function MfaForm({ initialStep, onVerified, onRestart }: {
    initialStep: MfaStep;
    onVerified: () => Promise<void>;
    onRestart: () => void;
}) {
    const [step, setStep] = useState(initialStep);
    const [pairing, setPairing] = useState<{ uri: string; key: string } | null>(null);
    const [code, setCode] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const emailStep = step === 'enroll';
    const digits = emailStep ? 8 : 6;

    async function submit(event: FormEvent) {
        event.preventDefault();
        if (busy) return;
        setBusy(true);
        setError('');
        try {
            if (emailStep) {
                const { uri } = await http.post<{ uri: string }>('/auth/mfa/enroll', { code });
                const url = new URL(uri);
                const key = url.searchParams.get('secret');
                if (url.protocol !== 'otpauth:' || url.hostname !== 'totp' || !key) throw new Error('Invalid setup key');
                setPairing({ uri, key });
                setCode('');
                setStep('verify');
                setBusy(false);
            } else {
                await http.post('/auth/mfa/verify', { code });
                setPairing(null);
                setCode('');
                await onVerified();
            }
        } catch (err) {
            const message = err instanceof ApiError && err.code === 'MFA_INVALID'
                ? 'Check the code and try again. If your sign-in expired, start again.'
                : err instanceof ApiError ? err.message : 'Could not complete this step. Try again.';
            setError(message);
            setBusy(false);
        }
    }

    return (
        <div className="w-full max-w-sm space-y-6">
            <header className="space-y-1">
                <h1 className="text-xl font-semibold">
                    {emailStep ? 'Check your staff email' : pairing ? 'Set up your authenticator' : 'Verify your sign-in'}
                </h1>
                <p className="text-sm text-muted-foreground" id="mfa-help">
                    {emailStep ? 'Enter the 8-digit code sent to your staff email. It expires in 10 minutes.'
                        : pairing ? 'Scan this QR code in your authenticator app, then enter the 6-digit code it shows.'
                        : 'Enter the current 6-digit code from your authenticator app.'}
                </p>
            </header>
            {pairing && (
                <div className="space-y-3">
                    <QRCodeSVG value={pairing.uri} size={176} marginSize={4} role="img" aria-label="Authenticator setup QR code" />
                    <details className="text-sm">
                        <summary className="cursor-pointer">Enter a setup key manually</summary>
                        <code className="mt-2 block select-all break-all">{pairing.key}</code>
                    </details>
                </div>
            )}
            <form onSubmit={submit} className="space-y-4">
                <div className="space-y-1.5">
                    <label htmlFor="mfa-code" className="text-sm font-medium">{emailStep ? 'Email code' : 'Authenticator code'}</label>
                    <input key={step} id="mfa-code" type="text" inputMode="numeric" autoComplete="one-time-code"
                        autoFocus required pattern={`[0-9]{${digits}}`} maxLength={digits} value={code}
                        onChange={e => setCode(e.target.value)} aria-describedby="mfa-help"
                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring" />
                </div>
                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                <Button className="w-full" disabled={busy} type="submit">{busy ? 'Verifying…' : emailStep ? 'Continue' : 'Verify and sign in'}</Button>
                <Button className="w-full" variant="outline" disabled={busy} type="button" onClick={onRestart}>Start sign-in again</Button>
            </form>
        </div>
    );
}
