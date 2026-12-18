'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronRight, Menu, PanelsTopLeft } from 'lucide-react';

import { navFor } from '@/shared/nav/sections';
import { ConsoleNavigation } from '@/shared/nav/ConsoleNavigation';
import { NotificationBell } from '@/shared/nav/NotificationBell';
import { BrandScope, BrandSelector, BrandInstances, useStaffBrand } from '@/shared/nav/BrandScope';
import { SessionProvider, useSession } from '@/shared/auth/useSession';
import { useDeskStream } from '@/features/support/hooks/useDeskStream';
import { StreamStatus } from '@/features/support/components/StreamStatus';
import { selectStaffBrand } from '@/shared/lib/brandScope';
import { http } from '@/shared/lib/http';
import { Button } from '@/shared/components/ui/button';

export default function ConsoleLayout({ children, hasAirangGoApi }: { children: React.ReactNode; hasAirangGoApi: boolean }) {
    return <BrandScope hasAirangGoApi={hasAirangGoApi}><SessionProvider><ConsoleShell>{children}</ConsoleShell></SessionProvider></BrandScope>;
}

function ConsoleShell({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const { brand, select } = useStaffBrand();
    const instancePage = /^\/monitoring\/(overview|apis|logs|infrastructure|integrations|traces|rules)(?:\/|$)/.test(pathname) ||
        pathname === '/communication';
    const mixedPage = ['/monitoring/jobs','/monitoring/errors','/monitoring/incidents','/suppliers','/duffel'].includes(pathname);
    const sharedPage = ['/users', '/deals', '/destinations', '/golf', '/reviews', '/crons'].includes(pathname);
    const router = useRouter();
    const queryClient = useQueryClient();
    const { can, loading, user } = useSession();
    const dialog = useRef<HTMLDialogElement>(null);
    const [menuOpen, setMenuOpen] = useState(false);
    const groups = navFor(can, user?.role);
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
        selectStaffBrand('All');
        queryClient.clear();
        router.replace('/login');
    };
    const navigation = { groups, pathname, loading, user, brand, onSignOut: signOut };

    return (
        <div className="grid h-dvh grid-cols-[minmax(0,1fr)] overflow-hidden lg:grid-cols-[15.5rem_minmax(0,1fr)]">
            <a href="#workspace" className="sr-only z-50 bg-card p-3 focus:not-sr-only focus:absolute">Skip to workspace</a>
            <aside className="hidden min-h-0 lg:block"><ConsoleNavigation {...navigation} /></aside>
            {menuOpen && (
                <dialog ref={dialog} aria-label="Workspace navigation" onClose={() => setMenuOpen(false)}
                    onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}
                    className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-transparent backdrop:bg-slate-950/50 backdrop:backdrop-blur-sm">
                    <div className="h-full w-72 max-w-[85vw]">
                        <ConsoleNavigation {...navigation} onClose={() => dialog.current?.close()} />
                    </div>
                </dialog>
            )}
            <div className="flex min-h-0 min-w-0 flex-col">
                <header className="z-10 flex h-16 shrink-0 items-center justify-between gap-3 border-b bg-card/80 px-3 backdrop-blur-md sm:px-7 lg:h-[4.5rem] lg:px-10">
                    <div className="flex min-w-0 items-center gap-2 text-[13px] sm:gap-3">
                        <Button aria-label="Open navigation" aria-expanded={menuOpen} aria-haspopup="dialog" variant="ghost" size="icon" className="lg:hidden" onClick={() => setMenuOpen(true)}><Menu /></Button>
                        <span aria-hidden className="hidden size-8 place-items-center rounded-lg border bg-card text-muted-foreground shadow-xs lg:grid"><PanelsTopLeft size={15} /></span>
                        <span className="hidden shrink-0 text-muted-foreground md:inline">Staff console</span>
                        {section && <><ChevronRight size={13} aria-hidden className="hidden shrink-0 text-muted-foreground/60 sm:block" /><span className="hidden truncate font-semibold text-foreground sm:inline">{section.label}</span></>}
                    </div>
                    <div className="flex shrink-0 items-center gap-1 sm:gap-3">
                        <BrandSelector />
                        {can('support.conversations.reply') && <DeskWatch />}
                        <NotificationBell />
                    </div>
                </header>
                <main id="workspace" tabIndex={-1} className="min-h-0 min-w-0 flex-1 overflow-auto">
                    {sharedPage && brand !== 'All' && <p className="border-b border-primary/15 bg-secondary/70 px-4 py-2 text-sm text-secondary-foreground sm:px-7 lg:px-10">Both brands share this {pathname === '/users' ? 'staff directory' : pathname === '/crons' ? 'schedule' : 'catalogue'}.</p>}
                    {pathname === '/mobile' && brand !== 'All' ? <div className="console-page">
                        <h1>{section?.label}</h1>
                        <p>Device registrations have no recorded storefront. Device totals are available under All brands.</p>
                        <Button className="w-fit" variant="outline" onClick={() => select('All')}>Show all brands</Button>
                    </div> : instancePage || mixedPage ? <BrandInstances sharedHistory={mixedPage}>{children}</BrandInstances> : children}
                </main>
            </div>
        </div>
    );
}

// One stream for the entire session, including while a mobile drawer is open.
function DeskWatch() {
    return <StreamStatus state={useDeskStream()} />;
}
