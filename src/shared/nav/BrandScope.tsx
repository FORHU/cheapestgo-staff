'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Providers } from '@/app/providers';
import { brandOptions, restoreStaffBrand, selectStaffBrand, type StaffBrand } from '@/shared/lib/brandScope';

const Context = createContext<{ brand: StaffBrand; hasAirangGoApi: boolean; select: (b: StaffBrand) => void }>({
    brand: 'All', hasAirangGoApi: false, select: () => {},
});
export const useStaffBrand = () => useContext(Context);
const Instance = createContext<StaffBrand | null>(null);
export function useInstanceBrand() {
    const source = useContext(Instance);
    const { brand } = useStaffBrand();
    return source ?? brand;
}

export function BrandInstances({ children, sharedHistory = false }: { children: ReactNode; sharedHistory?: boolean }) {
    const { brand, hasAirangGoApi } = useStaffBrand();
    if (brand !== 'All' || !hasAirangGoApi) return <>{children}</>;
    return <>{(['CheapestGo', 'AirangGo'] as const).map(source =>
        <section key={source} id={'activity-' + source.toLowerCase()} aria-label={source} className="space-y-2">
            <h2 className="border-b bg-secondary px-4 py-2 text-sm font-semibold">{sharedHistory && source === 'CheapestGo' ? 'Shared history and CheapestGo activity' : source}</h2>
            <Instance.Provider value={sharedHistory && source === 'CheapestGo' ? 'All' : source}>{children}</Instance.Provider>
        </section>)}</>;
}

export function BrandScope({ children, hasAirangGoApi }: { children: ReactNode; hasAirangGoApi: boolean }) {
    const [brand, setBrand] = useState<StaffBrand | null>(null);
    useEffect(() => { setBrand(restoreStaffBrand()); }, []);
    if (!brand) return null;
    function select(next: StaffBrand) {
        selectStaffBrand(next);
        setBrand(next);
    }
    // Discard open drawers, pending requests and cached pages together when the workspace changes.
    return <Context.Provider value={{ brand, select, hasAirangGoApi }}><Providers key={brand}>{children}</Providers></Context.Provider>;
}

export function BrandSelector() {
    const { brand, select } = useStaffBrand();
    return <label className="flex items-center gap-2 text-sm">
        <span className="sr-only text-xs font-medium text-muted-foreground sm:not-sr-only">Brand</span>
        <select className="staff-field h-9 max-w-36 font-medium" value={brand} onChange={e => select(e.target.value as StaffBrand)}>
            {brandOptions.map(b => <option value={b} key={b}>{b === 'All' ? 'All brands' : b}</option>)}
        </select>
    </label>;
}
