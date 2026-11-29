import { Badge } from '@/shared/components/ui/badge';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { cn } from '@/shared/lib/utils';
import type { StaffMember } from '@/features/staff/types';

function day(value: string) {
    const parsed = new Date(value);
    return isNaN(parsed.getTime())
        ? '—'
        : parsed.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

const COLUMNS = ['Name', 'Email', 'Role', 'Status', 'Joined'];

export function StaffTable({ rows }: { rows: StaffMember[] }) {
    return (
        <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
                <thead className="border-b bg-muted/40">
                    <tr>
                        {COLUMNS.map(c => (
                            <th
                                key={c}
                                scope="col"
                                className="px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground"
                            >
                                {c}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y">
                    {rows.map(u => (
                        <tr key={u.id} className="hover:bg-accent/40">
                            <td className="max-w-[16rem] truncate px-3 py-2">{u.fullName}</td>
                            <td className="max-w-[20rem] truncate px-3 py-2 text-muted-foreground" title={u.email}>
                                {u.email}
                            </td>
                            {/* Shown exactly as the database stores it. `support_agent` is what
                                `permissions.ts` keys on, so prettifying it here would make the
                                screen disagree with the thing that grants access. A customer
                                account carries `user`, and is dimmed to say it is not staff. */}
                            <td className="whitespace-nowrap px-3 py-2">
                                <Badge
                                    variant="outline"
                                    className={cn('font-normal font-mono text-xs',
                                        u.role === 'user' && 'text-muted-foreground')}
                                >
                                    {u.role}
                                </Badge>
                            </td>
                            <td className="px-3 py-2">
                                <Badge
                                    variant="outline"
                                    className={cn('font-normal',
                                        u.isBanned && 'text-destructive border-destructive/30')}
                                >
                                    {u.isBanned ? 'banned' : 'active'}
                                </Badge>
                            </td>
                            <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">{day(u.createdAt)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export function StaffTableSkeleton() {
    return (
        <div className="space-y-2 rounded-lg border p-3">
            {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-9 w-full" />)}
        </div>
    );
}
