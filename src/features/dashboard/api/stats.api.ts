import { http } from '@/shared/lib/http';
import type { DashboardStats } from '@/features/dashboard/types';

/**
 * The overview's one read.
 *
 * Deliberately not unwrapped. `/admin/stats` answers with the object itself, while the support
 * desk's routes answer `{ success, data }` — so reaching for `.data` here, as every other api
 * module in this app correctly does, would hand the screen `undefined` for all five fields.
 */
export function fetchStats(): Promise<DashboardStats> {
    return http.get<DashboardStats>('/admin/stats?brand=All');
}
