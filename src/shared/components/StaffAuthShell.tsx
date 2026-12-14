import type { ReactNode } from 'react';
import { Brand } from './Brand';

export function StaffAuthShell({ children }: { children: ReactNode }) {
    return <main className="grid min-h-dvh place-items-center p-4 sm:p-8">
        <div className="surface w-full max-w-[27rem] shadow-lg shadow-slate-950/5">
            <div className="flex items-center justify-between gap-3 border-b bg-muted/50 px-6 py-5 sm:px-8">
                <Brand /><span className="text-xs font-medium text-muted-foreground">Staff console</span>
            </div>
            <div className="p-6 sm:p-8">{children}</div>
        </div>
    </main>;
}
