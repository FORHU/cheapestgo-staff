'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

import { NAV, landingFor } from '@/shared/nav/sections';
import { useSession } from '@/shared/auth/useSession';

/**
 * What exists, and what does not. Honest rather than impressive.
 *
 * Reached by anyone hitting `/` directly, and — because api-v2's Google callback always
 * returns to the bare origin, never to a specific path (#108) — by every Google sign-in. An
 * Agent landing here would see a scaffold meant for Admins; `landingFor` sends them to the
 * first thing they can actually see instead, the same place password sign-in sends them.
 */
export default function Dashboard() {
    const router = useRouter();
    const { can, loading } = useSession();
    const hasDashboard = can('dashboard.view');

    useEffect(() => {
        if (!loading && !hasDashboard) router.replace(landingFor(can));
        // Only re-run when the session finishes loading or the answer actually changes —
        // `can`/`router` are new references each render but not new answers.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [loading, hasDashboard]);

    // Nothing is drawn until it is known what may be drawn — same rule as the sidebar. Either
    // still loading, or about to be redirected away: showing the scaffold for a beat first is
    // exactly the flash this is here to avoid.
    if (loading || !hasDashboard) return null;

    const all   = NAV.flatMap(g => g.sections);
    const built = all.filter(s => s.built);

    return (
        <div className="space-y-6 p-8">
            <header className="space-y-1">
                <h1 className="text-xl font-semibold">Back office</h1>
                <p className="text-sm text-muted-foreground">
                    {built.length} of {all.length} sections built. The rest say so when you open them.
                </p>
            </header>

            <div className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
                This is a scaffold. The navigation is the real information architecture; the
                screens behind it are not written yet. Support is the exception — it reads live
                conversations from api-v2.
            </div>
        </div>
    );
}
