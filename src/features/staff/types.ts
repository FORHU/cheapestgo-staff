/**
 * One account as `GET /admin/users` reports it.
 *
 * **This endpoint returns every account, not only staff.** Its query is `FROM users` with no
 * role predicate, so customers arrive in the same list — on this database today, one of the two
 * rows is a customer. The Staff screen therefore narrows by `role` itself; see the note in
 * `staff.api.ts`.
 */
export interface StaffMember {
    id: string;
    /** First and last name joined, or the email's local part when no name is stored. */
    fullName: string;
    email: string;
    /**
     * The raw value of `users.role`. Free text in the database rather than an enum — api-v2
     * substitutes `'user'` for a null — so it is displayed exactly as stored and never mapped
     * to a prettier name this console invented.
     */
    role: string;
    /** Derived by api-v2 from `banned_at`, not a column. */
    isBanned: boolean;
    createdAt: string;
}

export interface StaffResponse {
    users: StaffMember[];
    total: number;
}

/**
 * What the list is narrowed to.
 *
 * `'staff'` means every role except `user`; `'all'` includes customers; anything else is a
 * literal role value taken from the data. No role in api-v2 is named `staff` or `all`, so the
 * three cannot collide.
 */
export type StaffScope = 'staff' | 'all' | (string & {});

export type StaffStatus = 'any' | 'active' | 'banned';

export const staffRoles = {
    support_agent: 'Support Agent', support_manager: 'Support Manager', admin: 'Administrator',
    monitoring_reader: 'Monitoring Reader', finance_manager: 'Finance Manager', operations_manager: 'Operations Manager',
} as const;
export type StaffRole = keyof typeof staffRoles;
export const accountRoles = { ...staffRoles, user: 'Customer' };
export function roleName(role: string) {
    return Object.hasOwn(accountRoles, role) ? accountRoles[role as keyof typeof accountRoles] : role;
}

/** API #113 introduces both department roles and the escalation grants in one migration.
 * Older APIs have no role-catalog endpoint. They accept the original three staff roles. */
export function availableStaffRoles(permissions: readonly string[] | undefined, members: StaffMember[] = []): StaffRole[] {
    const roles: StaffRole[] = ['support_agent', 'support_manager', 'admin'];
    if (permissions?.includes('support.conversations.escalate') || permissions?.includes('support.escalations.receive')
        || members.some(m => m.role === 'finance_manager' || m.role === 'operations_manager')) {
        roles.push('finance_manager', 'operations_manager');
    }
    if (permissions?.some(p => p.startsWith('monitoring.')) || members.some(m => m.role === 'monitoring_reader')) roles.push('monitoring_reader');
    return roles;
}

export interface StaffSession {
    id: string;
    created_at: string;
    expires_at: string;
    user_agent: string | null;
}

export interface Invitation {
    id: string;
    email: string;
    role: string;
    expiresAt: string;
}
