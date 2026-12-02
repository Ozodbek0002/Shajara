import test from 'node:test';
import assert from 'node:assert/strict';
import { createAppServer } from '../server/index.mjs';

async function startTestServer() {
  const server = createAppServer({ dbPath: ':memory:' });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return { server, baseUrl: `http://127.0.0.1:${port}` };
}

test('Auth register, login, me, and tree CRUD flow', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    // 1. Register user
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

    const cookie = regRes.headers.get('set-cookie')?.split(';')[0];
    assert.ok(cookie, 'Session cookie should be returned on register');

    // 2. Starter tree automatically created
    const listRes = await fetch(`${baseUrl}/api/trees`, {
      headers: { Cookie: cookie },
    });
    assert.equal(listRes.status, 200);
    const listJson = await listRes.json();
    assert.equal(listJson.trees.length, 1);
    const starterId = listJson.trees[0].id;

    // 3. Update starter tree
    const updateRes = await fetch(`${baseUrl}/api/trees/${starterId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
      },
      body: JSON.stringify({
        title: 'Karimovlar shajarasi',
        data: { ...listJson.trees[0].data, rootFocusId: 'p-self' },
      }),
    });
    assert.equal(updateRes.status, 200);
    const updatedJson = await updateRes.json();
    assert.equal(updatedJson.tree.title, 'Karimovlar shajarasi');

    // 4. Logout blocks private routes
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: cookie },
    });
    assert.equal(logoutRes.status, 200);

    const meAfterLogout = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: cookie },
    });
    assert.equal(meAfterLogout.status, 401);

    // 5. Login succeeds with valid credentials
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'aziz@example.com',
        password: 'password123',
      }),
    });
    assert.equal(loginRes.status, 200);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
