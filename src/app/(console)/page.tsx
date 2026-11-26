import { NAV } from '@/shared/nav/sections';

/** What exists, and what does not. Honest rather than impressive. */
export default function Dashboard() {
    const all   = NAV.flatMap(g => g.sections);
    const built = all.filter(s => s.built);

    return (
        <div className="space-y-6 p-8">
            <header className="space-y-1">
                <h1 className="text-xl font-semibold">Back office</h1>
                <p className="text-sm text-muted-foreground">
                    {built.length} of {all.length} sections built. The rest say so when you open them.
                </p>
            </header>

            <div className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
                This is a scaffold. The navigation is the real information architecture; the
                screens behind it are not written yet. Support is the exception — it reads live
                conversations from api-v2.
            </div>
        </div>
    );
}
