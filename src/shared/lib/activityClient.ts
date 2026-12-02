import { apiRequest } from '@/shared/lib/api';
import type { ActivityAction, ActivityLogEntry, AuthUser } from '@/shared/types/shajara';

const LOCAL_ACTIVITY_KEY = 'shajara_local_activity_v1';

export function readLocalActivities(): ActivityLogEntry[] {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_ACTIVITY_KEY) || '[]') as ActivityLogEntry[];
  } catch {
    return [];
  }
}

export function appendLocalActivity(
  user: Pick<AuthUser, 'id' | 'name' | 'email'>,
  action: ActivityAction,
  targetTitle = '',
  details = '',
) {
  const next: ActivityLogEntry = {
    id: `act-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    action,
    targetTitle,
    details,
    createdAt: new Date().toISOString(),
  };
  const current = readLocalActivities();
  localStorage.setItem(LOCAL_ACTIVITY_KEY, JSON.stringify([next, ...current].slice(0, 250)));
}

export function logClientActivity(
  backendMode: 'server' | 'local',
  user: AuthUser | null,
  action: ActivityAction,
  targetTitle = '',
  details = '',
) {
  if (!user) return;
  if (backendMode === 'local') {
    appendLocalActivity(user, action, targetTitle, details);
    return;
  }
  apiRequest('/api/activity', {
    method: 'POST',
    body: JSON.stringify({ action, targetTitle, details }),
  }).catch(() => undefined);
}
