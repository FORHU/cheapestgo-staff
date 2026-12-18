'use client';

import Link from 'next/link';
import {
    Activity, BadgePercent, BookOpenCheck, CalendarDays, ChartNoAxesCombined, ChevronRight,
    CircleDollarSign, Clock3, CreditCard, Flag, Hotel, Inbox, LayoutDashboard, ListChecks,
    LogOut, MapPin, MessagesSquare, Plane, ScrollText, Settings, ShieldCheck, Smartphone,
    Star, UsersRound, X, type LucideIcon,
} from 'lucide-react';

import { Brand } from '@/shared/components/Brand';
import type { StaffBrand } from '@/shared/lib/brandScope';
import { AppearanceSelect } from './AppearanceSelect';
import type { Section, SectionGroup } from './sections';

const icons: Record<string, LucideIcon> = {
    '': LayoutDashboard, analytics: ChartNoAxesCombined, revenue: CircleDollarSign, support: Inbox, 'support-reports': ChartNoAxesCombined, escalations: Flag,
    bookings: CalendarDays, payments: CreditCard, reconciliation: ListChecks, deals: BadgePercent,
    destinations: MapPin, golf: Flag, reviews: Star, suppliers: Activity, travelgatex: Hotel,
    duffel: Plane, customers: UsersRound, users: ShieldCheck, audit: ScrollText, mobile: Smartphone,
    communication: MessagesSquare, crons: Clock3, settings: Settings,
    'ai-usage': ChartNoAxesCombined, 'ai-routing': Settings, 'ai-preview': MessagesSquare,
};

interface NavigationProps {
    brand: StaffBrand;
    groups: SectionGroup[];
    pathname: string;
    loading: boolean;
    user: { fullName: string | null; email: string; role: string | null } | null;
    onSignOut: () => void;
    onClose?: () => void;
}

export function ConsoleNavigation({ groups, pathname, loading, user, brand, onSignOut, onClose }: NavigationProps) {
    const logoBrand = brand === 'All' ? 'CheapestGo' : brand;
    const planned = groups.flatMap(g => g.sections.filter(s => !s.built));
    const onPlannedPage = planned.some(s => pathname === `/${s.slug}`);
    const name = user?.fullName?.trim() || user?.email || 'Staff account';

    const row = (section: Section) => {
        const Icon = icons[section.slug] ?? BookOpenCheck;
        const href = `/${section.slug}`;
        const active = pathname === href || (section.slug !== '' && pathname.startsWith(`${href}/`));
        return (
            <li key={section.slug}>
                <Link href={href} onClick={onClose} aria-current={active ? 'page' : undefined}
                    className={`group/nav relative flex min-h-9 items-center gap-3 rounded-lg px-3 text-[13px] font-medium transition-colors ${active ? 'bg-secondary text-secondary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground'}`}>
                    {active && <span aria-hidden className="absolute inset-y-2 -left-3 w-[3px] rounded-r-full bg-primary" />}
                    <Icon size={16} strokeWidth={active ? 2 : 1.75} aria-hidden
                        className={active ? 'text-primary' : 'text-muted-foreground/80 transition-colors group-hover/nav:text-foreground'} />
                    {section.label}
                </Link>
            </li>
        );
    };

    return (
        <div className="side-rail flex h-full min-h-0 w-full flex-col">
            <div className="flex h-16 shrink-0 items-center justify-between px-5 lg:h-[4.5rem]">
                <Link href="/" onClick={onClose} aria-label={`${logoBrand} staff home`}><Brand brand={logoBrand} /></Link>
                {onClose && <button type="button" onClick={onClose} aria-label="Close navigation" className="rounded-md p-2 hover:bg-accent"><X size={19} /></button>}
            </div>
            <nav aria-label="Staff navigation" className="min-h-0 flex-1 space-y-6 overflow-y-auto px-3 pt-2 pb-5">
                {loading && <p role="status" className="px-3 text-sm text-muted-foreground">Loading workspace…</p>}
                {groups.map(group => {
                    const ready = group.sections.filter(s => s.built);
                    return ready.length > 0 && (
                        <div key={group.label}>
                            <h2 className="mb-1.5 px-3 text-[11px] font-semibold tracking-[0.08em] text-muted-foreground/75 uppercase">{group.label}</h2>
                            <ul className="space-y-0.5">{ready.map(row)}</ul>
                        </div>
                    );
                })}
                {planned.length > 0 && (
                    <details open={onPlannedPage || undefined} className="group border-t border-border pt-2">
                        <summary className="flex min-h-10 w-full items-center justify-between rounded-md px-3 text-xs font-medium text-muted-foreground hover:bg-accent">
                            Planned sections <ChevronRight size={14} className="group-open:rotate-90" />
                        </summary>
                        <ul className="space-y-0.5">{planned.map(row)}</ul>
                    </details>
                )}
                {!loading && groups.length === 0 && <p className="px-3 text-sm text-muted-foreground">This account has no staff permissions.</p>}
            </nav>
            <AppearanceSelect />
            <div className="mx-3 mb-3 flex shrink-0 items-center gap-2.5 rounded-xl border bg-muted/50 px-3 py-2.5">
                <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-primary to-indigo-500 text-sm font-semibold text-white uppercase shadow-sm">{name.slice(0, 1)}</span>
                <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium" title={name}>{name}</p>
                    {user?.role && <p className="truncate text-xs text-muted-foreground capitalize">{user.role.replaceAll('_', ' ')}</p>}
                </div>
                <button onClick={onSignOut} type="button" aria-label="Sign out" title="Sign out" className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-card hover:text-destructive"><LogOut size={16} /></button>
            </div>
        </div>
    );
}
