import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { http } from '@/shared/lib/http';
import { useSession } from '@/shared/auth/useSession';
import { useStaffBrand } from '@/shared/nav/BrandScope';
import { Button } from '@/shared/components/ui/button';

type Setting = { brand: 'CheapestGo' | 'AirangGo'; enabled: boolean };
type Result = { settings: Setting[] };

export function HotelMarkupSettings() {
    const { user } = useSession();
    const { brand } = useStaffBrand();
    const admin = user?.role === 'admin';
    const cache = useQueryClient();
    const key = ['hotel-markup-settings', user?.id, brand];
    const query = useQuery({
        queryKey: key, enabled: admin, retry: false,
        queryFn: ({ signal }) => http.get<Result>('/admin/settings/hotel-markup', signal, 'no-store'),
    });
    const save = useMutation({
        mutationFn: (change: Setting) => http.patch<Setting>('/admin/settings/hotel-markup', change),
        onSuccess: (saved) => {
            cache.setQueryData<Result>(key, data => data && ({
                settings: data.settings.map(row => row.brand === saved.brand ? saved : row),
            }));
            void cache.invalidateQueries({ queryKey: ['hotel-markup-settings'] });
        },
    });
    if (!admin) return null;
    return (
        <section className="surface space-y-3 p-5" aria-label="Hotel pricing">
            <h2 className="section-title">Hotel markup</h2>
            <p className="text-sm text-muted-foreground">
                Add a markup to new hotel prices. Turning it off offers the supplier price.
                Quotes already issued keep their pricing through checkout.
            </p>
            {query.isPending && <p role="status">Loading hotel pricing…</p>}
            {query.isError && <p role="alert">Hotel pricing could not be loaded. <Button variant="link" onClick={() => query.refetch()}>Try again</Button></p>}
            {query.data?.settings.map(row => (
                <div key={row.brand} className="flex items-center justify-between border-t pt-3">
                    <span className="font-medium">{row.brand}</span>
                    <Button variant={row.enabled ? 'default' : 'outline'} size="sm" role="switch"
                        aria-label={row.brand + ' hotel markup'} aria-checked={row.enabled} disabled={save.isPending}
                        onClick={() => save.mutate({ ...row, enabled: !row.enabled })}>
                        {row.enabled ? 'On' : 'Off'}
                    </Button>
                </div>
            ))}
            {save.isPending && <p role="status">Saving hotel pricing…</p>}
            {save.isSuccess && <p role="status">{save.data.brand} hotel markup is {save.data.enabled ? 'on' : 'off'}.</p>}
            {save.isError && <p role="alert">Could not confirm the change. Refresh to check the current setting.</p>}
        </section>
    );
}
