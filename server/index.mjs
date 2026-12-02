import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { openDatabase } from './db.mjs';
import {
  SESSION_COOKIE,
  buildSessionCookie,
  clearSessionCookie,
  generateToken,
  hashPassword,
  parseCookies,
  verifyPassword,
} from './auth.mjs';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
};

const MAX_BODY_BYTES = 2 * 1024 * 1024;

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Payload too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(Object.assign(new Error('Invalid JSON body'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data, headers = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    ...headers,
  });
  res.end(body);
}

function createStarterTree(ownerName) {
  const firstName = String(ownerName || 'Siz').trim().split(/\s+/)[0] || 'Siz';
  return {
    rootFocusId: 'p-self',
    people: {
      'p-bobo': {
        id: 'p-bobo',
        firstName: 'Karim',
        lastName: 'Otaboyev',
        gender: 'M',
        birthYear: '1941',
        deathYear: '2016',
        birthPlace: 'Samarqand',
        occupation: 'Muallim',
        bio: 'Oilamizning hurmatli oqsoqoli va birinchi muallim.',
        isAlive: false,
      },
      'p-buvi': {
        id: 'p-buvi',
        firstName: 'Malika',
        lastName: 'Otaboyeva',
        gender: 'F',
        birthYear: '1945',
        deathYear: '2021',
        birthPlace: 'Samarqand',
        occupation: 'Tikuvchi',
        isAlive: false,
      },
      'p-ota': {
        id: 'p-ota',
        firstName: 'Rustam',
        lastName: 'Otaboyev',
        gender: 'M',
        birthYear: '1970',
        birthPlace: 'Toshkent',
        occupation: 'Muhandis',
        isAlive: true,
      },
      'p-ona': {
        id: 'p-ona',
        firstName: 'Dilnoza',
        lastName: 'Otaboyeva',
        gender: 'F',
        birthYear: '1973',
        birthPlace: 'Buxoro',
        occupation: 'Shifokor',
        isAlive: true,
      },
      'p-self': {
        id: 'p-self',
        firstName,
        lastName: 'Otaboyev',
        gender: 'M',
        birthYear: '1998',
        birthPlace: 'Toshkent',
        occupation: 'Dasturchi',
        isAlive: true,
      },
    },
    unions: {
      'u-1': {
        id: 'u-1',
        partner1Id: 'p-bobo',
        partner2Id: 'p-buvi',
        childrenIds: ['p-ota'],
        marriageYear: '1966',
      },
      'u-2': {
        id: 'u-2',
        partner1Id: 'p-ota',
        partner2Id: 'p-ona',
        childrenIds: ['p-self'],
        marriageYear: '1994',
      },
    },
  };
}

/**
 * Create the Shajara HTTP API server (with optional static SPA serving).
 */
