import { expect, test } from '@playwright/test';

test('take a waiting refund case and schedule a traveler-visible update', async ({ page, baseURL }) => {
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL! }]);
    const c = { id: '11300000-0000-4000-8000-000000000009', reference: 'CS-FIXTURE', status: 'waiting_human',
        locale: 'en', assignedAdminId: null as string | null, waitingOn:'team', nextUpdateAt:null as string | null };
    await page.route('**/api/v2/**', route => {
        const path = new URL(route.request().url()).pathname;
        const json = (v:unknown) => route.fulfill({json:v});
        if(path.endsWith('/auth/me')) return json({user:{id:'agent',role:'support_agent',permissions:['support.conversations.view','support.conversations.reply']}});
        if(path.endsWith('/take')) { c.assignedAdminId='agent'; return route.fulfill({status:204}); }
        if(path.endsWith('/progress')) { Object.assign(c,route.request().postDataJSON());return route.fulfill({status:204}); }
        if(path.endsWith(c.id)) return json({data:{conversation:c,messages:[],canWrite:!!c.assignedAdminId}});
        if(path.endsWith('/conversations')) return json({data:[]});
        if(path.endsWith('/notes')) return json({data:{notes:[]}});
        return route.fulfill({status:204});
    });
    await page.goto('/support?conversation='+c.id);
    await page.getByRole('button',{name:'Take this conversation'}).click();
    await page.getByRole('button',{name:'Update progress'}).click();
    await page.getByLabel('Traveler sees').selectOption('hotel');
    await page.getByLabel('Next update (your local time)').fill('2035-01-02T10:30');
    await page.getByRole('button',{name:'Save update'}).click();
    await expect(page.getByLabel('Case progress')).toContainText('Waiting for the hotel');
    await expect(page.getByLabel('Case progress')).toContainText('Next update');
    await page.reload();
    await expect(page.getByLabel('Case progress')).toContainText('Waiting for the hotel');
});
