import { expect, test } from '@playwright/test';

test('@two-brands an admin can change one brand and reload its saved hotel markup setting', async ({ page, baseURL }) => {
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL! }]);
    const enabled: Record<string, boolean> = { CheapestGo: true, AirangGo: true };
    let role = 'admin';
    let failSave = false;
    await page.route('**/api/v2/**', route => {
        const url = new URL(route.request().url());
        const json = (data: unknown) => route.fulfill({ json: data });
        if (url.pathname.endsWith('/auth/me')) return json({ user: { id: 'staff', role, permissions: ['system_settings.manage', 'reports.view', 'bookings.view'] } });
        if (url.pathname.endsWith('/settings/hotel-markup')) {
            if (route.request().method() === 'PATCH') {
                if (failSave) return route.fulfill({ status: 503 });
                const change = route.request().postDataJSON();
                enabled[change.brand] = change.enabled;
                return json(change);
            }
            const filter = url.searchParams.get('brand');
            return json({ settings: Object.keys(enabled).filter(b => !filter || filter === b)
                .map(brand => ({ brand, enabled: enabled[brand] })) });
        }
        if (url.pathname.endsWith('/operations/settings')) return json({ brand: 'CheapestGo', maintenance: false });
        return route.fulfill({ status: 404 });
    });
    await page.goto('/settings');
    const cheapest = page.getByRole('switch', { name: 'CheapestGo hotel markup' });
    const air = page.getByRole('switch', { name: 'AirangGo hotel markup' });
    await expect(air).toBeChecked();
    await cheapest.click();
    await expect(cheapest).not.toBeChecked();
    await page.reload();
    await expect(cheapest).not.toBeChecked();
    await expect(air).toBeChecked();
    failSave = true;
    await cheapest.click();
    await expect(page.getByText('Could not confirm the change.', { exact: false })).toBeVisible();
    await expect(cheapest).not.toBeChecked();
    failSave = false;
    await cheapest.click();
    await expect(cheapest).toBeChecked();
    role = 'super_admin';
    await page.goto('/revenue');
    await expect(page.getByRole('link', { name: 'Review hotel booking earnings' })).toHaveAttribute('href', '/bookings?product=hotel');
    await expect(cheapest).toBeChecked();
    await expect(air).toBeChecked();
    await page.goto('/settings#hotel-markup');
    await expect(page.getByRole('switch')).toHaveCount(2);
    role = 'operations_manager';
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
    await expect(cheapest).toHaveCount(0);
});
