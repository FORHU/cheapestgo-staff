'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, Contrast } from 'lucide-react';

export function AppearanceSelect() {
    const [value, setValue] = useState('system');
    useEffect(() => {
        const sync = () => setValue(document.documentElement.dataset.appearance ?? 'system');
        sync();
        const observer = new MutationObserver(sync);
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-appearance'] });
        return () => observer.disconnect();
    }, []);
    function choose(next: string) {
        setValue(next);
        if (next === 'system') delete document.documentElement.dataset.appearance;
        else document.documentElement.dataset.appearance = next;
        try { localStorage.setItem('staff-appearance', next); } catch { /* Use the choice for this tab. */ }
    }
    return (
        <label className="relative mx-3 mb-2 flex items-center gap-2 rounded-lg border bg-card px-3 py-2 text-xs font-medium">
            <Contrast size={15} aria-hidden className="text-muted-foreground" />
            Appearance
            <select value={value} onChange={e => choose(e.target.value)}
                className="h-auto min-w-0 flex-1 appearance-none rounded-sm border-0 bg-transparent bg-none px-0 pr-4 text-right text-xs text-muted-foreground shadow-none focus-visible:shadow-none">
                <option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option>
            </select>
            <ChevronDown size={12} aria-hidden className="pointer-events-none absolute right-3" />
        </label>
    );
}
