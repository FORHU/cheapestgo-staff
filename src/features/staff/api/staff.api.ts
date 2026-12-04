import { http } from '@/shared/lib/http';
import type { Invitation, StaffResponse, StaffRole, StaffSession } from '@/features/staff/types';

/**
 * Every account the endpoint will return, in one read.
 *
 * `GET /admin/users` takes no parameters — its handler's request argument is named `_req`. No
 * page, no search, no role filter: it answers `ORDER BY created_at DESC LIMIT 500` and that is
 * the whole contract. So this fetches once and the screen narrows the result itself, which is
 * sound here for the same reason it is on Customers and would not be on Bookings: the client
 * already holds everything the API will give for this view, so a filter cannot hide a row the
 * server withheld.
 *
 * Returned bare — no `{ success, data }` envelope, unlike the support desk and payments routes.
 *
 * **It is not a staff endpoint.** The query is `FROM users` with no role predicate, so every
 * customer comes back too. Nothing server-side distinguishes the two, so the Staff screen
 * filters on `role` and says in the UI that it is doing so. Treating the raw response as "the
 * staff list" would put customers on a page about who works here.
 */
export function fetchStaff(): Promise<StaffResponse> {
    return http.get<StaffResponse>('/admin/users');
}

export function inviteStaff(email: string, role: StaffRole) {
    return http.post<{ invitation: Invitation }>('/admin/staff/invitations', { email, role });
}

export function acceptInvitation(token: string, password: string) {
    return http.post('/auth/staff/accept-invitation', { token, password });
}

export function changeRole(id: string, role: StaffRole | 'user') {
    return http.post(`/admin/users/${id}/promote`, { role });
}

export function setSuspended(id: string, suspended: boolean) {
    return http.post(`/admin/users/${id}/${suspended ? 'ban' : 'unban'}`);
}

export function listSessions(id: string, signal: AbortSignal) {
    return http.get<{ sessions: StaffSession[] }>(`/admin/staff/${id}/sessions`, signal);
}

export function endSession(id: string, sessionId: string) {
    return http.delete(`/admin/staff/${id}/sessions/${sessionId}`);
}
