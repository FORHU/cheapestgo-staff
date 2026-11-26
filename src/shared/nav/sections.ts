/**
 * What this console covers.
 *
 * One list, because the sidebar, the page titles and the stub for anything unbuilt all have to
 * agree about what exists. A section named in two places is a section that eventually differs
 * in one of them.
 *
 * `built: false` is not a roadmap. It is how `[section]/page.tsx` tells the difference between
 * a section nobody has written yet and a URL somebody mistyped — the first deserves an
 * explanation, the second a 404.
 */
export interface Section {
    slug:  string;
    label: string;
    /** One line, shown on the stub. Say what the screen is for, not what it will look like. */
    blurb: string;
    built: boolean;
}

export interface SectionGroup {
    label:    string;
    sections: Section[];
}

export const NAV: SectionGroup[] = [
    {
        label: 'Overview',
        sections: [
            { slug: '',          label: 'Dashboard',  blurb: 'Where the day stands.', built: true },
            { slug: 'analytics', label: 'Analytics',  blurb: 'Traffic and conversion across both brands.', built: false },
            { slug: 'revenue',   label: 'Revenue',    blurb: 'What was earned, by product and by brand.', built: false },
        ],
    },
    {
        label: 'Commerce',
        sections: [
            { slug: 'bookings',       label: 'Bookings',       blurb: 'Every reservation, across hotels, flights and golf.', built: false },
            { slug: 'payments',       label: 'Payments',       blurb: 'Charges and refunds as Stripe reports them.', built: false },
            { slug: 'reconciliation', label: 'Reconciliation', blurb: 'Charges that succeeded with no booking behind them.', built: false },
        ],
    },
    {
        label: 'Catalogue',
        sections: [
            { slug: 'deals',        label: 'Deals',        blurb: 'Curated offers the landing pages read.', built: false },
            { slug: 'destinations', label: 'Destinations', blurb: 'The places we present, and their content.', built: false },
            { slug: 'golf',         label: 'Golf',         blurb: 'Courses, tee times and their bookings.', built: false },
            { slug: 'reviews',      label: 'Reviews',      blurb: 'What guests said, as the supplier sends it.', built: false },
        ],
    },
    {
        label: 'Suppliers',
        sections: [
            { slug: 'suppliers',   label: 'Health',      blurb: 'Whether each supplier is answering, and how fast.', built: false },
            { slug: 'travelgatex', label: 'TravelgateX', blurb: 'Hotel supply: credentials, context, and what it returns.', built: false },
            { slug: 'duffel',      label: 'Duffel',      blurb: 'Flight supply, including the balance that stops sales.', built: false },
        ],
    },
    {
        label: 'People',
        sections: [
            { slug: 'customers', label: 'Customers', blurb: 'Accounts, their trips and their history.', built: false },
            { slug: 'users',     label: 'Staff',     blurb: 'Who works here and what they may do.', built: false },
            { slug: 'support',   label: 'Support',   blurb: 'Conversations, read-only. Answering happens on the support host.', built: true },
        ],
    },
    {
        label: 'Platform',
        sections: [
            { slug: 'mobile',        label: 'Mobile',        blurb: 'Release state and what each build shipped with.', built: false },
            { slug: 'communication', label: 'Communication', blurb: 'Email and notification templates.', built: false },
            { slug: 'crons',         label: 'Scheduled work', blurb: 'What runs, when it last ran, and what it said.', built: false },
            { slug: 'settings',      label: 'Settings',      blurb: 'Branding and configuration, per brand.', built: false },
        ],
    },
];

const BY_SLUG = new Map(NAV.flatMap(g => g.sections).map(s => [s.slug, s]));

/** Null for a slug this console has never heard of — which is a 404, not a stub. */
export const sectionFor = (slug: string): Section | null => BY_SLUG.get(slug) ?? null;
