import { expect, test } from '@playwright/test';
import { confirmAction } from './typed-confirmation';

test('creates a markup rule switched off, previews it, and switches it on only after confirmation', async ({ page, baseURL }) => {
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL! }]);
    await page.route('**/api/v2/auth/me', route => route.fulfill({ json: {
        user: { id: 'admin', fullName: 'Pricing admin', role: 'admin', permissions: ['system_settings.manage', 'dashboard.view'] },
    } }));
    await page.route('**/api/v2/admin/settings/hotel-markup*', route => route.fulfill({ json: { settings: [
        { brand: 'CheapestGo', enabled: true }, { brand: 'AirangGo', enabled: true },
    ] } }));
    const defaults = { flight: { rate: 0.072, flat: 4.4, cap: 0.12 }, hotel: { rate: 0.077, flat: 2, cap: 0.5 } };
    const rules: any[] = [];
    const created: any[] = [];
    const patches: any[] = [];
    await page.route('**/api/v2/admin/pricing/markup-rules', route => {
        if (route.request().method() === 'POST') {
            const body = route.request().postDataJSON();
            created.push(body);
            rules.push({ id: 'rule-1', ...body, enabled: false, createdBy: 'pricing@example.test', updatedAt: '2026-12-22T04:00:00Z' });
            return route.fulfill({ status: 201, json: rules[0] });
        }
        return route.fulfill({ json: { defaults, rules } });
    });
    await page.route('**/api/v2/admin/pricing/markup-rules/rule-1', route => {
        patches.push(route.request().postDataJSON());
        rules[0] = { ...rules[0], enabled: true };
        return route.fulfill({ json: rules[0] });
    });
    await page.route('**/api/v2/admin/pricing/markup-preview', route => route.fulfill({ json: {
        baseUsd: 300, default: { spec: defaults.flight, chargedUsd: 326 },
        live: null, ifAllEnabled: { ruleId: 'rule-1', spec: { rate: 0.03, flat: 1, cap: 0.12 }, chargedUsd: 310 },
    } }));

    await page.goto('/pricing');
    await expect(page.getByRole('region', { name: 'Default markup' })).toContainText('7.2% + $4.40, capped at 12%');
    await expect(page.getByText('No rules yet. Every booking uses the default.')).toBeVisible();

    const form = page.getByRole('form', { name: 'New markup rule' });
    await form.getByLabel('From').fill('ph');
    await form.getByLabel('To').fill('nrt');
    await form.getByLabel('Rate (%)').fill('3');
    await form.getByLabel('Flat fee (USD)').fill('1');
    await form.getByLabel('Cap (%)').fill('12');
    await form.getByLabel('Note').fill('Tokyo promotion');
    await form.getByRole('button', { name: 'Save rule' }).click();
    await expect(form).toContainText('Rule saved, switched off.');
    expect(created).toEqual([{ product: 'flight', brand: null, origin: 'PH', destination: 'NRT', rate: 0.03, flatUsd: 1,
        cap: 0.12, startsAt: null, endsAt: null, note: 'Tokyo promotion' }]);

    const preview = page.getByRole('form', { name: 'Preview a price' });
    await preview.getByLabel('To').fill('NRT');
    await preview.getByRole('button', { name: 'Preview' }).click();
    await expect(preview.getByLabel('Preview result')).toContainText('$326.00');
    await expect(preview.getByLabel('Preview result')).toContainText('No rule matches');
    await expect(preview.getByLabel('Preview result')).toContainText('$310.00');

    const toggle = page.getByRole('switch', { name: 'Flights · Both brands · PH → NRT rule' });
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    await toggle.click();
    expect(patches).toHaveLength(0);
    await confirmAction(page, 'Switch on rule', 'CHANGE PRICES', ['3% + $1.00, capped at 12%']);
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(patches).toEqual([{ enabled: true }]);
});

test('keeps pricing away from anyone who is not an administrator', async ({ page, baseURL }) => {
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL! }]);
    await page.route('**/api/v2/auth/me', route => route.fulfill({ json: {
        user: { id: 'ops', fullName: 'Operations', role: 'operations_manager', permissions: ['bookings.view', 'system_settings.manage'] },
    } }));
    let asked = 0;
    await page.route('**/api/v2/admin/pricing/**', route => { asked++; return route.fulfill({ status: 403, json: {} }); });
    await page.goto('/pricing');
    await expect(page.getByText('Only administrators can change prices.')).toBeVisible();
    expect(asked).toBe(0);
});
