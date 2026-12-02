import test from 'node:test';
import assert from 'node:assert/strict';
import { createAppServer } from '../server/index.mjs';

async function startTestServer() {
  const server = createAppServer({ dbPath: ':memory:' });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return { server, baseUrl: `http://127.0.0.1:${port}` };
}

test('Auth register, login, tree export tracking, and Admin visual overview flow', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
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
    assert.ok(userCookie);

    // Regular user cannot open admin overview
    const forbiddenRes = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Cookie: userCookie },
    });
    assert.equal(forbiddenRes.status, 403);

    const listRes = await fetch(`${baseUrl}/api/trees`, { headers: { Cookie: userCookie } });
    assert.equal(listRes.status, 200);
    const listJson = await listRes.json();
    assert.equal(listJson.trees.length, 1);
    const starterId = listJson.trees[0].id;

    // Update starter tree
    const updateRes = await fetch(`${baseUrl}/api/trees/${starterId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: userCookie },
      body: JSON.stringify({
        title: 'Karimovlar shajarasi',
        data: { ...listJson.trees[0].data, rootFocusId: 'p-self' },
      }),
    });
    assert.equal(updateRes.status, 200);

    // Record tree export
    const exportRes = await fetch(`${baseUrl}/api/trees/${starterId}/export`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: userCookie },
      body: JSON.stringify({ format: 'JSON' }),
    });
    assert.equal(exportRes.status, 200);
    const exportJson = await exportRes.json();
    assert.equal(exportJson.tree.exportCount, 1);
    assert.equal(exportJson.tree.lastExportFormat, 'JSON');

    // Admin logs in and views users + exported visual tree
    const adminLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: process.env.ADMIN_EMAIL || 'admin@shajara.uz',
        password: process.env.ADMIN_PASSWORD || 'admin12345',
      }),
    });
    assert.equal(adminLoginRes.status, 200);
    const adminCookie = adminLoginRes.headers.get('set-cookie')?.split(';')[0];

    const overviewRes = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(overviewRes.status, 200);
    const overview = await overviewRes.json();
    assert.equal(overview.stats.totalUsers, 2);
    assert.equal(overview.stats.totalTrees, 1);
    assert.equal(overview.stats.totalExports, 1);
    assert.equal(overview.trees[0].title, 'Karimovlar shajarasi');
    assert.equal(overview.trees[0].lastExportFormat, 'JSON');
    assert.ok(overview.trees[0].data?.people);

    // User creates a second tree and deletes one
    const secondTreeRes = await fetch(`${baseUrl}/api/trees`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: userCookie },
      body: JSON.stringify({ title: 'Vaqtinchalik shajara' }),
    });
    assert.equal(secondTreeRes.status, 201);
    const secondTreeJson = await secondTreeRes.json();

    const userDeleteRes = await fetch(`${baseUrl}/api/trees/${secondTreeJson.tree.id}`, {
      method: 'DELETE',
      headers: { Cookie: userCookie },
    });
    assert.equal(userDeleteRes.status, 200);

    // Admin deletes remaining tree
    const adminDeleteRes = await fetch(`${baseUrl}/api/admin/trees/${starterId}`, {
      method: 'DELETE',
      headers: { Cookie: adminCookie },
    });
    assert.equal(adminDeleteRes.status, 200);

    const overviewAfterDelete = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Cookie: adminCookie },
    }).then((r) => r.json());
    assert.equal(overviewAfterDelete.stats.totalTrees, 0);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
