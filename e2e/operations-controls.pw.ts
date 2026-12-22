import { expect, test, type Page } from '@playwright/test';
import { confirmAction } from './typed-confirmation';

async function signIn(page: Page, baseURL: string, permissions: string[]) {
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL }]);
    await page.route('**/api/v2/auth/me', route => route.fulfill({ json: {
        user: { id: 'operator', fullName: 'Operator', role: 'admin', permissions },
    } }));
}

test('runs an allowed scheduled job now, after typing its name, and offers nothing for the rest', async ({ page, baseURL }) => {
    await signIn(page, baseURL!, ['system_settings.manage']);
    await page.route('**/api/v2/admin/operations/crons', route => route.fulfill({ json: {
        jobs: [
            { endpoint: '/api/v2/cron/hotel-reconciliation', schedule: '0 * * * *', last: null },
            { endpoint: '/api/v2/cron/etg-dump-sync', schedule: '0 3 * * *', last: null },
        ],
        runnable: ['hotel-reconciliation'],
    } }));
    const runs: unknown[] = [];
    await page.route('**/api/v2/admin/run-cron', route => {
        runs.push(route.request().postDataJSON());
        return route.fulfill({ json: { success: true, cron: 'hotel-reconciliation', ms: 1200, result: {} } });
    });
    await page.goto('/crons');
    await expect(page.getByText('Scheduler only')).toHaveCount(1);
    await page.getByRole('button', { name: 'Run now' }).click();
    expect(runs).toHaveLength(0);
    await confirmAction(page, 'Run job now', 'hotel-reconciliation');
    await expect(page.getByText('Finished in 1.2s')).toBeVisible();
    expect(runs).toEqual([{ cron: 'hotel-reconciliation' }]);
});

test('runs the stays supplier check from settings and says where maintenance was left', async ({ page, baseURL }) => {
    await signIn(page, baseURL!, ['system_settings.manage', 'suppliers.manage']);
    await page.route('**/api/v2/admin/settings/hotel-markup*', route => route.fulfill({ json: { settings: [] } }));
    await page.route('**/api/v2/admin/operations/settings*', route => route.fulfill({ json: {
        brand: 'CheapestGo', sender: 'no-reply@example.test', maintenance: false, supplierStatus: 'healthy', checked: null,
    } }));
    await page.route('**/api/v2/admin/supplier-health', route => route.fulfill({ json: { status: 'down', maintenance: true } }));
    await page.goto('/settings');
    await page.getByRole('button', { name: 'Check the stays supplier now' }).click();
    await expect(page.getByText('Supplier is down. Stays maintenance is on.')).toBeVisible();
});

test('acknowledges an open incident with a note', async ({ page, baseURL }) => {
    await signIn(page, baseURL!, ['monitoring.incidents.manage', 'monitoring.summary.view']);
    await page.route('**/api/v2/admin/monitoring/incidents/history*', route => route.fulfill({ json: {
        rows: [{ id: 'inc-1', alertname: 'StripeWebhookFailures', service: 'api', severity: 'critical', status: 'firing', first_seen: '2026-12-22T02:00:00Z' }],
        total: 1, hasMore: false,
    } }));
    await page.route('**/api/v2/admin/monitoring/incidents?*', route => route.fulfill({ json: { rows: [] } }));
    const acks: unknown[] = [];
    await page.route('**/api/v2/admin/monitoring/incidents/inc-1/acknowledge', route => {
        acks.push(route.request().postDataJSON());
        return route.fulfill({ json: { id: 'inc-1', status: 'acknowledged' } });
    });
    await page.goto('/monitoring/incidents');
    await page.getByLabel('Incident note').fill('Looking at Stripe now');
    await page.getByRole('button', { name: 'Acknowledge' }).click();
    await expect.poll(() => acks).toEqual([{ note: 'Looking at Stripe now' }]);
});

test('saves support hours for the whole week', async ({ page, baseURL }) => {
    await signIn(page, baseURL!, ['support.conversations.view', 'support.conversations.reply']);
    await page.route('**/api/v2/admin/support/conversations?*', route => route.fulfill({ json: { data: [] } }));
    await page.route('**/api/v2/admin/support/stream*', route => route.fulfill({ status: 204, body: '' }));
    const saved: any[] = [];
    await page.route('**/api/v2/admin/support/hours', route => {
        if (route.request().method() === 'PUT') {
            saved.push(route.request().postDataJSON());
            return route.fulfill({ json: { success: true, data: saved[0] } });
        }
        return route.fulfill({ json: { success: true, data: { hours: { timezone: 'Asia/Manila', days: {
            mon: { open: '09:00', close: '18:00' }, sat: null,
        } } } } });
    });
    await page.goto('/support');
    await page.getByText('Support hours', { exact: true }).click();
    await page.getByRole('checkbox', { name: 'Saturday' }).check();
    await page.getByLabel('Saturday closes').fill('13:00');
    await page.getByRole('button', { name: 'Save hours' }).click();
    await expect(page.getByText('Support hours saved.')).toBeVisible();
    expect(saved[0].hours.days.sat).toEqual({ open: '09:00', close: '13:00' });
    expect(saved[0].hours.days.mon).toEqual({ open: '09:00', close: '18:00' });
});
