import { diagnosticsSections } from '../../features/monitoring/diagnostics-sections';
import { operationsSections } from '../../features/monitoring/operations-sections';
import { isStaffAdmin, type Permission } from '../auth/permissions';

/**
 * What this console covers, and who sees each part of it.
 *
 * One list, because the sidebar, the page titles and the stub for anything unbuilt all have to
 * agree about what exists. A section named in two places is a section that eventually differs
 * in one of them.
 *
 * `needs` is what makes one console serve both populations. A Support Agent signing in sees
 * Support and the bookings they need to answer questions about, and no Payments row at all —
 * not a greyed one, not one that 403s on arrival. The permission is the same string the API
 * checks, so the two cannot drift into disagreeing about who may do what.
 *
 * `built: false` is not a roadmap. It is how `[section]/page.tsx` tells the difference between
 * a section nobody has written yet and a URL somebody mistyped — the first deserves an
 * explanation, the second a 404.
 */
export interface Section {
    slug:  string;
    label: string;
    /** The permission that makes this section visible. No permission, no row. */
    needs: Permission;
    /** One line, shown on the stub. Say what the screen is for, not what it will look like. */
    blurb: string;
    built: boolean;
    adminOnly?: boolean;
}

export interface SectionGroup {
    label:    string;
    sections: Section[];
}

export const NAV: SectionGroup[] = [
    {
        label: 'Overview',
        sections: [
            { slug: '',          label: 'Dashboard', needs: 'dashboard.view', blurb: 'Where the day stands.', built: true },
            { slug: 'analytics', label: 'Analytics', needs: 'reports.view',   blurb: 'Booking, supplier, refund and support performance.', built: true },
            { slug: 'revenue',   label: 'Revenue',   needs: 'reports.view',   blurb: 'What was earned, by product and by brand.', built: true },
            { slug: 'finance',   label: 'Finance',   needs: 'payments.view',  blurb: 'Stripe balance, payouts, disputes and exchange rates.', built: true },
        ],
    },
    {
        label: 'Support',
        sections: [
            { slug: 'support', label: 'Inbox', needs: 'support.conversations.view', blurb: 'Customer conversations, live.', built: true },
            { slug: 'support-reports', label: 'Chat reports', needs: 'reports.view', blurb: 'Chat volume, common issues and staff replies.', built: true },
            { slug: 'escalations', label: 'Escalations', needs: 'support.escalations.receive', blurb: 'Conversations referred to your department.', built: true },
        ],
    },
    {
        label: 'AI workspace',
        sections: [
            { slug: 'ai-usage', label: 'Usage and cost', needs: 'system_settings.manage', adminOnly: true, blurb: 'Models, conversations and estimated spend.', built: true },
            { slug: 'ai-routing', label: 'Model routing', needs: 'system_settings.manage', adminOnly: true, blurb: 'How each assistant chooses a model.', built: true },
            { slug: 'ai-preview', label: 'Chat preview', needs: 'system_settings.manage', adminOnly: true, blurb: 'Test the questions a traveler sees.', built: true },
        ],
    },
    {
        label: 'Commerce',
        sections: [
            { slug: 'bookings',       label: 'Bookings',       needs: 'bookings.view', blurb: 'Every reservation, across hotels, flights and golf.', built: true },
            { slug: 'schedule-changes', label: 'Schedule changes', needs: 'bookings.view', blurb: 'Flights an airline changed after we sold them.', built: true },
            { slug: 'payments',       label: 'Payments',       needs: 'payments.view', blurb: 'Charges and refunds as Stripe reports them.', built: true },
            { slug: 'refunds',        label: 'Refunds',        needs: 'payments.refund.approve', blurb: 'Review refund requests and track their outcome.', built: true },
            { slug: 'reconciliation', label: 'Reconciliation', needs: 'payments.view', blurb: 'Charges that succeeded with no booking behind them.', built: true  },
            { slug: 'pricing',        label: 'Pricing',        needs: 'system_settings.manage', adminOnly: true, blurb: 'Markup rules by brand, route and dates.', built: true },
        ],
    },
    {
        label: 'Catalogue',
        sections: [
            { slug: 'deals',        label: 'Deals',        needs: 'suppliers.view', blurb: 'Curated offers the landing pages read.', built: true },
            { slug: 'destinations', label: 'Destinations', needs: 'suppliers.view', blurb: 'The places we present, and their content.', built: true },
            { slug: 'golf',         label: 'Golf',         needs: 'bookings.view',  blurb: 'Courses, tee times and their bookings.', built: true },
            { slug: 'reviews',      label: 'Reviews',      needs: 'suppliers.view', blurb: 'What guests said, as the supplier sends it.', built: true },
        ],
    },
    {
        label: 'Suppliers',
        sections: [
            { slug: 'suppliers',   label: 'Health',      needs: 'suppliers.view',   blurb: 'Whether each supplier is answering, and how fast.', built: true },
            { slug: 'travelgatex', label: 'TravelgateX', needs: 'suppliers.manage', blurb: 'Hotel supply: credentials, context, and what it returns.', built: true },
            { slug: 'duffel',      label: 'Duffel',      needs: 'suppliers.manage', blurb: 'Flight supply, including the balance that stops sales.', built: true },
        ],
    },
    {
        label: 'People',
        sections: [
            { slug: 'customers', label: 'Customers', needs: 'users.view', blurb: 'Accounts, their trips and their history.', built: true },
            { slug: 'price-alerts', label: 'Price alerts', needs: 'users.view', blurb: 'Fare alerts travellers have set.', built: true },
            { slug: 'users',     label: 'Staff',     needs: 'staff.view', blurb: 'Who works here and what they may do.', built: true },
        ],
    },
    {
        label: 'System Monitoring',
        sections: [
            { slug:'monitoring/overview', label:'Overview', needs:'monitoring.summary.view', blurb:'Request health and platform availability.', built:true },
            ...diagnosticsSections, ...operationsSections,
            { slug:'monitoring/incidents', label:'Alerts & Incidents', needs:'monitoring.incidents.manage', blurb:'Active alerts.', built:true },
            { slug:'monitoring/rules', label:'Alert rules', needs:'monitoring.rules.manage', blurb:'Configured alert rules.', built:true },
        ],
    },
    {
        label: 'Platform',
        sections: [
            { slug: 'audit',         label: 'Audit log',      needs: 'audit_logs.view',        blurb: 'Who did what, including the attempts that were refused.', built: true },
            { slug: 'mobile',        label: 'Mobile',         needs: 'system_settings.manage', blurb: 'Release state and what each build shipped with.', built: true },
            { slug: 'communication', label: 'Communication',  needs: 'system_settings.manage', blurb: 'Email and notification templates.', built: true },
            { slug: 'partner-sign-ins', label: 'Partner sign-ins', needs: 'system_settings.manage', adminOnly: true, blurb: 'Apps and partner accounts that sign travellers in.', built: true },
            { slug: 'crons',         label: 'Scheduled work', needs: 'system_settings.manage', blurb: 'What runs, when it last ran, and what it said.', built: true },
            { slug: 'settings',      label: 'Settings',       needs: 'system_settings.manage', blurb: 'Branding and configuration, per brand.', built: true },
        ],
    },
];

