import type { Section } from '@/shared/nav/sections';

export const operationsSections: Section[] = [
    {
        slug: 'monitoring/infrastructure',
        label: 'Infrastructure',
        needs: 'monitoring.diagnostics.view',
        blurb: 'Host, container and database history.',
        built: true,
    },
    {
        slug: 'monitoring/jobs',
        label: 'Jobs & Webhooks',
        needs: 'monitoring.diagnostics.view',
        blurb: 'Scheduled execution and delivery attempts.',
        built: true,
    },
];
