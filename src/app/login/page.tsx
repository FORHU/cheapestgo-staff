import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoginForm } from './LoginForm';
import { Brand } from '@/shared/components/Brand';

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
        <main className="grid min-h-dvh place-items-center p-4 sm:p-8">
            <div className="surface w-full max-w-[27rem] shadow-lg shadow-slate-950/5">
                <div className="side-rail flex items-center justify-between gap-3 px-6 py-5 sm:px-8">
                    <Brand /><span className="text-xs font-medium text-slate-300">Staff console</span>
                </div>
                <div className="p-6 sm:p-8">
                    <Suspense fallback={null}><LoginForm /></Suspense>
                </div>
            </div>
        </main>
    );
}
