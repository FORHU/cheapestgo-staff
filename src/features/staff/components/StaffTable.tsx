import { Badge } from '@/shared/components/ui/badge';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { cn } from '@/shared/lib/utils';
import { roleName, type StaffMember } from '@/features/staff/types';

function day(value: string) {
    const parsed = new Date(value);
    return isNaN(parsed.getTime())
        ? '—'
        : parsed.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

const COLUMNS = ['Member', 'Role', 'Status', 'Joined'];

export function StaffTable({ rows, onSelect }: { rows: StaffMember[]; onSelect: (id: string) => void }) {
    return (
        <div className="surface overflow-x-auto">
            <table className="w-full text-sm">
                <thead className="border-b bg-muted/40">
                    <tr>
                        {COLUMNS.map(c => (
                            <th
                                key={c}
                                scope="col"
                                className={cn('px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground', c === 'Joined' && 'hidden md:table-cell')}
                            >
                                {c}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y">
                    {rows.map(u => (
                        <tr key={u.id} className="hover:bg-accent/40">
                            <td className="max-w-[10rem] px-3 py-2 sm:max-w-[20rem]">
                                <button className="block max-w-full truncate text-left font-semibold text-primary hover:underline"
                                    onClick={() => onSelect(u.id)}>{u.fullName}</button>
                                <span className="block truncate text-xs text-muted-foreground" title={u.email}>{u.email}</span>
                            </td>
                            <td className="px-3 py-2">
                                <Badge
                                    variant="outline"
                                    className={cn('font-normal text-xs',
                                        u.role === 'user' && 'text-muted-foreground')}
                                >
                                    {roleName(u.role)}
                                </Badge>
                            </td>
                            <td className="px-3 py-2">
                                <Badge
                                    variant="outline"
                                    className={cn('font-normal',
                                        u.isBanned && 'text-destructive border-destructive/30')}
                                >
                                    {u.isBanned ? 'Suspended' : 'Active'}
                                </Badge>
                            </td>
                            <td className="hidden whitespace-nowrap px-3 py-2 text-muted-foreground md:table-cell">{day(u.createdAt)}</td>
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
