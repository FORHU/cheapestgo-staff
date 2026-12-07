import assert from 'node:assert/strict';

async function check(origin) {
    async function get(path) {
        return fetch(new URL(path, origin), { redirect: 'manual', signal: AbortSignal.timeout(10_000) });
    }

    async function expectRedirect(path, destination) {
        const response = await get(path);
        assert.equal(response.status, 307, `${path} returned HTTP ${response.status}`);
        const location = response.headers.get('location');
        assert.ok(location, `${path} omitted Location`);
        const target = new URL(location, origin);
        assert.equal(target.href, new URL(destination, origin).href, `${path} redirected to ${target.href}`);
    }

    await expectRedirect('/support', '/login?next=%2Fsupport');
    await expectRedirect('/admin/desk', '/support');
    const login = await get('/login');
    assert.equal(login.status, 200, `Sign-in returned HTTP ${login.status}`);
    assert.match(await login.text(), /<title>Sign in \| CheapestGo Staff<\/title>/, 'Unexpected sign-in page');
    const session = await get('/api/v2/auth/me');
    assert.equal(session.status, 401, `Signed-out session lookup returned HTTP ${session.status}`);
    assert.match(session.headers.get('content-type') ?? '', /application\/json/i, 'Expected API JSON');
    await session.json();
    console.log(`Staff sign-in, desk bookmark and signed-out API proxy passed on ${origin}`);
}

try {
    await check(new URL(process.argv[2]).origin);
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
}
