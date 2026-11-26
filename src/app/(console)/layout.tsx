'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { NAV } from '@/shared/nav/sections';
import { cn } from '@/shared/lib/utils';

/**
 * The back office: sections on the left, one of them on the right.
 *
 * No live connection here, deliberately. This console reads; it does not watch. The support
 * desk holds a stream because an Agent is waiting on a queue — an Admin looking something up
 * is not, and a second always-open stream per signed-in Admin costs the API real connections
 * to show numbers nobody is staring at. Anything that genuinely needs to be live can open one
 * for itself, scoped to its own screen.
 */
export default function ConsoleLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();

    return (
        <div className="grid h-dvh grid-cols-[16rem_1fr] overflow-hidden">
            <aside className="flex min-h-0 flex-col gap-4 overflow-y-auto border-r p-4">
                <Link href="/" className="px-2 text-sm font-semibold">CheapestGo Admin</Link>

                <nav className="space-y-5">
                    {NAV.map((group) => (
                        <div key={group.label} className="space-y-1">
                            <h2 className="px-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                {group.label}
                            </h2>
                            <ul>
                                {group.sections.map((s) => {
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
                                                {/* Said plainly rather than hidden: a link that goes nowhere useful
                                                    is better labelled than discovered. */}
                                                {!s.built && <span className="text-xs text-muted-foreground">soon</span>}
                                            </Link>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    ))}
                </nav>
            </aside>

            <main className="min-h-0 overflow-y-auto">{children}</main>
        </div>
    );
}
