import type { Section } from '@/shared/nav/sections';

export const diagnosticsSections: Section[] = [
    {
        slug: 'monitoring/apis',
        label: 'APIs',
        needs: 'monitoring.diagnostics.view',
        blurb: 'Investigate API requests.',
        built: true,
    },
    {
        slug: 'monitoring/integrations',
        label: 'Integrations',
        needs: 'monitoring.diagnostics.view',
        blurb: 'Inspect supplier outcomes.',
        built: true,
    },
    {
        slug: 'monitoring/logs',
        label: 'Logs',
        needs: 'monitoring.diagnostics.view',
        blurb: 'Search operational events.',
        built: true,
    },
    {
        slug: 'monitoring/errors',
        label: 'Errors',
        needs: 'monitoring.diagnostics.view',
        blurb: 'Recurring application failures.',
        built: true,
    },
];