export function createAppServer({ dbPath, distDir = path.join(process.cwd(), 'dist') } = {}) {
  const db = openDatabase(dbPath);

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      const pathname = url.pathname;
      const method = req.method || 'GET';

      if (pathname.startsWith('/api/')) {
        const cookies = parseCookies(req.headers.cookie);
        const token = cookies[SESSION_COOKIE];
        const currentUser = db.getSessionUser(token);

        if (method === 'GET' && pathname === '/api/health') {
          return sendJson(res, 200, { ok: true, time: new Date().toISOString() });
        }

        if (method === 'POST' && pathname === '/api/auth/register') {
          const body = await readJsonBody(req);
          const name = String(body.name || '').trim();
          const email = String(body.email || '').trim().toLowerCase();
          const password = String(body.password || '');

          if (name.length < 2) {
            return sendJson(res, 400, { error: 'Ism kamida 2 ta belgidan iborat bo‘lishi kerak.' });
          }
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return sendJson(res, 400, { error: 'To‘g‘ri email manzilini kiriting.' });
          }
          if (password.length < 6) {
            return sendJson(res, 400, { error: 'Parol kamida 6 ta belgidan iborat bo‘lishi kerak.' });
          }
          if (db.findUserByEmail(email)) {
            return sendJson(res, 409, { error: 'Bu email allaqachon ro‘yxatdan o‘tgan.' });
          }

          const user = db.createUser({
            id: crypto.randomUUID(),
            name,
            email,
            passwordHash: hashPassword(password),
            role: 'user',
          });
          const treeTitle = `${name.split(/\s+/)[0]} oilasi shajarasi`;
          db.createTree({
            id: crypto.randomUUID(),
            userId: user.id,
            title: treeTitle,
            data: createStarterTree(name),
          });
          db.logActivity({
            userId: user.id,
            userName: user.name,
            userEmail: user.email,
            action: 'REGISTER',
            targetTitle: treeTitle,
            details: 'Yangi hisob ro‘yxatdan o‘tdi va boshlang‘ich shajara yaratildi',
          });

          const sessionToken = generateToken();
          db.createSession(sessionToken, user.id);

          return sendJson(
            res,
            201,
            { user },
            { 'Set-Cookie': buildSessionCookie(sessionToken) },
          );
        }

        if (method === 'POST' && pathname === '/api/auth/login') {
          const body = await readJsonBody(req);
          const email = String(body.email || '').trim().toLowerCase();
          const password = String(body.password || '');
          const userRow = db.findUserByEmail(email);

          if (!userRow || !verifyPassword(password, userRow.password_hash)) {
            return sendJson(res, 401, { error: 'Email yoki parol noto‘g‘ri.' });
          }

          const sessionToken = generateToken();
          db.createSession(sessionToken, userRow.id);
          db.logActivity({
            userId: userRow.id,
            userName: userRow.name,
            userEmail: userRow.email,
            action: 'LOGIN',
            details: 'Tizimga kirdi',
          });

          return sendJson(
            res,
            200,
            {
              user: {
                id: userRow.id,
                name: userRow.name,
                email: userRow.email,
                role: userRow.role || 'user',
                createdAt: userRow.created_at,
              },
            },
            { 'Set-Cookie': buildSessionCookie(sessionToken) },
          );
        }

        if (method === 'POST' && pathname === '/api/auth/logout') {
          if (currentUser) {
            db.logActivity({
              userId: currentUser.id,
              userName: currentUser.name,
              userEmail: currentUser.email,
              action: 'LOGOUT',
              details: 'Tizimdan chiqdi',
            });
          }
          db.deleteSession(token);
          return sendJson(res, 200, { ok: true }, { 'Set-Cookie': clearSessionCookie() });
        }

        if (method === 'GET' && pathname === '/api/auth/me') {
          if (!currentUser) {
            return sendJson(res, 401, { error: 'Tizimga kirmagansiz.' });
          }
          return sendJson(res, 200, { user: currentUser });
        }

        if (!currentUser) {
          return sendJson(res, 401, { error: 'Avval tizimga kiring.' });
        }

        if (method === 'POST' && pathname === '/api/activity') {
          const body = await readJsonBody(req);
          const action = String(body.action || '').trim().slice(0, 40);
          const targetTitle = String(body.targetTitle || '').trim().slice(0, 120);
          const details = String(body.details || '').trim().slice(0, 240);
          if (!action) {
            return sendJson(res, 400, { error: 'Harakat turi ko‘rsatilmagan.' });
          }
          const entry = db.logActivity({
            userId: currentUser.id,
            userName: currentUser.name,
            userEmail: currentUser.email,
            action,
            targetTitle,
            details,
          });
          return sendJson(res, 201, { entry });
        }

        if (method === 'GET' && pathname === '/api/trees') {
          return sendJson(res, 200, { trees: db.listTrees(currentUser.id) });
        }

        if (method === 'POST' && pathname === '/api/trees') {
          const body = await readJsonBody(req);
          const title = String(body.title || 'Yangi shajara').trim().slice(0, 120) || 'Yangi shajara';
          const data = body.data && typeof body.data === 'object' ? body.data : createStarterTree(currentUser.name);
          const tree = db.createTree({
            id: crypto.randomUUID(),
            userId: currentUser.id,
            title,
            data,
          });
          db.logActivity({
            userId: currentUser.id,
            userName: currentUser.name,
            userEmail: currentUser.email,
            action: 'CREATE_TREE',
            targetTitle: title,
            details: `Yangi shajara yaratildi (${Object.keys(data.people || {}).length} ta a’zo)`,
          });
          return sendJson(res, 201, { tree });
        }

        const treeMatch = pathname.match(/^\/api\/trees\/([^/]+)$/);
        if (treeMatch) {
          const treeId = decodeURIComponent(treeMatch[1]);
          if (method === 'GET') {
            const tree = db.getTree(treeId, currentUser.id);
            return tree ? sendJson(res, 200, { tree }) : sendJson(res, 404, { error: 'Shajara topilmadi.' });
          }
          if (method === 'PUT') {
            const body = await readJsonBody(req);
            const existing = db.getTree(treeId, currentUser.id);
            if (!existing) return sendJson(res, 404, { error: 'Shajara topilmadi.' });
            const title =
              typeof body.title === 'string' && body.title.trim()
                ? body.title.trim().slice(0, 120)
                : existing.title;
            const data = body.data && typeof body.data === 'object' ? body.data : existing.data;
            const updated = db.updateTree({ id: treeId, userId: currentUser.id, title, data });
            const memberCount = Object.keys(data?.people || {}).length;
            db.logActivity({
              userId: currentUser.id,
              userName: currentUser.name,
              userEmail: currentUser.email,
              action: 'UPDATE_TREE',
              targetTitle: title,
              details: `Shajara saqlandi (${memberCount} ta a’zo)`,
            });
            return sendJson(res, 200, { tree: updated });
          }
          if (method === 'DELETE') {
            const existing = db.getTree(treeId, currentUser.id);
            const deleted = db.deleteTree(treeId, currentUser.id);
            if (deleted && existing) {
              db.logActivity({
                userId: currentUser.id,
                userName: currentUser.name,
                userEmail: currentUser.email,
                action: 'DELETE_TREE',
                targetTitle: existing.title,
                details: 'Shajara o‘chirildi',
              });
            }
            return deleted ? sendJson(res, 200, { ok: true }) : sendJson(res, 404, { error: 'Shajara topilmadi.' });
          }
        }

        // Admin-only routes
        if (pathname.startsWith('/api/admin/')) {
          if (currentUser.role !== 'admin') {
            return sendJson(res, 403, { error: 'Faqat adminlar uchun ruxsat etilgan.' });
          }
          if (method === 'GET' && pathname === '/api/admin/overview') {
            return sendJson(res, 200, db.getAdminOverview());
          }
          const roleMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)\/role$/);
          if (method === 'PATCH' && roleMatch) {
            const targetUserId = decodeURIComponent(roleMatch[1]);
            const body = await readJsonBody(req);
            const nextRole = body.role === 'admin' ? 'admin' : 'user';
            if (targetUserId === currentUser.id && nextRole !== 'admin') {
              return sendJson(res, 400, { error: 'O‘z admin huquqingizni olib tashlay olmaysiz.' });
            }
            const updatedUser = db.updateUserRole(targetUserId, nextRole);
            if (!updatedUser) {
              return sendJson(res, 404, { error: 'Foydalanuvchi topilmadi.' });
            }
            return sendJson(res, 200, { user: updatedUser });
          }
        }

        return sendJson(res, 404, { error: 'API endpoint topilmadi.' });
      }

      if (fs.existsSync(distDir)) {
        const cleanPath = pathname === '/' ? '/index.html' : pathname;
        const candidate = path.normalize(path.join(distDir, cleanPath));
        const filePath = candidate.startsWith(distDir) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()
          ? candidate
          : path.join(distDir, 'index.html');
        const ext = path.extname(filePath).toLowerCase();
        const content = fs.readFileSync(filePath);
        res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
        res.end(content);
        return;
      }

      sendJson(res, 404, { error: 'Not found' });
    } catch (err) {
      const status = err?.status || 500;
      sendJson(res, status, { error: err?.message || 'Server xatoligi' });
    }
  });

  server.on('close', () => db.close());
  return server;
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isDirectRun) {
  const port = Number(process.env.PORT || 4000);
  const host = process.env.HOST || '0.0.0.0';
  const server = createAppServer();
  server.listen(port, host, () => {
    console.log(`Shajara API running at http://${host}:${port}`);
  });
}
