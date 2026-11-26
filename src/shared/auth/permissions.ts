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

export const PERMISSIONS = [
    'dashboard.view',
    'users.view', 'users.manage',
    'bookings.view', 'bookings.cancel', 'bookings.modify',
    'payments.view', 'payments.refund', 'payments.refund.approve',
    'suppliers.view', 'suppliers.manage',
    'support.conversations.view', 'support.conversations.reply',
    'support.conversations.assign', 'support.conversations.resolve',
    'staff.view', 'staff.invite', 'staff.manage', 'staff.permissions.manage',
    'audit_logs.view', 'reports.view', 'system_settings.manage',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

/**
 * A role is a bundle of permissions, not an identity the code branches on.
 *
 * Nothing in this console should ever ask "is this an admin". It asks whether they hold the
 * permission the screen needs, so that moving a permission between roles — which is a thing
 * the business does — never means editing a component.
 *
 * Until the API returns a permission list of its own, this is the mapping. The moment it does,
 * `useSession` reads that instead and this becomes the fallback for a stale token.
 */
const BY_ROLE: Record<string, readonly Permission[]> = {
    super_admin: PERMISSIONS,
    admin: PERMISSIONS,

    /**
     * An Agent answers customers and does nothing else. Note `support.conversations.*` in full
     * and `bookings.view` beside it: an agent cannot help with a booking they cannot see, and
     * the question "where is my confirmation" is most of the queue.
     */
    support_agent: [
        'support.conversations.view',
        'support.conversations.reply',
        'support.conversations.resolve',
        'bookings.view',
    ],

    support_manager: [
        'support.conversations.view',
        'support.conversations.reply',
        'support.conversations.assign',
        'support.conversations.resolve',
        'bookings.view',
        'staff.view',
        'reports.view',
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
