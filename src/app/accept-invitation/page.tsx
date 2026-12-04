import type { Metadata } from 'next';
import { StaffAuthShell } from '@/shared/components/StaffAuthShell';
import { AcceptForm } from './AcceptForm';

export const metadata: Metadata = { title: 'Accept staff invitation', referrer: 'no-referrer' };

export default async function AcceptInvitation({ searchParams }: {
    searchParams: Promise<{ token?: string | string[] }>;
}) {
    const { token } = await searchParams;
    return <StaffAuthShell><AcceptForm token={typeof token === 'string' ? token : ''} /></StaffAuthShell>;
}
