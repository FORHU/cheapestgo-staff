'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

import { landingFor } from '@/shared/nav/sections';
import { useSession } from '@/shared/auth/useSession';
import { ApiError } from '@/shared/lib/http';
import { useStats } from '@/features/dashboard/hooks/queries';
import { StatCard, StatCardSkeleton } from '@/features/dashboard/components/StatCard';

/**
 * Where the day stands.
 *
 * Reached by anyone hitting `/` directly, and — because api-v2's Google callback always
 * returns to the bare origin, never to a specific path (#108) — by every Google sign-in. An
 * Agent landing here would see figures meant for Admins; `landingFor` sends them to the first
 * thing they can actually see instead, the same place password sign-in sends them.
 *
 * The figures are read live from `/admin/stats`. There is no sample data behind them: when the
 * API cannot be reached the screen says so rather than showing a number nobody can trust.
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
    // still loading, or about to be redirected away: showing the figures for a beat first is
    // exactly the flash this is here to avoid.
    if (loading || !hasDashboard) return null;

    return (
        <div className="space-y-6 p-8">
            <header className="space-y-1">
                <h1 className="text-xl font-semibold">Back office</h1>
                <p className="text-sm text-muted-foreground">Where the day stands.</p>
            </header>

            <Stats />
        </div>
    );
}

const count = (n: number) => n.toLocaleString();

/** A figure in the currency the API converted it to, or the bare figure if the code is unknown. */
function money(amount: number, currency: string) {
    try {
        return new Intl.NumberFormat(undefined, {
            style: 'currency', currency, maximumFractionDigits: 0,
        }).format(amount);
    } catch {
        return `${count(Math.round(amount))} ${currency}`;
    }
}

function Stats() {
    const { data, isPending, isError, error } = useStats();

    if (isPending) {
        return (
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => <StatCardSkeleton key={i} />)}
            </section>
        );
    }

    if (isError) {
        // A refusal is its own answer, not an outage. This console draws the section because
        // the permission list says so, while api-v2 still guards `/admin` on the `admin` role
        // literal alone — #106 is not merged. Somebody holding `dashboard.view` without that
        // role lands exactly here, and "could not be read" would send them hunting a fault
        // that is really a policy.
        const refused = error instanceof ApiError && (error.status === 401 || error.status === 403);
        return (
            <p className="text-sm text-destructive">
                {refused
                    ? 'This account may not read these figures — the API refused the request.'
                    : 'The figures could not be read.'}
            </p>
        );
    }

    const nothingYet = data.totalBookings === 0 && data.activeUsers === 0 && data.hotelDeals === 0;

    return (
        <section className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="Bookings"    value={count(data.totalBookings)} />
                <StatCard label="Revenue"     value={money(data.totalRevenue, data.currency)}
                                              note={`Converted to ${data.currency}`} />
                <StatCard label="Accounts"    value={count(data.activeUsers)}
                                              note="Every registered user" />
                <StatCard label="Hotel deals" value={count(data.hotelDeals)} />
            </div>

            {nothingYet && (
                <p className="text-sm text-muted-foreground">
                    These are live counts and there is nothing recorded yet — not placeholders.
                </p>
            )}
        </section>
    );
}
