import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { hashPassword } from './auth.mjs';

/**
 * Initialize SQLite database, run lightweight migrations, seed default admin if missing,
 * and return repository helpers for users, sessions, and trees.
 */
export function openDatabase(dbPath = path.join(process.cwd(), 'server', 'data', 'shajara.db')) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS trees (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      data_json TEXT NOT NULL,
      export_count INTEGER NOT NULL DEFAULT 0,
      last_export_format TEXT,
      last_exported_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_trees_user_id ON trees(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
  `);

  // Safe migrations for existing DB files
  const userCols = db.prepare('PRAGMA table_info(users)').all();
  if (!userCols.some((c) => c.name === 'role')) {
    db.exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user'");
  }
  const treeCols = db.prepare('PRAGMA table_info(trees)').all();
  if (!treeCols.some((c) => c.name === 'export_count')) {
    db.exec('ALTER TABLE trees ADD COLUMN export_count INTEGER NOT NULL DEFAULT 0');
  }
  if (!treeCols.some((c) => c.name === 'last_export_format')) {
    db.exec('ALTER TABLE trees ADD COLUMN last_export_format TEXT');
  }
  if (!treeCols.some((c) => c.name === 'last_exported_at')) {
    db.exec('ALTER TABLE trees ADD COLUMN last_exported_at TEXT');
  }

  // Seed default admin account if no admin exists yet
  const adminCount = db.prepare("SELECT COUNT(*) as cnt FROM users WHERE role = 'admin'").get();
  if (!adminCount || adminCount.cnt === 0) {
    const adminEmail = (process.env.ADMIN_EMAIL || 'admin@shajara.uz').trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD || 'admin12345';
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(adminEmail);
    if (existing) {
      db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(existing.id);
    } else {
      db.prepare(
        'INSERT INTO users (id, name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      ).run(
        crypto.randomUUID(),
        'Bosh Admin',
        adminEmail,
        hashPassword(adminPassword),
        'admin',
        new Date().toISOString(),
      );
    }
  }

  const stmt = {
    insertUser: db.prepare(
      'INSERT INTO users (id, name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    ),
    findUserByEmail: db.prepare(
      'SELECT id, name, email, password_hash, role, created_at FROM users WHERE email = ?',
    ),
    findUserById: db.prepare('SELECT id, name, email, role, created_at FROM users WHERE id = ?'),
    updateUserRole: db.prepare('UPDATE users SET role = ? WHERE id = ?'),
    insertSession: db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)'),
    findSessionUser: db.prepare(`
      SELECT u.id, u.name, u.email, u.role, u.created_at, s.expires_at
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token = ?
    `),
    deleteSession: db.prepare('DELETE FROM sessions WHERE token = ?'),
    purgeExpiredSessions: db.prepare('DELETE FROM sessions WHERE expires_at < ?'),
    listTrees: db.prepare(
      'SELECT id, title, data_json, export_count, last_export_format, last_exported_at, created_at, updated_at FROM trees WHERE user_id = ? ORDER BY updated_at DESC',
    ),
    getTree: db.prepare(
      'SELECT id, user_id, title, data_json, export_count, last_export_format, last_exported_at, created_at, updated_at FROM trees WHERE id = ? AND user_id = ?',
    ),
    insertTree: db.prepare(
      'INSERT INTO trees (id, user_id, title, data_json, export_count, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?)',
    ),
    updateTree: db.prepare(
      'UPDATE trees SET title = ?, data_json = ?, updated_at = ? WHERE id = ? AND user_id = ?',
    ),
    recordExport: db.prepare(
      'UPDATE trees SET export_count = export_count + 1, last_export_format = ?, last_exported_at = ? WHERE id = ? AND user_id = ?',
    ),
    deleteTree: db.prepare('DELETE FROM trees WHERE id = ? AND user_id = ?'),
    deleteTreeAdmin: db.prepare('DELETE FROM trees WHERE id = ?'),
    listAllUsers: db.prepare('SELECT id, name, email, role, created_at FROM users ORDER BY created_at DESC'),
    listAllTrees: db.prepare(`
      SELECT t.id, t.user_id, u.name as owner_name, u.email as owner_email, t.title, t.data_json, t.export_count, t.last_export_format, t.last_exported_at, t.updated_at
      FROM trees t
      JOIN users u ON u.id = t.user_id
      ORDER BY t.updated_at DESC
    `),
  };

  return {
    close: () => db.close(),
    createUser({ id, name, email, passwordHash, role = 'user' }) {
      const now = new Date().toISOString();
      stmt.insertUser.run(id, name, email, passwordHash, role, now);
      return { id, name, email, role, createdAt: now };
    },
    findUserByEmail(email) {
      return stmt.findUserByEmail.get(email) ?? null;
    },
    findUserById(id) {
      return stmt.findUserById.get(id) ?? null;
    },
    updateUserRole(id, role) {
      const res = stmt.updateUserRole.run(role, id);
      if (res.changes === 0) return null;
      return stmt.findUserById.get(id) ?? null;
    },
    createSession(token, userId, ttlMs = 1000 * 60 * 60 * 24 * 14) {
      const now = Date.now();
      stmt.purgeExpiredSessions.run(now);
      stmt.insertSession.run(token, userId, now + ttlMs);
    },
    getSessionUser(token) {
      if (!token) return null;
      const row = stmt.findSessionUser.get(token);
      if (!row) return null;
      if (row.expires_at < Date.now()) {
        stmt.deleteSession.run(token);
        return null;
      }
      return {
        id: row.id,
        name: row.name,
        email: row.email,
        role: row.role || 'user',
        createdAt: row.created_at,
      };
    },
    deleteSession(token) {
      if (token) stmt.deleteSession.run(token);
    },
    listTrees(userId) {
      return stmt.listTrees.all(userId).map(mapTreeRow);
    },
    getTree(id, userId) {
      const row = stmt.getTree.get(id, userId);
      return row ? mapTreeRow(row) : null;
    },
    createTree({ id, userId, title, data }) {
      const now = new Date().toISOString();
      stmt.insertTree.run(id, userId, title, JSON.stringify(data), now, now);
      return {
        id,
        title,
        data,
        exportCount: 0,
        lastExportFormat: null,
        lastExportedAt: null,
        createdAt: now,
        updatedAt: now,
      };
    },
    updateTree({ id, userId, title, data }) {
      const now = new Date().toISOString();
      const result = stmt.updateTree.run(title, JSON.stringify(data), now, id, userId);
      if (result.changes === 0) return null;
      return this.getTree(id, userId);
    },
    recordTreeExport({ id, userId, format }) {
      const now = new Date().toISOString();
      const result = stmt.recordExport.run(format, now, id, userId);
      if (result.changes === 0) return null;
      return this.getTree(id, userId);
    },
    deleteTree(id, userId) {
      const result = stmt.deleteTree.run(id, userId);
      return result.changes > 0;
    },
    deleteTreeByAdmin(id) {
      const result = stmt.deleteTreeAdmin.run(id);
      return result.changes > 0;
    },
    getAdminOverview() {
      const rawUsers = stmt.listAllUsers.all();
      const rawTrees = stmt.listAllTrees.all();

      const trees = rawTrees.map((row) => {
        const data = JSON.parse(row.data_json);
        const memberCount = data?.people ? Object.keys(data.people).length : 0;
        const unionCount = data?.unions ? Object.keys(data.unions).length : 0;
        return {
          id: row.id,
          userId: row.user_id,
          ownerName: row.owner_name,
          ownerEmail: row.owner_email,
          title: row.title,
          memberCount,
          unionCount,
          exportCount: row.export_count || 0,
          lastExportFormat: row.last_export_format || null,
          lastExportedAt: row.last_exported_at || null,
          updatedAt: row.updated_at,
          data,
        };
      });

      const users = rawUsers.map((u) => {
        const userTrees = trees.filter((t) => t.userId === u.id);
        const memberCount = userTrees.reduce((sum, t) => sum + t.memberCount, 0);
        const exportCount = userTrees.reduce((sum, t) => sum + t.exportCount, 0);
        const lastExportedAt =
          userTrees
            .map((t) => t.lastExportedAt)
            .filter(Boolean)
            .sort()
            .at(-1) || null;
        return {
          id: u.id,
          name: u.name,
          email: u.email,
          role: u.role || 'user',
          createdAt: u.created_at,
          treeCount: userTrees.length,
          memberCount,
          exportCount,
          lastExportedAt,
        };
      });

      const totalMembers = trees.reduce((sum, t) => sum + t.memberCount, 0);
      const totalExports = trees.reduce((sum, t) => sum + t.exportCount, 0);

      return {
        stats: {
          totalUsers: users.length,
          totalTrees: trees.length,
          totalMembers,
          totalExports,
        },
        users,
        trees,
      };
    },
  };
}

function mapTreeRow(row) {
  return {
    id: row.id,
    title: row.title,
    data: JSON.parse(row.data_json),
    exportCount: row.export_count || 0,
    lastExportFormat: row.last_export_format || null,
    lastExportedAt: row.last_exported_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
