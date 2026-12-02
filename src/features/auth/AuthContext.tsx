import React, { createContext, useContext, useEffect, useState } from 'react';
import { ApiUnavailableError, apiRequest } from '@/shared/lib/api';
import { appendLocalActivity } from '@/shared/lib/activityClient';
import type { AuthUser, UserRole } from '@/shared/types/shajara';

export type StorageBackendMode = 'server' | 'local';

export interface LocalUserEntry {
  id: string;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  createdAt: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  backendMode: StorageBackendMode;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (name: string, email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

export const LOCAL_USERS_KEY = 'shajara_local_users_v1';
const LOCAL_SESSION_KEY = 'shajara_local_session_v1';

const AuthContext = createContext<AuthContextValue | null>(null);

export function readLocalUsers(): LocalUserEntry[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || '[]') as LocalUserEntry[];
    if (!parsed.some((u) => u.role === 'admin')) {
      const seeded: LocalUserEntry = {
        id: 'local-admin-1',
        name: 'Bosh Admin',
        email: 'admin@shajara.uz',
        password: 'admin12345',
        role: 'admin',
        createdAt: new Date().toISOString(),
      };
      const next = [seeded, ...parsed];
      localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(next));
      return next;
    }
    return parsed;
  } catch {
    return [];
  }
}

function readLocalSession(): AuthUser | null {
  try {
    const raw = localStorage.getItem(LOCAL_SESSION_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [backendMode, setBackendMode] = useState<StorageBackendMode>('server');

  useEffect(() => {
    let active = true;
    apiRequest<{ user: AuthUser }>('/api/auth/me')
      .then((res) => {
        if (active) {
          setBackendMode('server');
          setUser(res.user);
        }
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiUnavailableError) {
          setBackendMode('local');
          readLocalUsers();
          setUser(readLocalSession());
        } else {
          setBackendMode('server');
          setUser(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const loginLocal = (email: string, password: string): AuthUser => {
    const cleanEmail = email.trim().toLowerCase();
    const match = readLocalUsers().find((u) => u.email === cleanEmail && u.password === password);
    if (!match) throw new Error('Email yoki parol noto‘g‘ri.');
    const sessionUser: AuthUser = {
      id: match.id,
      name: match.name,
      email: match.email,
      role: match.role || 'user',
      createdAt: match.createdAt,
    };
    localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(sessionUser));
    appendLocalActivity(sessionUser, 'LOGIN', '', 'Tizimga kirdi');
    setUser(sessionUser);
    return sessionUser;
  };

  const registerLocal = (name: string, email: string, password: string): AuthUser => {
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (cleanName.length < 2) throw new Error('Ism kamida 2 ta belgidan iborat bo‘lishi kerak.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) throw new Error('To‘g‘ri email manzilini kiriting.');
    if (password.length < 6) throw new Error('Parol kamida 6 ta belgidan iborat bo‘lishi kerak.');

    const users = readLocalUsers();
    if (users.some((u) => u.email === cleanEmail)) {
      throw new Error('Bu email allaqachon ro‘yxatdan o‘tgan.');
    }
    const created: LocalUserEntry = {
      id: `local-${Date.now().toString(36)}`,
      name: cleanName,
      email: cleanEmail,
      password,
      role: 'user',
      createdAt: new Date().toISOString(),
    };
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify([...users, created]));
    const sessionUser: AuthUser = {
      id: created.id,
      name: created.name,
      email: created.email,
      role: 'user',
      createdAt: created.createdAt,
    };
    localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(sessionUser));
    appendLocalActivity(sessionUser, 'REGISTER', `${cleanName.split(/\s+/)[0]} oilasi shajarasi`, 'Yangi hisob ro‘yxatdan o‘tdi');
    setUser(sessionUser);
    return sessionUser;
  };

  const login = async (email: string, password: string) => {
    if (backendMode === 'local') return loginLocal(email, password);
    try {
      const res = await apiRequest<{ user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setUser(res.user);
      return res.user;
    } catch (err) {
      if (err instanceof ApiUnavailableError) {
        setBackendMode('local');
        return loginLocal(email, password);
      }
      throw err;
    }
  };

  const register = async (name: string, email: string, password: string) => {
    if (backendMode === 'local') return registerLocal(name, email, password);
    try {
      const res = await apiRequest<{ user: AuthUser }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, password }),
      });
      setUser(res.user);
      return res.user;
    } catch (err) {
      if (err instanceof ApiUnavailableError) {
        setBackendMode('local');
        return registerLocal(name, email, password);
      }
      throw err;
    }
  };

  const logout = async () => {
    if (backendMode === 'server') {
      await apiRequest('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    } else if (user) {
      appendLocalActivity(user, 'LOGOUT', '', 'Tizimdan chiqdi');
    }
    localStorage.removeItem(LOCAL_SESSION_KEY);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, backendMode, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
