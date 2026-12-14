import { useMonitor } from './Controls';

export function incidentLabel(value: string) {
    return value === 'firing'
        ? 'Active'
        : value
              .replace(/_/g, ' ')
              .replace(/([a-z])([A-Z])/g, '$1 $2')
              .replace(/^./, (c) => c.toUpperCase());
}

export type OpenIncident = {
    id: string;
    alertname: string;
    service: string;
    severity: string;
    status: string;
    first_seen: string;
};
export function useOpenIncidents(enabled = true) {
    return useMonitor<{ rows: OpenIncident[] }>(
        'incidents/history',
        { open: 'true', summary: 'true' },
        60_000,
        enabled,
    );
}
