import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Sign in' };

/**
 * The Admin Host's own sign-in.
 *
 * Its own origin, therefore its own session. A session on the storefront confers nothing here,
 * and neither does one on the support host — `__Host-access_token` carries no `Domain`
 * attribute and the browser enforces that. An Admin who also answers chats signs in twice.
 *
 * Left as a shell on purpose, and identical to the support console's: whichever way staff sign
 * in, it ends with api-v2 setting that cookie on this origin.
 */
export default function LoginPage() {
    return (
        <main className="grid min-h-dvh place-items-center p-6">
            <div className="w-full max-w-sm space-y-6">
                <header className="space-y-1">
                    <h1 className="text-xl font-semibold">Admin</h1>
                    <p className="text-sm text-muted-foreground">Sign in to reach the back office.</p>
                </header>
                <div className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
                    Sign-in is not wired yet. It ends with api-v2 setting
                    <code className="mx-1 rounded bg-muted px-1 py-0.5 text-xs">__Host-access_token</code>
                    on this origin.
                </div>
            </div>
        </main>
    );
}
