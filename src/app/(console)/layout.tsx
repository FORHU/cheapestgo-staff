'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';

import { navFor } from '@/shared/nav/sections';
import { useSession } from '@/shared/auth/useSession';
import { useDeskStream } from '@/features/support/hooks/useDeskStream';
import { StreamStatus } from '@/features/support/components/StreamStatus';
import { http } from '@/shared/lib/http';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';

/**
 * One console, two populations, decided by what the signed-in staff member may do.
 *
 * An Admin sees every group; a Support Agent sees Support and the bookings they need to answer
 * questions about, and is not shown a Payments row at all. Same build, same deploy, same inbox
 * component — which is the whole reason this is one repository rather than two.
 */
export default function ConsoleLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const router = useRouter();
    const queryClient = useQueryClient();
    const { can, loading } = useSession();

    const groups = navFor(can);

    const signOut = async () => {
        // Best-effort: whether or not api-v2 answers, clearing the cache and leaving for
        // /login is the right outcome either way — a signed-out console must never keep
        // showing a stale session because the logout call itself failed.
        await http.post('/auth/logout').catch(() => {});
        queryClient.clear();
        router.replace('/login');
    };

    // Held open only for the people who work a queue. An Agent is waiting on it; a Finance
    // Manager reading a refund is not, and a stream per signed-in admin costs the API real
    // connections to keep a number current that nobody is watching.
    const watching = can('support.conversations.reply');

    return (
        <div className="grid h-dvh grid-cols-[16rem_1fr] overflow-hidden">
            <aside className="flex min-h-0 flex-col gap-4 overflow-y-auto border-r p-4">
                <div className="flex items-center justify-between gap-2 px-2">
                    <Link href="/" className="text-sm font-semibold">CheapestGo Staff</Link>
                    {watching && <DeskWatch />}
                </div>

                {/* Nothing is drawn until it is known what may be drawn. A sidebar that renders
                    everything and then removes rows shows an Agent the Payments tab for a frame. */}
                {loading
                    ? <p className="px-2 text-xs text-muted-foreground">Loading…</p>
                    : groups.map(group => (
                        <div key={group.label} className="space-y-1">
                            <h2 className="px-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                {group.label}
                            </h2>
                            <ul>
                                {group.sections.map(s => {
                                    const href   = `/${s.slug}`;
                                    const active = pathname === href || (s.slug !== '' && pathname.startsWith(`${href}/`));
                                    return (
                                        <li key={s.slug || 'root'}>
                                            <Link
                                                href={href}
                                                aria-current={active ? 'page' : undefined}
                                                className={cn(
                                                    'flex items-center justify-between rounded-md px-2 py-1.5 text-sm hover:bg-accent',
                                                    active && 'bg-accent font-medium',
                                                )}
                                            >
                                                {s.label}
                                                {/* Said plainly rather than hidden: a link that goes nowhere
                                                    useful is better labelled than discovered. */}
                                                {!s.built && <span className="text-xs text-muted-foreground">soon</span>}
                                            </Link>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    ))}

                {!loading && groups.length === 0 && (
                    <p className="px-2 text-xs text-muted-foreground">
                        This account has no staff permissions.
                    </p>
                )}

                <div className="mt-auto border-t pt-2">
                    <Button variant="ghost" size="sm" className="w-full justify-start px-2" onClick={signOut}>
                        Sign out
                    </Button>
                </div>
            </aside>

            <main className="min-h-0 overflow-y-auto">{children}</main>
        </div>
    );
}

/**
 * The live connection, held by the layout rather than by the inbox.
 *
 * It has to survive navigating between conversations: opened inside a page it would be torn
 * down and re-established on every click, and each reconnect throws the desk cache away by
 * design. Its own component so the hook runs only for people entitled to a stream.
 */
function DeskWatch() {
    const state = useDeskStream();
    return <StreamStatus state={state} />;
}
