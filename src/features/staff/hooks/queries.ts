'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { fetchStaff } from '@/features/staff/api/staff.api';

export const staffKeys = {
    all: ['staff'] as const,
    list: () => [...staffKeys.all, 'list'] as const,
};

export function useStaff(enabled: boolean, email?: string) {
    const [settledEmail, setSettledEmail] = useState(email);
    useEffect(() => {
        if (!email) return;
        const timer = setTimeout(() => setSettledEmail(email), 250);
        return () => clearTimeout(timer);
    }, [email]);

    return useQuery({
        queryKey: email ? [...staffKeys.list(), email] : staffKeys.list(),
        queryFn: ({ signal }) => fetchStaff(email, signal),
        staleTime: 60_000,
        enabled: enabled && (!email || email === settledEmail),
    });
}
