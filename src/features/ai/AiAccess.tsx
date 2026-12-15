'use client';

import type { ReactNode } from 'react';
import { useSession } from '@/shared/auth/useSession';
import { isAiAdmin } from '@/shared/auth/permissions';

export function AiAccess({ children }: { children: ReactNode }) {
    const { loading, user, can } = useSession();
    if (loading) return null;
    if (!isAiAdmin(user?.role) || !can('system_settings.manage')) {
        return <p className="console-page">An administrator account is required for the AI workspace.</p>;
    }
    return <>{children}</>;
}