const BY_SLUG = new Map(NAV.flatMap(g => g.sections).map(s => [s.slug, s]));

/** Null for a slug this console has never heard of — which is a 404, not a stub. */
export const sectionFor = (slug: string): Section | null => BY_SLUG.get(slug) ?? null;

/**
 * The navigation as one person sees it, with empty groups dropped.
 *
 * A Support Agent is left with two rows, which is the point: the console is the same build for
 * everyone and a different place to work depending on who signed in.
 */
export function navFor(can: (p: Permission) => boolean, role?: string | null): SectionGroup[] {
    const visible = NAV
        .map(g => ({ ...g, sections: g.sections.filter(s => can(s.needs) && (!s.adminOnly || isStaffAdmin(role))) }))
        .filter(g => g.sections.length > 0);
    const monitoring = visible.find(group => group.label === 'System Monitoring');
    const platform = visible.find(group => group.label === 'Platform');
    const audit = platform?.sections.find(s => s.slug === 'audit');
    if (monitoring && platform && audit) {
        monitoring.sections.push({ ...audit, label: 'Audit Logs' });
        platform.sections = platform.sections.filter(s => s !== audit);
    }
    return visible.filter(group => group.sections.length > 0);
}

/**
 * Where to send someone after sign-in: the first thing they are allowed to see.
 *
 * An Agent must not land on the dashboard. They cannot see it, so the console would open on a
 * refusal — which reads as being locked out of the tool they were told to use.
 */
export function landingFor(can: (p: Permission) => boolean): string {
    const first = navFor(can)[0]?.sections[0];
    return first ? `/${first.slug}` : '/no-access';
}
