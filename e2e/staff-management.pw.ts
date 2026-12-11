import { expect, test, type Page } from '@playwright/test';
import { confirmAction } from './typed-confirmation';

const admin = { id: 'administrator', fullName: 'Eli Tan', email: 'eli@example.test', role: 'admin', isBanned: false, createdAt: '2026-12-01' };
const agent = { ...admin, id: 'agent', fullName: 'Jo Reyes', email: 'jo@example.test', role: 'support_agent' };
const readGrants = ['staff.view', 'users.view'];
const adminGrants = [...readGrants, 'staff.manage', 'users.manage', 'staff.invite'];

async function signedIn(page: Page, root: string, grants: string[]) {
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: root }]);
    await page.route('**/api/v2/auth/me', route => route.fulfill({ json: { user: { ...admin, permissions: grants } } }));
}

test('email lookup distinguishes similar addresses across the directory and respects the filters', async ({ page, baseURL }) => {
    const recent = { ...agent, email: 'busilanbilly@example.test' };
    const older = { ...admin, id: 'older', fullName: 'Billy', email: 'billy@example.test', role: 'user' };
    let releaseLookup!: () => void;
    const pending = new Promise<void>(resolve => { releaseLookup = resolve; });
    await signedIn(page, baseURL!, readGrants);
    await page.route(/\/api\/v2\/admin\/users(?:\?|$)/, async route => {
        const email = new URL(route.request().url()).searchParams.get('email');
        if (email === older.email) await pending;
        const users = email === null ? [recent] : [older, recent].filter(u => u.email === email);
        await route.fulfill({ json: { users, total: users.length } });
    });
    await page.goto('/users');
    const search = page.getByRole('searchbox');
    await search.fill('Rey');
    await expect(page.getByText(recent.email, { exact: true })).toBeVisible();
    await page.getByLabel('Show', { exact: true }).selectOption('all');
    await search.fill(recent.email);
    await expect(page.getByText(recent.email, { exact: true })).toBeVisible();
    await search.fill('  BILLY@example.test  ');
    try {
        await expect(page.getByText(recent.email, { exact: true })).toHaveCount(0);
    } finally {
        releaseLookup();
    }
    await expect(page.getByText(older.email, { exact: true })).toBeVisible();
    await page.getByLabel('Show', { exact: true }).selectOption('staff');
    await expect(page.getByText('An account with this email exists outside the selected filters.')).toBeVisible();
    await expect(page.getByRole('row')).toHaveCount(0);
    await page.getByLabel('Show', { exact: true }).selectOption('all');
    await page.getByLabel('Status', { exact: true }).selectOption('banned');
    await expect(page.getByRole('row')).toHaveCount(0);
    await page.getByLabel('Status', { exact: true }).selectOption('active');
    await expect(page.getByText(older.email, { exact: true })).toBeVisible();
    await search.fill('illy@example.test');
    await expect(page.getByText('No account matches this search.')).toBeVisible();
    await expect(page.getByRole('row')).toHaveCount(0);
});

