/**
 * What a member of staff may do, as this console understands it.
 *
 * **This is not enforcement.** Every list here decides what is *drawn* — which sections appear,
 * whether a reply box is rendered. The API decides what may actually happen, per request, and
 * is the only thing standing between an Agent and a refund. A console that hides a button has
 * hidden a button; the endpoint behind it is still a URL.
 *
 * It is kept because the alternative is worse, not because it is a boundary: a Support Agent
 * shown a Payments tab that 403s on arrival learns that the app is broken rather than that the
 * screen is not theirs.
 */

export const isStaffAdmin = (role?: string | null) => role === 'admin' || role === 'super_admin';

export const PERMISSIONS = [
    'monitoring.summary.view', 'monitoring.diagnostics.view', 'monitoring.incidents.manage', 'monitoring.rules.manage',
    'dashboard.view',
    'users.view', 'users.manage',
    'bookings.view', 'bookings.cancel', 'bookings.modify',
    'payments.view', 'payments.refund', 'payments.refund.request', 'payments.refund.approve', 'payments.refund.execute',
    'suppliers.view', 'suppliers.manage',
    'support.conversations.view', 'support.conversations.reply',
    'support.conversations.assign', 'support.conversations.resolve',
    'support.conversations.escalate', 'support.escalations.receive',
    'staff.view', 'staff.invite', 'staff.manage', 'staff.permissions.manage',
    'audit_logs.view', 'reports.view', 'system_settings.manage',
    // The catalogue the storefront sells from (deals, promo codes, destinations), as api-v2 names it.
    'content.view', 'content.manage',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

/** Narrow an unvalidated value — the API's own response — to a known permission. */
export function isPermission(value: unknown): value is Permission {
    return typeof value === 'string' && (PERMISSIONS as readonly string[]).includes(value);
}

/**
 * A role is a bundle of permissions, not an identity the code branches on.
 *
 * Nothing in this console should ever ask "is this an admin". It asks whether they hold the
 * permission the screen needs, so that moving a permission between roles — which is a thing
 * the business does — never means editing a component.
 *
 * The API returns a permission list of its own now (#107) and `useSession` reads that first;
 * this stays as the fallback for whatever that response doesn't cover yet — a cached response
 * from before #107 shipped, or a role this map knows about before the API does.
 */
// A legacy /auth/me cannot advertise the department escalation endpoints.
const adminPermissions = PERMISSIONS.filter(permission => !permission.startsWith('monitoring.') && permission !== 'support.conversations.assign'
    && permission !== 'support.conversations.reply'
    && permission !== 'support.conversations.escalate' && permission !== 'support.escalations.receive'
    && permission !== 'payments.refund.request' && permission !== 'payments.refund.execute');
const BY_ROLE: Record<string, readonly Permission[]> = {
    super_admin: adminPermissions,
    admin: adminPermissions,

    /**
     * An Agent answers customers and does nothing else — one row in the sidebar, the inbox.
     *
     * `bookings.view` used to be here, on the reasoning that an agent cannot help with a booking
     * they cannot see. True, but that permission is what `sections.ts` gates the **Bookings
     * browser and the Golf tab** on, so it bought the ability to answer "where is my
     * confirmation" by handing over every reservation in the business and the tee-time
     * catalogue beside it.
     *
     * The narrow read is already server-side and already scoped:
     * `GET /admin/support/conversations/:id/bookings` answers with the trips linked to the
     * conversation in front of them, which is the whole of what the question needs. The
     * permission that gates showing it belongs with the panel that shows it — #114's customer
     * context panel — rather than being declared here ahead of anything reading it.
     */
    support_agent: [
        'support.conversations.view',
        'support.conversations.reply',
        'support.conversations.resolve',
    ],

    support_manager: [
        'support.conversations.view',
        'support.conversations.reply',
        'support.conversations.assign',
        'support.conversations.resolve',
    ],

    finance_manager: [
        'dashboard.view',
        'bookings.view',
        'payments.view', 'payments.refund', 'payments.refund.approve',
        'reports.view', 'audit_logs.view',
        'support.conversations.view',
    ],

    operations_manager: [
        'dashboard.view',
        'bookings.view', 'bookings.cancel', 'bookings.modify',
        'suppliers.view', 'suppliers.manage',
        'support.conversations.view',
    ],

    auditor: ['dashboard.view', 'bookings.view', 'payments.view', 'audit_logs.view', 'reports.view'],

    /** A customer who reached a staff URL. Nothing, including the dashboard. */
    user: [],
};

/** Everything the role may do. An unknown role is given nothing, never everything. */
export function permissionsFor(role: string | null | undefined): readonly Permission[] {
    if (!role) return [];
    return BY_ROLE[role] ?? [];
}

export function holds(
    granted: readonly Permission[] | undefined,
    permission: Permission,
): boolean {
    return granted?.includes(permission) ?? false;
}

/**
 * What `useSession` actually draws from (#107).
 *
 * The API's list wins whenever `/auth/me` sent one — including an empty array, which is a
 * real answer ("this role holds nothing"), not a missing one. `BY_ROLE` only runs for a
 * response that predates this field entirely (`undefined`), never to second-guess a list the
 * API did send.
 *
 * Anything in the API's list that isn't in `PERMISSIONS` is dropped rather than trusted blind —
 * the backend may know a permission before this console's own catalog is redeployed to match,
 * and granting an unrecognised string would mean drawing a button for a screen that doesn't
 * exist here yet.
 */
export function resolvePermissions(
    apiPermissions: readonly string[] | undefined,
    role: string | null | undefined,
): readonly Permission[] {
    if (apiPermissions) return apiPermissions.filter(isPermission);
    return permissionsFor(role);
}
