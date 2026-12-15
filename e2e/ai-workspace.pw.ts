import { expect, test, type Page } from '@playwright/test';

async function login(page: Page, url: string, role = 'admin') {
    await page.context().addCookies([{ name:'access_token', value:'fixture', url }]);
    await page.route('**/api/v2/auth/me', route => route.fulfill({ json:{ user:{ id:'staff-1',
        role, fullName:'Test Admin', email:'admin@example.test', permissions:['system_settings.manage'] } } }));
}

test('admins save a manual model and see its editor and timestamp after refresh', async ({ page, baseURL }) => {
    await login(page, baseURL!);
    let rule = { persona:'travel', routingMode:'auto', pinnedModel:null, toolOverrides:{}, updatedAt:null, updatedBy:null };
    await page.route('**/api/v2/admin/persona-routing**', async route => {
        if (route.request().method() === 'PATCH') {
            rule = { ...rule, ...route.request().postDataJSON(), updatedAt:'2026-12-15T12:00:00Z', updatedBy:'admin@example.test' };
            await route.fulfill({ json:rule });
        } else await route.fulfill({ json:{ defaultModel:'model-a', items:[rule] } });
    });
    await page.goto('/ai-routing');
    await page.getByLabel('Model selection').selectOption('manual');
    await page.getByLabel('Pinned model').fill('model-b');
    await page.getByRole('button',{name:'Save settings'}).click();
    await expect(page.getByRole('status')).toHaveText('Changes saved.');
    await page.reload();
    await expect(page.getByLabel('Pinned model')).toHaveValue('model-b');
    await expect(page.getByText(/Last changed by admin@example.test/)).toBeVisible();
});

test('the three question controls continue one transcript and stay answered on refresh', async ({ page, baseURL }) => {
    await login(page, baseURL!);
    await page.goto('/ai-preview');
    await page.getByLabel('Arrival').fill('2027-01-01');
    await page.getByLabel('Departure').fill('2027-01-04');
    await page.getByRole('button',{name:'Send answer'}).dblclick();
    await expect(page.getByText('2027-01-01 to 2027-01-04')).toHaveCount(1);
    await page.reload();
    await expect(page.getByText('Answer sent')).toHaveCount(1);
    await page.getByLabel('Adults').fill('2'); await page.getByLabel('Children').fill('1');
    await page.getByRole('button',{name:'Send answer'}).click();
    await page.getByLabel('Choose an option').selectOption('Apartment');
    await page.getByRole('button',{name:'Send answer'}).click();
    await expect(page.getByText('2 adults, 1 child')).toBeVisible();
    await expect(page.getByText('Answer sent')).toHaveCount(3);
    await expect(page.getByRole('button',{name:'Send answer'})).toHaveCount(0);
});

test('connected answers use the conversation returned by the provider', async ({ page, baseURL }) => {
    await login(page, baseURL!);
    const turns: { conversationId?:string; questionId?:string; message:string }[] = [];
    await page.route('**/api/v2/admin/ai-preview', route => {
        turns.push(route.request().postDataJSON());
        return route.fulfill({ json:{ conversationId:'example-handle', message:turns.length === 1 ? '' : 'Thank you',
            ui:turns.length === 1 ? [{ type:'question', id:'party', input:'guests', prompt:'Who is coming?' }] : [] } });
    });
    await page.goto('/ai-preview');
    await page.getByLabel('Conversation mode').selectOption('connected');
    await page.getByRole('textbox',{ name:'Message' }).fill('Find a stay');
    await page.getByRole('button',{ name:'Send',exact:true }).click();
    await page.getByRole('button',{ name:'Send answer' }).click();
    await expect(page.getByText('Thank you')).toBeVisible();
    expect(turns[1]).toMatchObject({ conversationId:'example-handle', questionId:'party', message:'1 adult, 0 children' });
});

test('usage filters refresh the cards, chart and latest turns together', async ({ page, baseURL }) => {
    await login(page, baseURL!);
    await page.route('**/api/v2/admin/ai-usage?**', route => {
        const filtered = new URL(route.request().url()).searchParams.get('model') === 'model-b';
        const model = filtered ? 'model-b' : 'model-a', turns = filtered ? 2 : 6;
        return route.fulfill({ json:{ totals:{ turns, sessions:1, bookings:1, cost:turns, costPerBooking:turns,
            costPerSession:turns, missingCosts:0, tokens:turns*10 }, models:[{model,turns,cost:turns}],
            recent:[{ id:'turn', at:'2026-12-14T12:00:00Z', model, persona:'travel', mode:'auto', source:'default', tokens:10, cost:1, success:true }] } });
    });
    await page.goto('/ai-usage');
    await expect(page.getByRole('cell',{name:'model-a'})).toBeVisible();
    await page.getByLabel('Model used').fill('model-b');
    await page.getByRole('button',{name:'Apply filters'}).click();
    await expect(page.getByRole('cell',{name:'model-b'})).toBeVisible();
    await expect(page.getByText('2 turns',{exact:true})).toBeVisible();
    await expect(page.getByText('$2.00',{exact:true})).toHaveCount(3);
});

test('a non-admin with a settings grant sees no AI navigation or data on a direct visit', async ({ page, baseURL }) => {
    await login(page, baseURL!, 'support_agent');
    let requests = 0;
    await page.route('**/api/v2/admin/persona-routing**', async route => { requests++; await route.abort(); });
    await page.goto('/ai-routing');
    await expect(page.getByText(/administrator account is required/)).toBeVisible();
    await expect(page.getByRole('link',{name:'Model routing'})).toHaveCount(0);
    expect(requests).toBe(0);
});
