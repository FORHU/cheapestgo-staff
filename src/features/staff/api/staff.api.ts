import { http } from '@/shared/lib/http';
import type { Invitation, StaffResponse, StaffRole, StaffSession } from '@/features/staff/types';

/** The newest 500 accounts, or an exact email lookup across the entire directory. */
export function fetchStaff(email?: string, signal?: AbortSignal): Promise<StaffResponse> {
    const query = email ? `?${new URLSearchParams({ email })}` : '';
    return http.get<StaffResponse>(`/admin/users${query}`, signal);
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