test('an admin manages a colleague on mobile and cannot change their own role', async ({ page, baseURL }) => {
    const member = { ...agent };
    let active = true;
    const writes: string[] = [];
    page.on('request', req => {
        if (['POST', 'DELETE'].includes(req.method())) writes.push(new URL(req.url()).pathname);
    });
    await signedIn(page, baseURL!, [...adminGrants, 'support.conversations.escalate']);
    await page.route('**/api/v2/admin/users', route => route.fulfill({ json: { users: [admin, member], total: 2 } }));
    await page.route('**/api/v2/admin/users/agent/promote', route => {
        member.role = route.request().postDataJSON().role;
        return route.fulfill({ json: { ok: true, role: member.role } });
    });
    await page.route(/\/api\/v2\/admin\/users\/agent\/(un)?ban$/, route => {
        member.isBanned = route.request().url().endsWith('/ban');
        return route.fulfill({ json: { ok: true } });
    });
    await page.route('**/api/v2/admin/staff/*/sessions', route => route.fulfill({ json: { sessions: active ? [{
        id: 'device-1', user_agent: 'Browser A', created_at: '2026-12-01', expires_at: '2026-12-02',
    }] : [] } }));
    await page.route('**/api/v2/admin/staff/agent/sessions/device-1', route => {
        expect(route.request().method()).toBe('DELETE');
        active = false;
        return route.fulfill({ status: 204 });
    });
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/users');
    await page.getByRole('button', { name: agent.fullName }).click();
    await expect(page.getByLabel('New role').locator('option')).toHaveText([
        'Support Agent', 'Support Manager', 'Administrator', 'Finance Manager', 'Operations Manager', 'Customer',
    ]);
    await page.getByRole('combobox', { name: 'New role' }).selectOption('support_manager');
    await page.getByRole('button', { name: 'Save role' }).click();
    await confirmAction(page, 'Change role', 'CHANGE ROLE', [agent.email, 'Support Agent', 'Support Manager']);
    await expect(page.getByRole('status')).toContainText('Role changed to Support Manager');
    await page.getByRole('button', { name: 'Suspend account' }).click();
    await confirmAction(page, 'Suspend account', 'SUSPEND', [agent.email]);
    await page.getByRole('button', { name: 'Reactivate account' }).click();
    await confirmAction(page, 'Reactivate account', 'REACTIVATE', [agent.email]);
    await expect(page.getByRole('status')).toContainText('Account reactivated');
    await page.getByRole('button', { name: 'End session' }).click();
    await confirmAction(page, 'End session', 'SIGN OUT', [agent.email, 'Browser A']);
    await expect(page.getByText('No active sessions.')).toBeVisible();
    await page.getByRole('button', { name: 'Staff directory' }).click();
    await page.getByRole('button', { name: admin.fullName }).click();
    await expect(page.getByText('Another administrator must change your role.')).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'New role' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Suspend account' }).click();
    const selfDialog = page.getByRole('dialog');
    await expect(selfDialog).toContainText('your own account');
    await selfDialog.getByRole('button', { name: 'Cancel' }).click();
    expect(writes).toEqual(['/api/v2/admin/users/agent/promote', '/api/v2/admin/users/agent/ban',
        '/api/v2/admin/users/agent/unban', '/api/v2/admin/staff/agent/sessions/device-1']);
});

