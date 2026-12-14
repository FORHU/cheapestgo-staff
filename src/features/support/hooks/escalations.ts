'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as api from '../api/escalations';
import { useSession } from '@/shared/auth/useSession';

const keys = ['desk', 'escalations'] as const;
// Department handoffs are private. Refresh active panels without sending a customer chat event.
export function useThreadEscalations(id: string, enabled: boolean) {
    return useQuery({ queryKey: [...keys, 'thread', id], enabled, refetchInterval: 10_000,
        queryFn: ({ signal }) => api.getEscalations(id, signal) });
}

export function useDepartmentQueue(status: api.EscalationStatus, page: number, enabled = true) {
    const { user } = useSession();
    return useQuery({ queryKey: [...keys, 'queue', status, page, user?.id], refetchInterval: 10_000, enabled: enabled && !!user,
        queryFn: ({ signal }) => api.getDepartmentQueue(status, page, signal) });
}

function useRefreshEscalations() {
    const client = useQueryClient();
    return async () => {
        await client.cancelQueries({ queryKey: keys });
        await client.invalidateQueries({ queryKey: keys });
    };
}

export function useEscalate(id: string) {
    const refresh = useRefreshEscalations();
    return useMutation({ mutationFn: (input: { department: api.Department; reason: string }) => api.escalate(id, input),
        onSettled: refresh });
}

export function useHandleEscalation() {
    return useMutation({ mutationFn: api.markHandled, onSettled: useRefreshEscalations() });
}
