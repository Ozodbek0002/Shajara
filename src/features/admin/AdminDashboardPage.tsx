import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Users,
  GitFork,
  Activity,
  Search,
  Eye,
  X,
  LogOut,
  RefreshCw,
  UserCog,
  ArrowRight,
} from 'lucide-react';
import { LOCAL_USERS_KEY, readLocalUsers, useAuth } from '@/features/auth/AuthContext';
import { apiRequest } from '@/shared/lib/api';
import { readLocalActivities } from '@/shared/lib/activityClient';
import { computeTreeLayout } from '@/features/tree/lib/layoutEngine';
import { computeYettiPusht } from '@/features/tree/lib/yettiPusht';
import { TreeCanvas } from '@/features/tree/components/TreeCanvas';
import { Logo } from '@/shared/ui/Logo';
import { ThemeToggle } from '@/shared/ui/Controls';
import type {
  ActivityAction,
  AdminOverviewResponse,
  AdminTreeSummary,
  AdminUserSummary,
  ShajaraTreeRecord,
} from '@/shared/types/shajara';

type AdminTab = 'activities' | 'users' | 'trees';

const ACTION_META: Record<ActivityAction, { label: string; color: string }> = {
  REGISTER: { label: 'Ro‘yxatdan o‘tdi', color: 'bg-emerald-500/15 text-emerald-400 border-emerald-400/30' },
  LOGIN: { label: 'Tizimga kirdi', color: 'bg-sky-500/15 text-sky-400 border-sky-400/30' },
  LOGOUT: { label: 'Chiqdi', color: 'bg-slate-500/15 text-slate-400 border-slate-400/30' },
  CREATE_TREE: { label: 'Yangi shajara', color: 'bg-teal-500/15 text-teal-400 border-teal-400/30' },
  UPDATE_TREE: { label: 'Shajara saqlandi', color: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25' },
  DELETE_TREE: { label: 'Shajara o‘chirildi', color: 'bg-rose-500/15 text-rose-400 border-rose-400/30' },
  ADD_MEMBER: { label: 'A’zo qo‘shdi', color: 'bg-amber-500/15 text-amber-400 border-amber-400/30' },
  UPDATE_MEMBER: { label: 'Profil tahriri', color: 'bg-indigo-500/15 text-indigo-400 border-indigo-400/30' },
  DELETE_MEMBER: { label: 'A’zo o‘chirdi', color: 'bg-rose-500/15 text-rose-400 border-rose-400/30' },
  EXPORT_TREE: { label: 'Eksport qildi', color: 'bg-violet-500/15 text-violet-400 border-violet-400/30' },
};

function buildLocalOverview(): AdminOverviewResponse {
  const localUsers = readLocalUsers();
  const activities = readLocalActivities();
  const trees: AdminTreeSummary[] = [];

  for (const u of localUsers) {
    try {
      const raw = localStorage.getItem(`shajara_local_trees_${u.id}`);
      const list = raw ? (JSON.parse(raw) as ShajaraTreeRecord[]) : [];
      for (const tr of list) {
        trees.push({
          id: tr.id,
          userId: u.id,
          ownerName: u.name,
          ownerEmail: u.email,
          title: tr.title,
          memberCount: Object.keys(tr.data?.people || {}).length,
          unionCount: Object.keys(tr.data?.unions || {}).length,
          updatedAt: tr.updatedAt,
          data: tr.data,
        });
      }
    } catch {
      // ignore corrupted local entry
    }
  }

  const users: AdminUserSummary[] = localUsers.map((u) => {
    const userTrees = trees.filter((t) => t.userId === u.id);
    const lastAct = activities.find((a) => a.userId === u.id);
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      createdAt: u.createdAt,
      treeCount: userTrees.length,
      memberCount: userTrees.reduce((sum, t) => sum + t.memberCount, 0),
      lastActiveAt: lastAct?.createdAt || null,
    };
  });

  return {
    stats: {
      totalUsers: users.length,
      totalTrees: trees.length,
      totalMembers: trees.reduce((sum, t) => sum + t.memberCount, 0),
      totalActivities: activities.length,
    },
    users,
    trees,
    activities,
  };
}