test('invitation shows a duplicate email error, allows correction, and an emailed link works signed out', async ({ page, baseURL }) => {
    const invitations: string[] = [];
    await signedIn(page, baseURL!, adminGrants);
    await page.route('**/api/v2/admin/users', route => route.fulfill({ json: { users: [admin], total: 1 } }));
    await page.route('**/api/v2/admin/staff/invitations', route => {
        const { email, role } = route.request().postDataJSON();
        invitations.push(email);
        expect(role).toBe('support_agent');
        return email === admin.email ? route.fulfill({ status: 409, json: { error: 'EMAIL_TAKEN', message: 'An account with this email already exists.' } })
            : route.fulfill({ status: 201, json: { invitation: { id: 'invited', email, role, expiresAt: '2026-12-08' } } });
    });
    await page.goto('/users');
    await page.getByRole('button', { name: 'Invite staff' }).click();
    await expect(page.getByLabel('Invitation role').locator('option')).toHaveText(['Support Agent', 'Support Manager', 'Administrator']);
    await page.getByLabel('Work email').fill('invalid-address');
    await page.getByRole('button', { name: 'Send invitation' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByLabel('Work email').fill(admin.email);
    await page.getByRole('button', { name: 'Send invitation' }).click();
    await confirmAction(page, 'Send invitation', 'INVITE', [admin.email, 'Support Agent']);
    await expect(page.getByRole('region', { name: 'Invite a staff member' }).getByRole('alert')).toContainText('already exists');
    await page.getByLabel('Work email').fill(agent.email);
    await page.getByRole('button', { name: 'Send invitation' }).click();
    const retry = page.getByRole('dialog', { name: 'Send invitation' });
    await expect(retry.getByRole('textbox')).toHaveValue('');
    await expect(retry).toContainText(agent.email);
    await retry.getByRole('textbox').fill('INVITE');
    await retry.locator('form').evaluate(form => {
        if (!(form instanceof HTMLFormElement)) throw new Error('Expected a confirmation form');
        form.requestSubmit();
        form.requestSubmit();
    });
    await expect(page.getByRole('status')).toContainText(agent.email);
    expect(invitations).toEqual([admin.email, agent.email]);
    await page.context().clearCookies();
    await page.route('**/api/v2/auth/staff/accept-invitation', route => {
        expect(route.request().postDataJSON()).toEqual({ token: 'from-email', password: 'FixturePass42' });
        return route.fulfill({ status: 201, json: { signInRequired: true } });
    });
    await page.goto('/accept-invitation?token=from-email');
    await page.getByLabel('Create a password').fill('FixturePass42');
    await page.getByRole('button', { name: 'Create staff account' }).click();
    await page.getByRole('link', { name: 'Continue to sign-in' }).click();
    await expect(page).toHaveURL(/\/login$/);
});

test('read-only grants hide write controls and the next screen rechecks access', async ({ page, baseURL }) => {
    const grants = [...readGrants, 'bookings.view'];
    await signedIn(page, baseURL!, grants);
    await page.route('**/api/v2/admin/users', route => route.fulfill({ json: { users: [agent], total: 1 } }));
    await page.goto('/users');
    await page.getByRole('button', { name: agent.fullName }).click();
    await expect(page.getByRole('button', { name: 'Save role' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Suspend account' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Sessions' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Staff directory' }).click();
    await expect(page.getByRole('button', { name: 'Invite staff' })).toHaveCount(0);
    grants.length = 0;
    await page.getByRole('link', { name: 'Bookings', exact: true }).click();
    await expect(page.getByText('This account may not read bookings.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Staff', exact: true })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Bookings', exact: true })).toHaveCount(0);
});

test('an expired invitation explains how to recover before sign-in', async ({ page }) => {
    await page.route('**/api/v2/auth/staff/accept-invitation', route => route.fulfill({ status: 400, json: {
        error: 'INVITATION_EXPIRED', message: 'This invitation has expired. Ask whoever invited you to send a new one.',
    } }));
    await page.goto('/accept-invitation?token=expired');
    await page.getByLabel('Create a password').fill('FixturePass42');
    await page.getByRole('button', { name: 'Create staff account' }).click();
    await expect(page.getByRole('main').getByRole('alert')).toContainText('send a new one');
    await expect(page.getByLabel('Create a password')).toHaveCount(0);
});

test('permanent deletion is a keyboard-accessible preview and sends zero writes', async ({ page, baseURL }) => {
    const zoe = { ...agent, id: 'customer-1', role: 'user', fullName: 'Zoe Park', email: 'zoe@example.test' };
    const kai = { ...zoe, id: 'customer-2', fullName: 'Kai Tan', email: 'kai@example.test' };
    const mutations: string[] = [];
    page.on('request', req => {
        if (new URL(req.url()).pathname.startsWith('/api/') && req.method() !== 'GET') mutations.push(req.url());
    });
    await signedIn(page, baseURL!, adminGrants);
    await page.route('**/api/v2/admin/users', route => route.fulfill({ json: { users: [zoe, kai], total: 2 } }));
    await page.goto('/users');
    await page.getByLabel('Show', { exact: true }).selectOption('all');
    await page.getByRole('button', { name: zoe.fullName }).click();
    const trigger = page.getByRole('button', { name: 'Permanently Delete User (preview)' });
    await trigger.focus();
    await trigger.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Preview permanent deletion' });
    const input = dialog.getByRole('textbox');
    await expect(dialog).toContainText(zoe.email);
    await expect(input).toBeFocused();
    for (const wrong of ['DEL', 'delete', 'DELETE ']) {
        await input.fill(wrong);
        await input.press('Enter');
        await expect(dialog.getByRole('button', { name: 'Preview permanent deletion' })).toBeDisabled();
    }
    await input.fill('DELETE');
    await input.press('Escape');
    await expect(trigger).toBeFocused();
    await page.getByRole('button', { name: 'Staff directory' }).click();
    await page.getByRole('button', { name: kai.fullName }).click();
    await trigger.click();
    await expect(input).toHaveValue('');
    await expect(dialog).toContainText(kai.email);
    await input.fill('DELETE');
    await input.press('Enter');
    await expect(page.getByRole('status')).toHaveText('Preview complete. No data was deleted.');
    await expect(page.getByRole('heading', { name: kai.fullName })).toBeVisible();
    await page.getByRole('button', { name: 'Staff directory' }).click();
    await expect(page.getByRole('button', { name: kai.fullName })).toBeVisible();
    expect(mutations).toEqual([]);
});

test('customer deletion preview requires users.manage', async ({ page, baseURL }) => {
    await signedIn(page, baseURL!, readGrants);
    const customer = { ...agent, role: 'user' };
    await page.route('**/api/v2/admin/users', route => route.fulfill({ json: { users: [customer], total: 1 } }));
    await page.goto('/users');
    await page.getByLabel('Show', { exact: true }).selectOption('all');
    await page.getByRole('button', { name: customer.fullName }).click();
    await expect(page.getByRole('heading', { name: customer.fullName })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Danger Zone' })).toHaveCount(0);
});
