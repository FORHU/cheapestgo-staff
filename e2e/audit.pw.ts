import { expect, test } from '@playwright/test';

const record = {
    id: 'event-119',
    action: 'refund_execution_started',
    adminId: 'user-119',
    adminEmail: 'finance@example.test',
    actorRole: 'finance_manager',
    targetId: 'refund-119',
    reason: 'Unused seat fee',
    correlationId: 'request-119',
    createdAt: '2026-12-01T18:23:45.000Z',
    previousValue: { status: 'approved' },
    newValue: { status: 'processing' },
    details: { bookingId: 'booking-119' },
};

test('finds who executed a refund, inspects changes and downloads the applied range', async ({ page, baseURL }) => {
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL! }]);
    let exportFilters: URLSearchParams | undefined;
    await page.route('**/api/v2/**', (route) => {
        const { pathname, searchParams } = new URL(route.request().url());
        if (pathname.endsWith('/auth/me')) {
            return route.fulfill({
                json: { user: { id: 'viewer', role: 'finance_manager', permissions: ['audit_logs.view'] } },
            });
        }
        if (pathname.endsWith('/audit-logs/export')) {
            exportFilters = searchParams;
            return route.fulfill({
                headers: { 'content-disposition': 'attachment; filename="report.json"' },
                json: [record],
            });
        }
        if (pathname.endsWith('/audit-logs')) {
            if (searchParams.get('action') === 'permission_refused') {
                return route.fulfill({
                    json: {
                        total: 1,
                        items: [
                            {
                                ...record,
                                action: 'permission_refused',
                                details: { permission: 'payments.refund.execute', reason: 'permission' },
                            },
                        ],
                    },
                });
            }
            if (searchParams.has('staff')) {
                expect(Object.fromEntries(searchParams)).toMatchObject({
                    staff: 'finance',
                    action: record.action,
                    resource: 'booking-119',
                    from: '2026-12-01',
                    to: '2026-12-01',
                    page: '1',
                });
                return route.fulfill({ json: { total: 1, items: [record] } });
            }
            return route.fulfill({ json: { total: 51, items: [record], page: Number(searchParams.get('page')) } });
        }
        return route.fulfill({ status: 404 });
    });
    await page.goto('/audit');
    await expect(page.getByRole('link', { name: 'Audit log' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Export JSON' })).toBeDisabled();
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByText('Page 2 of 2')).toBeVisible();
    await page.getByLabel('Staff email or ID').fill('finance');
    await page.getByLabel('Action', { exact: true }).fill(record.action);
    await page.getByLabel('Resource ID').fill('booking-119');
    await page.getByLabel('From (UTC)').fill('2026-12-01');
    await page.getByLabel('Through (UTC)').fill('2026-12-01');
    await page.getByRole('button', { name: 'Apply filters' }).click();
    await expect(page.getByText('1 record', { exact: true })).toBeVisible();
    await expect(page.getByText(record.adminEmail)).toBeVisible();
    await expect(page.locator('time')).toHaveText(/18:23:45/);
    await page.getByRole('button', { name: record.action }).click();
    await expect(page.getByText('"approved"', { exact: false })).toBeVisible();
    await expect(page.getByText('"processing"', { exact: false })).toBeVisible();
    await expect(page.getByText(record.reason)).toBeVisible();
    const downloaded = page.waitForEvent('download');
    await page.getByRole('link', { name: 'Export JSON' }).click();
    const stream = await (await downloaded).createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream!) chunks.push(chunk);
    expect(JSON.parse(Buffer.concat(chunks).toString())).toEqual([record]);
    expect(Object.fromEntries(exportFilters!)).toEqual({
        staff: 'finance',
        action: record.action,
        resource: 'booking-119',
        from: '2026-12-01',
        to: '2026-12-01',
    });
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await page.getByLabel('Action', { exact: true }).fill('permission_refused');
    await page.getByRole('button', { name: 'Apply filters' }).click();
    await page.getByRole('button', { name: 'permission_refused' }).click();
    await expect(page.getByText(/"payments\.refund\.execute"/)).toBeVisible();
});

test('an account without the audit grant sees no navigation or records on direct entry', async ({ page, baseURL }) => {
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL! }]);
    const auditCalls: string[] = [];
    await page.route('**/api/v2/**', (route) => {
        if (route.request().url().includes('/admin/audit')) auditCalls.push(route.request().url());
        return route.fulfill({ json: { user: { id: 'ungranted', role: 'admin', permissions: [] } } });
    });
    await page.goto('/audit');
    await expect(page.getByText('This account cannot view the audit log.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Audit log' })).toHaveCount(0);
    await expect(page.getByRole('form', { name: 'Audit filters' })).toHaveCount(0);
    expect(auditCalls).toEqual([]);
});
