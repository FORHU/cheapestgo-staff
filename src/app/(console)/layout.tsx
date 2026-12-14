'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronRight, Menu, PanelsTopLeft } from 'lucide-react';

import { navFor } from '@/shared/nav/sections';
import { ConsoleNavigation } from '@/shared/nav/ConsoleNavigation';
import { NotificationBell } from '@/shared/nav/NotificationBell';
import { SessionProvider, useSession } from '@/shared/auth/useSession';
import { useDeskStream } from '@/features/support/hooks/useDeskStream';
import { StreamStatus } from '@/features/support/components/StreamStatus';
import { http } from '@/shared/lib/http';
import { Button } from '@/shared/components/ui/button';

export default function ConsoleLayout({ children }: { children: React.ReactNode }) {
    return <SessionProvider><ConsoleShell>{children}</ConsoleShell></SessionProvider>;
}

function ConsoleShell({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const router = useRouter();
    const queryClient = useQueryClient();
    const { can, loading, user } = useSession();
    const dialog = useRef<HTMLDialogElement>(null);
    const [menuOpen, setMenuOpen] = useState(false);
    const groups = navFor(can);
    const section = groups.flatMap(g => g.sections).find(s => pathname === `/${s.slug}`);

    useEffect(() => {
        if (!menuOpen) return;
        const drawer = dialog.current;
        drawer?.showModal();
        const desktop = window.matchMedia('(min-width: 64rem)');
        const resize = () => { if (desktop.matches) drawer?.close(); };
        desktop.addEventListener('change', resize);
        return () => desktop.removeEventListener('change', resize);
    }, [menuOpen]);

    const signOut = async () => {
        await http.post('/auth/logout').catch(() => {});
        queryClient.clear();
        router.replace('/login');
    };
    const navigation = { groups, pathname, loading, user, onSignOut: signOut };

    return (
        <div className="grid h-dvh grid-cols-[minmax(0,1fr)] overflow-hidden lg:grid-cols-[14rem_minmax(0,1fr)]">
            <a href="#workspace" className="sr-only z-50 bg-card p-3 focus:not-sr-only focus:absolute">Skip to workspace</a>
            <aside className="hidden min-h-0 lg:block"><ConsoleNavigation {...navigation} /></aside>
            {menuOpen && (
                <dialog ref={dialog} aria-label="Workspace navigation" onClose={() => setMenuOpen(false)}
                    onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}
                    className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-transparent backdrop:bg-slate-950/50">
                    <div className="h-full w-72 max-w-[85vw]">
                        <ConsoleNavigation {...navigation} onClose={() => dialog.current?.close()} />
                    </div>
                </dialog>
            )}
            <div className="flex min-h-0 min-w-0 flex-col">
                <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b bg-card px-3 sm:px-7 lg:h-[4.5rem] lg:px-9">
                    <div className="flex min-w-0 items-center gap-2 text-[13px] sm:gap-3">
                        <Button aria-label="Open navigation" aria-expanded={menuOpen} aria-haspopup="dialog" variant="ghost" size="icon" className="lg:hidden" onClick={() => setMenuOpen(true)}><Menu /></Button>
                        <PanelsTopLeft size={16} aria-hidden className="hidden text-muted-foreground lg:block" />
                        <span className="shrink-0 text-muted-foreground">Staff console</span>
                        {section && <><ChevronRight size={13} aria-hidden className="shrink-0 text-muted-foreground" /><span className="truncate font-medium">{section.label}</span></>}
                    </div>
                    <div className="flex shrink-0 items-center gap-1 sm:gap-3">
                        {can('support.conversations.reply') && <DeskWatch />}
                        <NotificationBell />
                    </div>
                </header>
                <main id="workspace" tabIndex={-1} className="min-h-0 min-w-0 flex-1 overflow-auto">{children}</main>
            </div>
        </div>
    );
}

// One stream for the entire session, including while a mobile drawer is open.
function DeskWatch() {
    return <StreamStatus state={useDeskStream()} />;
}