function formatTime(iso?: string | null) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('uz-UZ', {
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function AdminDashboardPage() {
  const { user, backendMode, logout } = useAuth();
  const [tab, setTab] = useState<AdminTab>('activities');
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState<string>('ALL');
  const [previewTree, setPreviewTree] = useState<AdminTreeSummary | null>(null);

  const loadOverview = async () => {
    setLoading(true);
    setError('');
    try {
      if (backendMode === 'local') {
        setOverview(buildLocalOverview());
      } else {
        const res = await apiRequest<AdminOverviewResponse>('/api/admin/overview');
        setOverview(res);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin ma’lumotlarini yuklashda xatolik');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backendMode]);

  const handleToggleRole = async (target: AdminUserSummary) => {
    if (target.id === user?.id) return;
    const nextRole = target.role === 'admin' ? 'user' : 'admin';
    if (backendMode === 'local') {
      const updated = readLocalUsers().map((u) => (u.id === target.id ? { ...u, role: nextRole } : u));
      localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(updated));
      setOverview(buildLocalOverview());
      return;
    }
    await apiRequest(`/api/admin/users/${encodeURIComponent(target.id)}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role: nextRole }),
    });
    await loadOverview();
  };

  const filteredActivities = useMemo(() => {
    if (!overview) return [];
    const q = search.trim().toLowerCase();
    return overview.activities.filter((act) => {
      if (actionFilter !== 'ALL' && act.action !== actionFilter) return false;
      if (!q) return true;
      return `${act.userName} ${act.userEmail} ${act.targetTitle || ''} ${act.details || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [overview, search, actionFilter]);

  const filteredUsers = useMemo(() => {
    if (!overview) return [];
    const q = search.trim().toLowerCase();
    if (!q) return overview.users;
    return overview.users.filter((u) => `${u.name} ${u.email}`.toLowerCase().includes(q));
  }, [overview, search]);

  const filteredTrees = useMemo(() => {
    if (!overview) return [];
    const q = search.trim().toLowerCase();
    if (!q) return overview.trees;
    return overview.trees.filter((t) => `${t.title} ${t.ownerName} ${t.ownerEmail}`.toLowerCase().includes(q));
  }, [overview, search]);

  const previewLayout = useMemo(
    () => (previewTree ? computeTreeLayout(previewTree.data, 'vertical') : null),
    [previewTree],
  );
  const previewPusht = useMemo(() => {
    if (!previewTree) return null;
    const focus = previewTree.data.rootFocusId || Object.keys(previewTree.data.people)[0];
    return computeYettiPusht(previewTree.data, focus);
  }, [previewTree]);

  return (
    <div className="min-h-screen bg-archival-mesh flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] backdrop-blur-xl px-4 sm:px-6 py-3">
        <div className="mx-auto max-w-6xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Logo size="sm" />
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 border border-amber-400/35 px-3 py-1 text-xs font-extrabold text-amber-400">
              <ShieldCheck className="h-3.5 w-3.5" />
              Admin Panel
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadOverview}
              className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold hover:border-[var(--border-strong)] cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Yangilash
            </button>
            <Link
              to="/builder"
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-400 to-emerald-600 px-3.5 py-1.5 text-xs font-extrabold text-slate-950"
            >
              Muharrirga o‘tish
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <ThemeToggle />
            <button
              type="button"
              onClick={logout}
              className="glass-pill inline-flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-muted)] hover:text-rose-400 cursor-pointer"
              title="Chiqish"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 py-7 space-y-6">
        {error && (
          <div className="rounded-2xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-400">
            {error}
          </div>
        )}

        {/* Bento KPI Summary */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Jami foydalanuvchilar', value: overview?.stats.totalUsers ?? 0, icon: Users, accent: 'text-emerald-400' },
            { label: 'Yaratilgan shajaralar', value: overview?.stats.totalTrees ?? 0, icon: GitFork, accent: 'text-teal-400' },
            { label: 'Jami oila a’zolari', value: overview?.stats.totalMembers ?? 0, icon: UserCog, accent: 'text-amber-400' },
            { label: 'Qayd etilgan harakatlar', value: overview?.stats.totalActivities ?? 0, icon: Activity, accent: 'text-sky-400' },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.label} className="glass-panel rounded-3xl p-5 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-[var(--text-muted)]">{card.label}</div>
                  <div className={`mt-1 text-2xl sm:text-3xl font-extrabold ${card.accent}`}>{card.value}</div>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
                  <Icon className={`h-5 w-5 ${card.accent}`} />
                </div>
              </div>
            );
          })}
        </section>

        {/* Filter & Tabs Bar */}
        <section className="glass-panel rounded-3xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-2xl bg-[var(--bg-subtle)] p-1 border border-[var(--border-hairline)]">
              {[
                { id: 'activities', label: 'Harakatlar jurnali', icon: Activity },
                { id: 'users', label: 'Foydalanuvchilar', icon: Users },
                { id: 'trees', label: 'Barcha shajaralar', icon: GitFork },
              ].map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id as AdminTab)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition cursor-pointer ${
                      active
                        ? 'bg-emerald-500 text-slate-950 shadow-sm'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Ism, email yoki shajara qidirish..."
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] pl-9 pr-3.5 py-2 text-xs outline-none focus:border-emerald-400"
              />
            </div>
          </div>

          {tab === 'activities' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {(['ALL', 'REGISTER', 'LOGIN', 'CREATE_TREE', 'ADD_MEMBER', 'UPDATE_TREE', 'DELETE_MEMBER', 'EXPORT_TREE'] as const).map(
                  (code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setActionFilter(code)}
                      className={`rounded-full px-3 py-1 text-[11px] font-bold border transition cursor-pointer ${
                        actionFilter === code
                          ? 'bg-emerald-500/20 border-emerald-400 text-[var(--accent-emerald)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {code === 'ALL' ? 'Barchasi' : ACTION_META[code].label}
                    </button>
                  ),
                )}
              </div>

              <div className="divide-y divide-[var(--border-hairline)] rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 overflow-hidden">
                {filteredActivities.length === 0 ? (
                  <div className="p-8 text-center text-sm text-[var(--text-muted)]">
                    Hozircha harakatlar qayd etilmagan.
                  </div>
                ) : (
                  filteredActivities.map((act) => {
                    const meta = ACTION_META[act.action] || {
                      label: act.action,
                      color: 'bg-slate-500/15 text-slate-300 border-slate-400/30',
                    };
                    return (
                      <div key={act.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-[11px] font-extrabold text-emerald-400">
                            {act.userName[0]?.toUpperCase() || '?'}
                          </span>
                          <div className="min-w-0">
                            <div className="font-bold text-[var(--text-primary)] truncate">
                              {act.userName}{' '}
                              <span className="font-normal text-[var(--text-muted)]">({act.userEmail})</span>
                            </div>
                            <div className="text-[11px] text-[var(--text-secondary)] truncate">
                              {act.targetTitle ? <span className="font-semibold">{act.targetTitle} — </span> : null}
                              {act.details}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${meta.color}`}>
                            {meta.label}
                          </span>
                          <span className="text-[11px] text-[var(--text-muted)]">{formatTime(act.createdAt)}</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {tab === 'users' && (
            <div className="overflow-x-auto rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-hairline)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-3">Foydalanuvchi</th>
                    <th className="px-4 py-3">Rol</th>
                    <th className="px-4 py-3">Shajaralar</th>
                    <th className="px-4 py-3">A’zolar</th>
                    <th className="px-4 py-3">Oxirgi faollik</th>
                    <th className="px-4 py-3 text-right">Boshqaruv</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-[var(--bg-subtle)]">
                      <td className="px-4 py-3">
                        <div className="font-bold text-[var(--text-primary)]">{u.name}</div>
                        <div className="text-[11px] text-[var(--text-muted)]">{u.email}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold border ${
                            u.role === 'admin'
                              ? 'bg-amber-500/15 text-amber-400 border-amber-400/35'
                              : 'bg-emerald-500/10 text-emerald-400 border-emerald-400/25'
                          }`}
                        >
                          {u.role === 'admin' ? 'Admin' : 'Foydalanuvchi'}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-bold">{u.treeCount}</td>
                      <td className="px-4 py-3 font-bold">{u.memberCount}</td>
                      <td className="px-4 py-3 text-[var(--text-muted)]">{formatTime(u.lastActiveAt || u.createdAt)}</td>
                      <td className="px-4 py-3 text-right">
                        {u.id !== user?.id ? (
                          <button
                            type="button"
                            onClick={() => handleToggleRole(u)}
                            className="glass-pill rounded-full px-3 py-1 text-[11px] font-bold hover:border-[var(--border-strong)] cursor-pointer"
                          >
                            {u.role === 'admin' ? 'User qilish' : 'Admin qilish'}
                          </button>
                        ) : (
                          <span className="text-[11px] text-[var(--text-muted)]">Joriy hisob</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'trees' && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredTrees.length === 0 ? (
                <div className="col-span-full p-8 text-center text-sm text-[var(--text-muted)]">
                  Shajaralar topilmadi.
                </div>
              ) : (
                filteredTrees.map((tr) => (
                  <div
                    key={tr.id}
                    className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 p-4 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-extrabold">{tr.title}</h3>
                        <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--accent-emerald)]">
                          {tr.memberCount} a’zo
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[var(--text-secondary)]">
                        Egasi: <span className="font-semibold">{tr.ownerName}</span> ({tr.ownerEmail})
                      </p>
                      <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                        Yangilangan: {formatTime(tr.updatedAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPreviewTree(tr)}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] py-2 text-xs font-extrabold hover:border-[var(--border-strong)] hover:text-[var(--accent-emerald)] transition cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Daraxtni ko‘rish
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </section>
      </main>

      {/* Read-only Live Tree Inspector Modal */}
      {previewTree && previewLayout && previewPusht && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="glass-panel w-full max-w-5xl h-[80vh] rounded-3xl overflow-hidden flex flex-col">
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-5 py-3">
              <div>
                <div className="text-sm font-extrabold">{previewTree.title}</div>
                <div className="text-xs text-[var(--text-muted)]">
                  {previewTree.ownerName} ({previewTree.ownerEmail}) • {previewTree.memberCount} ta a’zo
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewTree(null)}
                className="glass-pill flex h-8 w-8 items-center justify-center rounded-full cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <TreeCanvas
              layout={previewLayout}
              selectedId={previewTree.data.rootFocusId}
              focusRootId={previewTree.data.rootFocusId}
              focusMode={false}
              lineagePersonIds={previewPusht.lineagePersonIds}
              lineageUnionIds={previewPusht.lineageUnionIds}
              yettiPushtSteps={previewPusht.steps}
              onSelectPerson={() => undefined}
              onAddRelative={() => undefined}
              centerTrigger={1}
            />
          </div>
        </div>
      )}
    </div>
  );
}
