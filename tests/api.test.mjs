import test from 'node:test';
import assert from 'node:assert/strict';
import { createAppServer } from '../server/index.mjs';

async function startTestServer() {
  const server = createAppServer({ dbPath: ':memory:' });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return { server, baseUrl: `http://127.0.0.1:${port}` };
}

test('Auth register, login, tree CRUD, and Admin activity monitoring flow', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    // 1. Register regular user
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Azizbek Karimov',
        email: 'aziz@example.com',
        password: 'password123',
      }),
    });
    assert.equal(regRes.status, 201);
    const regJson = await regRes.json();
    assert.equal(regJson.user.email, 'aziz@example.com');
    assert.equal(regJson.user.role, 'user');

    const userCookie = regRes.headers.get('set-cookie')?.split(';')[0];
    assert.ok(userCookie, 'Session cookie should be returned on register');

    // 2. Regular user is blocked from admin overview (403)
    const forbiddenRes = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Cookie: userCookie },
    });
    assert.equal(forbiddenRes.status, 403);

    // 3. Starter tree created & updated + client activity logged
    const listRes = await fetch(`${baseUrl}/api/trees`, {
      headers: { Cookie: userCookie },
    });
    assert.equal(listRes.status, 200);
    const listJson = await listRes.json();
    assert.equal(listJson.trees.length, 1);
    const starterId = listJson.trees[0].id;

    const updateRes = await fetch(`${baseUrl}/api/trees/${starterId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: userCookie,
      },
      body: JSON.stringify({
        title: 'Karimovlar shajarasi',
        data: { ...listJson.trees[0].data, rootFocusId: 'p-self' },
      }),
    });
    assert.equal(updateRes.status, 200);

    const actRes = await fetch(`${baseUrl}/api/activity`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: userCookie,
      },
      body: JSON.stringify({
        action: 'EXPORT_TREE',
        targetTitle: 'Karimovlar shajarasi',
        details: 'Shajara PNG formatda eksport qilindi',
      }),
    });
    assert.equal(actRes.status, 201);

    // 4. Logout blocks private routes
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: userCookie },
    });
    assert.equal(logoutRes.status, 200);

    const meAfterLogout = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: userCookie },
    });
    assert.equal(meAfterLogout.status, 401);

    // 5. Seeded Admin logs in and inspects users, trees, and activity logs
    const adminLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: process.env.ADMIN_EMAIL || 'admin@shajara.uz',
        password: process.env.ADMIN_PASSWORD || 'admin12345',
      }),
    });
    assert.equal(adminLoginRes.status, 200);
    const adminJson = await adminLoginRes.json();
    assert.equal(adminJson.user.role, 'admin');
    const adminCookie = adminLoginRes.headers.get('set-cookie')?.split(';')[0];

    const overviewRes = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(overviewRes.status, 200);
    const overview = await overviewRes.json();
    assert.equal(overview.stats.totalUsers, 2);
    assert.equal(overview.stats.totalTrees, 1);
    assert.ok(overview.activities.some((a) => a.action === 'EXPORT_TREE' && a.userEmail === 'aziz@example.com'));
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
