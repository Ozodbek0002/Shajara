import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Initialize SQLite database and return typed repository helpers.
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
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_trees_user_id ON trees(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
  `);

  const stmt = {
    insertUser: db.prepare(
      'INSERT INTO users (id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)',
    ),
    findUserByEmail: db.prepare('SELECT id, name, email, password_hash, created_at FROM users WHERE email = ?'),
    findUserById: db.prepare('SELECT id, name, email, created_at FROM users WHERE id = ?'),
    insertSession: db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)'),
    findSessionUser: db.prepare(`
      SELECT u.id, u.name, u.email, u.created_at, s.expires_at
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token = ?
    `),
    deleteSession: db.prepare('DELETE FROM sessions WHERE token = ?'),
    purgeExpiredSessions: db.prepare('DELETE FROM sessions WHERE expires_at < ?'),
    listTrees: db.prepare(
      'SELECT id, title, data_json, created_at, updated_at FROM trees WHERE user_id = ? ORDER BY updated_at DESC',
    ),
    getTree: db.prepare(
      'SELECT id, user_id, title, data_json, created_at, updated_at FROM trees WHERE id = ? AND user_id = ?',
    ),
    insertTree: db.prepare(
      'INSERT INTO trees (id, user_id, title, data_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    ),
    updateTree: db.prepare(
      'UPDATE trees SET title = ?, data_json = ?, updated_at = ? WHERE id = ? AND user_id = ?',
    ),
    deleteTree: db.prepare('DELETE FROM trees WHERE id = ? AND user_id = ?'),
  };

  return {
    close: () => db.close(),
    createUser({ id, name, email, passwordHash }) {
      const now = new Date().toISOString();
      stmt.insertUser.run(id, name, email, passwordHash, now);
      return { id, name, email, createdAt: now };
    },
    findUserByEmail(email) {
      return stmt.findUserByEmail.get(email) ?? null;
    },
    findUserById(id) {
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
      return { id, title, data, createdAt: now, updatedAt: now };
    },
    updateTree({ id, userId, title, data }) {
      const now = new Date().toISOString();
      const result = stmt.updateTree.run(title, JSON.stringify(data), now, id, userId);
      if (result.changes === 0) return null;
      return this.getTree(id, userId);
    },
    deleteTree(id, userId) {
      const result = stmt.deleteTree.run(id, userId);
      return result.changes > 0;
    },
  };
}

function mapTreeRow(row) {
  return {
    id: row.id,
    title: row.title,
    data: JSON.parse(row.data_json),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
