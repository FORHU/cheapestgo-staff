import { notFound } from 'next/navigation';

import { sectionFor } from '@/shared/nav/sections';

/**
 * A section that exists in the navigation but has no screen yet.
 *
 * One file instead of twenty empty pages. Next gives a static route precedence over a dynamic
 * one, so the day `payments/page.tsx` is written it simply takes over and nothing here needs
 * editing.
 *
 * A slug the navigation has never heard of is a 404 — a mistyped URL and an unbuilt screen are
 * different answers, and showing "coming soon" for a typo teaches people to distrust the page.
 */
export default async function SectionStub({ params }: { params: Promise<{ section: string }> }) {
    const { section } = await params;
    const found = sectionFor(section);

    if (!found || found.built) notFound();

    return (
        <div className="space-y-6 p-8">
            <header className="space-y-1">
                <h1 className="text-xl font-semibold">{found.label}</h1>
                <p className="text-sm text-muted-foreground">{found.blurb}</p>
            </header>
            <div className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
                Not built yet.
            </div>
        </div>
    );
}
