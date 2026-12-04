import { http } from '@/shared/lib/http';

export const departments = { support_manager: 'Support Manager', finance: 'Finance', operations: 'Operations' } as const;
export type Department = keyof typeof departments;
export type EscalationStatus = 'open' | 'handled';

export interface Escalation {
    id: string;
    conversationId: string;
    reference: string;
    department: Department;
    reason: string;
    status: EscalationStatus;
    createdAt: string;
    requestedBy: string | null;
    handledAt: string | null;
    handledBy: string | null;
}
interface DepartmentQueue { department: Department; items: Escalation[]; hasMore: boolean }
const root = '/admin/support';

export async function getEscalations(id: string, signal: AbortSignal) {
    return (await http.get<{ data: Escalation[] }>(`${root}/conversations/${id}/escalations`, signal)).data;
}
export function escalate(id: string, input: { department: Department; reason: string }) {
    return http.post(`${root}/conversations/${id}/escalations`, input);
}
export async function getDepartmentQueue(status: EscalationStatus, page: number, signal: AbortSignal) {
    return (await http.get<{ data: DepartmentQueue }>(`${root}/escalations?status=${status}&page=${page}`, signal)).data;
}
export function markHandled(id: string) {
    return http.post(`${root}/escalations/${id}/handle`);
}
