import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoginForm } from './LoginForm';

export const metadata: Metadata = { title: 'Sign in' };

/**
 * The Admin Host's own sign-in (#108).
 *
 * Its own origin, therefore its own session. A session on the storefront confers nothing here,
 * and neither does one on the support host — `__Host-access_token` carries no `Domain`
 * attribute and the browser enforces that. An Admin who also answers chats signs in twice.
 *
 * A thin server component so `metadata` can still be exported here — the actual form needs
 * `useSearchParams`/`useRouter`/mutation state, which means `'use client'`, which Next refuses
 * to export page metadata from. `Suspense` is Next's own requirement for `useSearchParams`
 * during the static parts of the build, not something this page needs for its own sake.
 */
export default function LoginPage() {
    return (
        <main className="grid min-h-dvh place-items-center p-6">
            <Suspense fallback={null}>
                <LoginForm />
            </Suspense>
        </main>
    );
}
