'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { incidentLabel, useOpenIncidents } from '@/features/monitoring/incidentFeed';
import { useMonitor } from '@/features/monitoring/Controls';
import { useDepartmentQueue } from '@/features/support/hooks/escalations';
import { useInbox } from '@/features/support/hooks/queries';
import { useStaffBrand } from './BrandScope';
import { useSession } from '@/shared/auth/useSession';

type Notice = { key: string; title: string; detail: string; href: string };
const incidentPage = '/monitoring/incidents';

export function NotificationBell() {
    const { can, user } = useSession();
    return user ? (
        <Notifications
            key={user.id}
            userId={user.id}
            incidents={can('monitoring.incidents.manage')}
            inbox={can('support.conversations.view')}
            department={can('support.escalations.receive')}
        />
    ) : null;
}

function Notifications({
    userId,
    incidents,
    inbox,
    department,
}: {
    userId: string;
    incidents: boolean;
    inbox: boolean;
    department: boolean;
}) {
    const refresh = usePathname() === incidentPage ? 0 : 60_000;
    const { brand, hasAirangGoApi } = useStaffBrand();
    const both = brand === 'All' && hasAirangGoApi;
    const openIncidents = useOpenIncidents(incidents, 1, refresh);
    const live = useMonitor<{
        rows: { name: string; severity?: string; state: string; time?: string; provider?: string }[];
    }>('incidents', {}, refresh, incidents);
    const otherLive = useMonitor<NonNullable<typeof live.data>>('incidents', { brand: 'AirangGo' }, refresh, incidents && both);
    const { can } = useSession();
    const queue = useInbox('unassigned', inbox, can('support.conversations.reply') ? false : 60_000);
    const escalations = useDepartmentQueue('open', 1, department);
    const storageKey = 'staff-notifications-read/' + userId;
    const [seen, setSeen] = useState<string[]>([]);
    const [open, setOpen] = useState(false);
    const root = useRef<HTMLDivElement>(null),
        trigger = useRef<HTMLButtonElement>(null);
    useEffect(() => {
        try {
            const stored: unknown = JSON.parse(localStorage.getItem(storageKey) || '[]');
            if (Array.isArray(stored)) setSeen(stored.filter((s): s is string => typeof s === 'string'));
        } catch {
            /* A private browser can still use the bell for this session. */
        }
    }, [storageKey]);
    useEffect(() => {
        if (!open) return;
        const outside = (e: PointerEvent) => {
            if (!root.current?.contains(e.target as Node)) setOpen(false);
        };
        const escape = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setOpen(false);
                trigger.current?.focus();
            }
        };
        document.addEventListener('pointerdown', outside);
        document.addEventListener('keydown', escape);
        return () => {
            document.removeEventListener('pointerdown', outside);
            document.removeEventListener('keydown', escape);
        };
    }, [open]);
    function read(keys: string[]) {
        const next = [...new Set([...seen, ...keys])].slice(-600);
        setSeen(next);
        try {
            localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
            /* Session state is enough. */
        }
    }
    const notices: Notice[] = [];
    const recorded = incidents ? (openIncidents.data?.rows ?? []).filter((r) => r.id && r.alertname) : [];
    for (const r of recorded)
        notices.push({
            key: 'incident/' + r.id + '/' + r.first_seen,
            title: incidentLabel(r.alertname),
            detail: [incidentLabel(r.severity), r.service, incidentLabel(r.status)].filter(Boolean).join(' · '),
            href: incidentPage + '#open-incidents',
        });
    for (const feed of both ? [live.data, otherLive.data] : [live.data]) {
        for (const r of incidents ? (feed?.rows ?? []) : []) {
            if (!r.name) continue;
            notices.push({
                key: ['live', feed?.local?.brand ?? brand, r.name, r.provider, feed?.local?.started ?? r.time].join('/'),
                title: r.name,
                detail: [feed?.local?.brand, r.severity, 'Live check', r.state].filter(Boolean).join(' · '),
                href: incidentPage + '#live-alerts',
            });
        }
    }
    for (const r of department ? (escalations.data?.items ?? []) : [])
        notices.push({
            key: 'escalation/' + r.id,
            title: 'Department escalation',
            detail: r.department + ' · Open',
            href: '/escalations',
        });
    for (const r of inbox ? (queue.data ?? []) : [])
        notices.push({
            key: 'chat/' + r.id + '/' + r.updatedAt,
            title: 'Chat waiting for assignment',
            detail: r.reference,
            href: '/support?conversation=' + encodeURIComponent(r.id),
        });
    const unread = notices.filter((n) => !seen.includes(n.key)).length;
    const failed =
        (incidents && (openIncidents.isError || live.isError || (both && otherLive.isError))) ||
        (inbox && queue.isError) ||
        (department && escalations.isError);
    const loading =
        (incidents && (openIncidents.isPending || live.isPending || (both && otherLive.isPending))) ||
        (inbox && queue.isPending) ||
        (department && escalations.isPending);
    return (
        <div
            ref={root}
            className="relative shrink-0"
            onBlur={(e) => {
                if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
            }}
        >
            <button
                ref={trigger}
                type="button"
                aria-expanded={open}
                aria-controls={open ? 'staff-notifications' : undefined}
                aria-label={'Notifications' + (unread ? ', ' + unread + ' unread' : '')}
                className="relative grid size-9 place-items-center rounded-lg border bg-card text-muted-foreground shadow-xs transition-colors hover:bg-muted hover:text-foreground"
                onClick={() => setOpen(!open)}
            >
                <Bell size={19} aria-hidden />
                {unread > 0 && (
                    <span
                        aria-hidden
                        className="absolute -right-1.5 -top-1.5 rounded-full bg-primary px-1.5 text-[10px] font-bold leading-4 text-primary-foreground ring-2 ring-card"
                    >
                        {unread > 99 ? '99+' : unread}
                    </span>
                )}
            </button>
            {open && (
                <section
                    id="staff-notifications"
                    aria-label="Notifications"
                    className="absolute right-0 top-full z-40 mt-2 max-h-[65dvh] w-80 max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-xl border bg-popover shadow-[var(--raised-shadow)]"
                >
                    <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
                        <h2 className="font-semibold">Notifications</h2>
                        {unread > 0 && (
                            <button className="text-xs font-medium text-primary hover:underline" onClick={() => read(notices.map((n) => n.key))}>
                                Mark all as read
                            </button>
                        )}
                    </div>
                    {failed && (
                        <p role="status" className="p-3 text-sm">
                            Some activity could not be loaded.
                        </p>
                    )}
                    {loading && <p className="p-3 text-sm">Checking for activity…</p>}
                    {!loading && !failed && !notices.length && <p className="p-3 text-sm">You’re all caught up.</p>}
                    <ul className="divide-y">
                        {notices.map((n) => (
                            <li key={n.key}>
                                <Link
                                    href={n.href}
                                    onClick={() => {
                                        read([n.key]);
                                        setOpen(false);
                                    }}
                                    className="block px-4 py-3 transition-colors hover:bg-muted"
                                >
                                    <span className="text-sm font-medium">
                                        {!seen.includes(n.key) && (
                                            <span
                                                aria-label="Unread"
                                                className="mr-2 inline-block size-2 rounded-full bg-primary"
                                            />
                                        )}
                                        {n.title}
                                    </span>
                                    <span className="block text-xs text-muted-foreground">{n.detail}</span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                    {incidents && openIncidents.data?.hasMore && (
                        <Link
                            className="block border-t px-4 py-3 text-sm font-medium text-primary hover:bg-muted"
                            href={incidentPage + '#open-incidents'}
                            onClick={() => setOpen(false)}
                        >
                            View all {openIncidents.data.total} open incidents
                        </Link>
                    )}
                </section>
            )}
        </div>
    );
}
