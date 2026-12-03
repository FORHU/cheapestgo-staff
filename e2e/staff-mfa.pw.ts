import { test, expect } from '@playwright/test';

test('staff enrollment completes before the console looks up the session', async ({ page, context, baseURL }) => {
    const sessionLookups: string[] = [];
    await page.route('**/api/v2/auth/login', route => route.fulfill({
        status: 202, json: { mfaRequired: true, step: 'enroll' },
    }));
    await page.route('**/api/v2/auth/mfa/enroll', async route => {
        expect(route.request().postDataJSON()).toEqual({ code: '01234567' });
        await route.fulfill({ json: { uri: 'otpauth://totp/Staff:test?secret=JBSWY3DPEHPK3PXP' } });
    });
    await page.route('**/api/v2/auth/mfa/verify', async route => {
        expect(route.request().postDataJSON()).toEqual({ code: '012345' });
        await context.addCookies([{ name: 'access_token', value: 'browser-fixture', url: baseURL!, httpOnly: true }]);
        await route.fulfill({ json: { user: { role: 'support_agent' } } });
    });
    await page.route('**/api/v2/auth/me', route => {
        sessionLookups.push(route.request().url());
        return route.fulfill({ json: { user: { role: 'support_agent', permissions: ['support.conversations.view'] } } });
    });
    await page.route('**/api/v2/admin/support/conversations*', route => route.fulfill({ json: { conversations: [] } }));

    await page.goto('/login');
    await page.getByLabel('Email', { exact: true }).fill('agent@example.test');
    await page.getByLabel('Password').fill('Test password');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.getByLabel('Email code').fill('01234567');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByRole('img', { name: 'Authenticator setup QR code' })).toBeVisible();
    await page.getByText('Enter a setup key manually').click();
    await expect(page.getByText('JBSWY3DPEHPK3PXP')).toBeVisible();
    expect(sessionLookups).toHaveLength(0);
    await page.getByLabel('Authenticator code').fill('012345');
    await page.getByRole('button', { name: 'Verify and sign in' }).click();
    await expect(page).toHaveURL(/\/support$/);
    await expect(page.getByRole('link', { name: 'Inbox', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Payments', exact: true })).toHaveCount(0);
});

test('an enrolled password user is asked only for their authenticator', async ({ page }) => {
    await page.route('**/api/v2/auth/login', route => route.fulfill({
        status: 202, json: { mfaRequired: true, step: 'verify' },
    }));
    await page.goto('/login');
    await page.getByLabel('Email', { exact: true }).fill('admin@example.test');
    await page.getByLabel('Password').fill('Test password');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page.getByLabel('Authenticator code')).toBeFocused();
    await expect(page.getByLabel('Email code')).toHaveCount(0);
});

for (const [step, label] of [['enroll', 'Email code'], ['verify', 'Authenticator code']]) {
    test(`Google ${step} callback supports an expired challenge and restarts sign-in`, async ({ page }) => {
        await page.route(`**/api/v2/auth/mfa/${step}`, route => route.fulfill({
            status: 401, json: { error: 'MFA_INVALID', message: 'Invalid or expired sign-in challenge' },
        }));
        await page.goto(`/login?mfa=${step}&next=/support`);
        await page.getByLabel(label).fill(step === 'enroll' ? '00000001' : '000001');
        await page.getByRole('button', { name: step === 'enroll' ? 'Continue' : 'Verify and sign in' }).click();
        await expect(page.locator('form').getByRole('alert')).toContainText('start again');
        await page.getByRole('button', { name: 'Start sign-in again' }).click();
        await expect(page.getByLabel('Password')).toBeVisible();
        await expect(page).toHaveURL(/\/login\?next=%2Fsupport$/);
    });
}
