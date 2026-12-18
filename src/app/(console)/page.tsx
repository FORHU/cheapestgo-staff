'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
    ArrowRight, BadgePercent, Banknote, CalendarDays, Inbox, RefreshCw, UsersRound,
    type LucideIcon,
} from 'lucide-react';

import { landingFor } from '@/shared/nav/sections';
import { useStaffBrand } from '@/shared/nav/BrandScope';
import { useSession } from '@/shared/auth/useSession';
import { isStaffAdmin } from '@/shared/auth/permissions';
import { ApiError } from '@/shared/lib/http';
import { Button } from '@/shared/components/ui/button';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { useStats } from '@/features/dashboard/hooks/queries';
import { count, money } from '@/features/dashboard/lib/format';
import { RecentBookings } from '@/features/dashboard/components/RecentBookings';
import { DashboardCharts } from '@/features/dashboard/components/DashboardCharts';
import { InboxList } from '@/features/support/components/InboxList';
import { useInbox } from '@/features/support/hooks/queries';

// Sign-in can land any staff member here. Mount each query only after its permission is known.
export default function Dashboard() {
    const router = useRouter();
    const { can, loading, user } = useSession();
    const landing = loading ? null : landingFor(can);
    useEffect(() => {
        if (landing && landing !== '/') router.replace(landing);
    }, [landing, router]);
    if (landing !== '/') return null;

    return (
        <div className="console-page">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="page-title">Operations overview</h1>
                {isStaffAdmin(user?.role) && can('system_settings.manage') &&
                    <Button variant="outline" asChild><Link href="/settings#hotel-markup">Manage hotel markup</Link></Button>}
            </div>
            <Stats />
            <DashboardCharts />
            {isStaffAdmin(user?.role) && can('system_settings.manage') && <section className="surface p-5" aria-label="AI workspace">
                <h2 className="section-title">AI workspace</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                    <Button asChild variant="outline"><Link href="/ai-usage">View usage and cost</Link></Button>
                    <Button asChild variant="outline"><Link href="/ai-routing">Manage model routing</Link></Button>
                    <Button asChild variant="outline"><Link href="/ai-preview">Open chat preview</Link></Button>
                </div>
            </section>}
            <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
                {can('support.conversations.view') && <WaitingQueue />}
                {can('bookings.view') && <section className="surface only:col-span-full">
                    <PanelHeader title="Recent bookings" description="The latest hotel and flight reservations." icon={CalendarDays} href="/bookings" action="View bookings" />
                    <RecentBookings />
                </section>}
            </div>
        </div>
    );
}

function WaitingQueue() {
    const queue = useInbox('unassigned', true);
    return <section className="surface only:col-span-full">
        <PanelHeader title="Waiting queue" description="Unassigned conversations in priority order." icon={Inbox} href="/support" action="Open inbox" />
        <InboxList queue={queue} filter="unassigned" limit={5} />
    </section>;
}

function Stats() {
    const { data, isPending, isFetching, isError, error, refetch } = useStats();
    const { can } = useSession();
    const { brand } = useStaffBrand();
    const title = brand === 'All' ? 'Platform totals' : brand + ' totals';
    const refused = error instanceof ApiError && (error.status === 401 || error.status === 403);
    const metrics = [
        { label: 'Bookings', value: data && count(data.totalBookings), icon: CalendarDays, href: can('bookings.view') ? '/bookings' : can('reports.view') ? '/analytics' : null },
        { label: 'Revenue', value: data && (data.salesByCurrency ? data.salesByCurrency.map(s => s.currency + ' ' + Number(s.amount).toLocaleString(undefined, { maximumFractionDigits: 2 })).join(' · ') || 'No recorded sales' : money(data.totalRevenue, data.currency)), unit: data?.salesByCurrency ? undefined : data?.currency, icon: Banknote, href: can('reports.view') ? '/revenue' : null },
        ...(brand === 'All' ? [{ label: 'Registered accounts', value: data && count(data.activeUsers), icon: UsersRound, href: can('users.view') ? '/customers' : null },
        { label: 'Hotel deals', value: data && count(data.hotelDeals), icon: BadgePercent, href: can('suppliers.view') ? '/deals' : null }] : []),
    ];

    return (
        <section aria-label={title} aria-busy={isFetching}>
            <header className="mb-3 flex items-center justify-between gap-3">
                <h2 className="meta-label text-muted-foreground">{title}</h2>
                <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={() => refetch()} disabled={isFetching}>
                    <RefreshCw className={isFetching ? 'animate-spin' : ''} />{isFetching ? 'Updating' : 'Refresh totals'}
                </Button>
            </header>
            {isError ? <p role="alert" className="surface px-5 py-5 text-sm text-destructive">
                {refused ? 'This account may not read these figures.' : 'Platform totals could not be read.'}
            </p> : <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {metrics.map(({ label, value, unit, icon: Icon, href }) => (
                    <div key={label} className="surface group relative min-w-0 p-5 transition-[box-shadow,border-color] hover:border-border-strong hover:shadow-[var(--raised-shadow)] sm:p-6">
                        <dt className="flex items-center justify-between gap-3 text-sm font-medium text-muted-foreground">
                            {href ? <Link href={href} aria-label={'View ' + label.toLowerCase() + ' details'} className="after:absolute after:inset-0 group-hover:text-foreground">{label}</Link> : label}
                            <span className="icon-tile size-10 rounded-xl"><Icon size={18} aria-hidden /></span>
                        </dt>
                        <dd className="mt-4 flex flex-wrap items-baseline gap-2">
                            {isPending ? <Skeleton className="h-9 w-28" /> : <>
                                <span className={`leading-tight font-semibold tracking-[-0.035em] wrap-anywhere tabular-nums ${String(value ?? '').length > 16 ? 'text-xl' : 'text-[1.75rem] sm:text-3xl'}`}>{value}</span>
                                {unit && <span className="text-xs font-medium text-muted-foreground">{unit}</span>}
                            </>}
                        </dd>
                    </div>
                ))}
            </dl>}
        </section>
    );
}

function PanelHeader({ title, description, icon: Icon, href, action }: {
    title: string; description: string; icon: LucideIcon; href: string; action: string;
}) {
    return (
        <header className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-5 sm:px-5">
            <div className="flex items-center gap-3">
                <span className="icon-tile"><Icon size={18} aria-hidden /></span>
                <div><h2 className="section-title">{title}</h2><p className="mt-1 text-xs text-muted-foreground">{description}</p></div>
            </div>
            <Link href={href} className="inline-flex items-center gap-1.5 rounded-md py-1.5 text-xs font-semibold text-primary hover:underline">
                {action}<ArrowRight size={14} aria-hidden />
            </Link>
        </header>
    );
}
