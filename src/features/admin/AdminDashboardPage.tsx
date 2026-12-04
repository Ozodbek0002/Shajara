import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Users,
  GitFork,
  Download,
  Search,
  LogOut,
  RefreshCw,
  UserCog,
  ArrowRight,
  ArrowDownUp,
  ArrowLeftRight,
  Compass,
  Trash2,
} from 'lucide-react';
import { LOCAL_USERS_KEY, readLocalUsers, useAuth } from '@/features/auth/AuthContext';
import { apiRequest } from '@/shared/lib/api';
import { computeTreeLayout } from '@/features/tree/lib/layoutEngine';
import { computeYettiPusht } from '@/features/tree/lib/yettiPusht';
import { findPartnerUnions } from '@/features/tree/lib/treeMutations';
import { TreeCanvas } from '@/features/tree/components/TreeCanvas';
import { MemberDrawer } from '@/features/tree/components/MemberDrawer';
import { Logo } from '@/shared/ui/Logo';
import { ThemeToggle } from '@/shared/ui/Controls';
import type {
  AdminOverviewResponse,
  AdminTreeSummary,
  AdminUserSummary,
  LayoutOrientation,
  ShajaraTreeRecord,
} from '@/shared/types/shajara';

function buildLocalOverview(): AdminOverviewResponse {
  const localUsers = readLocalUsers();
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
          exportCount: tr.exportCount || 0,
          lastExportFormat: tr.lastExportFormat || null,
          lastExportedAt: tr.lastExportedAt || null,
          updatedAt: tr.updatedAt,
          data: tr.data,
        });
      }
    } catch {
      // ignore invalid local entry
    }
  }

  const users: AdminUserSummary[] = localUsers.map((u) => {
    const userTrees = trees.filter((t) => t.userId === u.id);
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
      role: u.role,
      createdAt: u.createdAt,
      treeCount: userTrees.length,
      memberCount: userTrees.reduce((sum, t) => sum + t.memberCount, 0),
      exportCount,
      lastExportedAt,
    };
  });

  return {
    stats: {
      totalUsers: users.length,
      totalTrees: trees.length,
      totalMembers: trees.reduce((sum, t) => sum + t.memberCount, 0),
      totalExports: trees.reduce((sum, t) => sum + t.exportCount, 0),
    },
    users,
    trees,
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
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const [selectedTreeId, setSelectedTreeId] = useState<string>('');
  const [selectedPersonId, setSelectedPersonId] = useState<string | undefined>(undefined);
  const [orientation, setOrientation] = useState<LayoutOrientation>('vertical');
  const [focusMode, setFocusMode] = useState(false);
  const [mobileTab, setMobileTab] = useState<'users' | 'tree'>('users');
  const [confirmDeleteTreeId, setConfirmDeleteTreeId] = useState<string | null>(null);
  const [centerTrigger, setCenterTrigger] = useState(0);

  const loadOverview = async () => {
    setLoading(true);
    setError('');
    try {
      const data =
        backendMode === 'local'
          ? buildLocalOverview()
          : await apiRequest<AdminOverviewResponse>('/api/admin/overview');
      setOverview(data);
      if (data.trees.length > 0 && !data.trees.some((t) => t.id === selectedTreeId)) {
        const preferred = data.trees.find((t) => t.exportCount > 0) || data.trees[0];
        setSelectedTreeId(preferred.id);
        setSelectedPersonId(undefined);
        setCenterTrigger((c) => c + 1);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin ma’lumotlarini yuklashda xatolik');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOverview();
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

  const filteredUsers = useMemo(() => {
    if (!overview) return [];
    const q = search.trim().toLowerCase();
    if (!q) return overview.users;
    return overview.users.filter((u) => {
      const userTrees = overview.trees.filter((t) => t.userId === u.id);
      const treeTitles = userTrees.map((t) => t.title).join(' ');
      return `${u.name} ${u.email} ${treeTitles}`.toLowerCase().includes(q);
    });
  }, [overview, search]);

  const activeTree = useMemo(
    () => overview?.trees.find((t) => t.id === selectedTreeId) || overview?.trees[0] || null,
    [overview, selectedTreeId],
  );

  const activeLayout = useMemo(
    () => (activeTree ? computeTreeLayout(activeTree.data, orientation) : null),
    [activeTree, orientation],
  );

  const focusAnchorId = activeTree
    ? activeTree.data.rootFocusId || selectedPersonId || Object.keys(activeTree.data.people)[0]
    : undefined;

  const { steps: yettiPushtSteps, lineagePersonIds, lineageUnionIds } = useMemo(
    () =>
      activeTree
        ? computeYettiPusht(activeTree.data, focusAnchorId)
        : { steps: [], lineagePersonIds: new Set<string>(), lineageUnionIds: new Set<string>() },
    [activeTree, focusAnchorId],
  );

  const selectedPerson =
    activeTree && selectedPersonId ? activeTree.data.people[selectedPersonId] || null : null;

  const selectedPartnerUnions = useMemo(() => {
    if (!activeTree || !selectedPerson) return [];
    return findPartnerUnions(activeTree.data, selectedPerson.id)
      .filter((u) => Boolean(u.partner1Id && u.partner2Id))
      .map((u) => {
        const partnerId = u.partner1Id === selectedPerson.id ? u.partner2Id : u.partner1Id;
        return {
          union: u,
          partner: partnerId ? activeTree.data.people[partnerId] : undefined,
        };
      });
  }, [activeTree, selectedPerson]);

  const handleSelectTree = (tree: AdminTreeSummary) => {
    setSelectedTreeId(tree.id);
    setSelectedPersonId(undefined);
    setMobileTab('tree');
    setCenterTrigger((c) => c + 1);
  };

  const handleDeleteAdminTree = async (tree: AdminTreeSummary) => {
    if (backendMode === 'local') {
      const key = `shajara_local_trees_${tree.userId}`;
      try {
        const list = JSON.parse(localStorage.getItem(key) || '[]') as ShajaraTreeRecord[];
        localStorage.setItem(key, JSON.stringify(list.filter((t) => t.id !== tree.id)));
      } catch {
        // ignore invalid local entry
      }
      setConfirmDeleteTreeId(null);
      setOverview(buildLocalOverview());
      return;
    }

    await apiRequest(`/api/admin/trees/${encodeURIComponent(tree.id)}`, { method: 'DELETE' });
    setConfirmDeleteTreeId(null);
    await loadOverview();
  };

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-[var(--bg-canvas)]">
      {/* Header */}
      <header className="no-print z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] backdrop-blur-xl px-4 sm:px-6 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Logo size="sm" />
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 border border-amber-400/35 px-3 py-1 text-xs font-extrabold text-amber-400">
              <ShieldCheck className="h-3.5 w-3.5" />
              Admin Panel
            </span>

            <div className="hidden lg:flex items-center gap-2 ml-2">
              {[
                { label: 'Userlar', value: overview?.stats.totalUsers ?? 0, icon: Users, cls: 'text-emerald-400' },
                { label: 'Shajaralar', value: overview?.stats.totalTrees ?? 0, icon: GitFork, cls: 'text-teal-400' },
                { label: 'A’zolar', value: overview?.stats.totalMembers ?? 0, icon: UserCog, cls: 'text-sky-400' },
                { label: 'Eksportlar', value: overview?.stats.totalExports ?? 0, icon: Download, cls: 'text-amber-400' },
              ].map((stat) => {
                const Icon = stat.icon;
                return (
                  <span
                    key={stat.label}
                    className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
                  >
                    <Icon className={`h-3.5 w-3.5 ${stat.cls}`} />
                    <span className="text-[var(--text-muted)]">{stat.label}:</span>
                    <span className="font-extrabold">{stat.value}</span>
                  </span>
                );
              })}
            </div>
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
              O‘z shajaram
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

      {error && (
        <div className="mx-4 mt-3 rounded-2xl border border-rose-500/35 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-400">
          {error}
        </div>
      )}

      {/* Mobile / Tablet Pane Switcher */}
      <div className="lg:hidden flex items-center gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2">
        <button
          type="button"
          onClick={() => setMobileTab('users')}
          className={`flex-1 rounded-xl py-1.5 text-xs font-extrabold transition cursor-pointer ${
            mobileTab === 'users' ? 'bg-emerald-500 text-slate-950' : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
          }`}
        >
          Foydalanuvchilar ({overview?.stats.totalUsers ?? 0})
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('tree')}
          className={`flex-1 rounded-xl py-1.5 text-xs font-extrabold transition cursor-pointer ${
            mobileTab === 'tree' ? 'bg-emerald-500 text-slate-950' : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
          }`}
        >
          Vizual daraxt
        </button>
      </div>

      {/* Main Split Workspace: Left Users + Exported/Saved Trees | Right Exact Visual Tree */}
      <div className="flex flex-1 min-h-0 flex-col lg:flex-row overflow-hidden">
        {/* Left Sidebar: Users and their Trees */}
        <aside
          className={`${
            mobileTab === 'users' ? 'flex' : 'hidden'
          } lg:flex flex-1 lg:flex-none w-full lg:w-[350px] xl:w-[390px] 2xl:w-[430px] shrink-0 lg:border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] backdrop-blur-xl flex-col min-h-0`}
        >
          <div className="p-4 border-b border-[var(--border-hairline)] space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold">Foydalanuvchilar va Shajaralar</h2>
              <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                {filteredUsers.length} ta hisob
              </span>
            </div>
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Ism, email yoki shajara nomi..."
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] pl-8 pr-3 py-2 text-xs outline-none focus:border-emerald-400"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {filteredUsers.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--text-muted)]">Foydalanuvchilar topilmadi.</div>
            ) : (
              filteredUsers.map((u) => {
                const userTrees = (overview?.trees || []).filter((t) => t.userId === u.id);
                return (
                  <div
                    key={u.id}
                    className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-extrabold text-[var(--text-primary)]">{u.name}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[9.5px] font-extrabold border ${
                              u.role === 'admin'
                                ? 'bg-amber-500/15 text-amber-400 border-amber-400/35'
                                : 'bg-emerald-500/10 text-emerald-400 border-emerald-400/25'
                            }`}
                          >
                            {u.role === 'admin' ? 'Admin' : 'User'}
                          </span>
                        </div>
                        <div className="truncate text-[11px] text-[var(--text-muted)]">{u.email}</div>
                      </div>

                      {u.id !== user?.id && (
                        <button
                          type="button"
                          onClick={() => handleToggleRole(u)}
                          className="glass-pill shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold hover:border-[var(--border-strong)] cursor-pointer"
                        >
                          {u.role === 'admin' ? 'User qilish' : 'Admin qilish'}
                        </button>
                      )}
                    </div>

                    {userTrees.length === 0 ? (
                      <div className="rounded-xl bg-[var(--bg-subtle)] px-3 py-2 text-[11px] text-[var(--text-muted)]">
                        Hali shajara tuzilmagan
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {userTrees.map((tr) => {
                          const isSelected = activeTree?.id === tr.id;
                          const isConfirming = confirmDeleteTreeId === tr.id;
                          return (
                            <div
                              key={tr.id}
                              className={`rounded-xl p-2.5 transition border ${
                                isSelected
                                  ? 'bg-emerald-500/15 border-emerald-400 shadow-sm'
                                  : 'bg-[var(--bg-subtle)] border-transparent hover:border-[var(--border-strong)]'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleSelectTree(tr)}
                                  className="flex-1 min-w-0 text-left cursor-pointer"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="truncate text-xs font-extrabold text-[var(--text-primary)]">
                                      {tr.title}
                                    </span>
                                    <span className="shrink-0 text-[10px] font-bold text-[var(--accent-emerald)]">
                                      {tr.memberCount} a’zo
                                    </span>
                                  </div>
                                  <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-[10px] text-[var(--text-muted)]">
                                    <span>Yangilandi: {formatTime(tr.updatedAt)}</span>
                                    {tr.exportCount > 0 ? (
                                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-400/30 px-2 py-0.5 font-extrabold text-amber-400">
                                        <Download className="h-2.5 w-2.5" />
                                        {tr.lastExportFormat || 'Eksport'} ({tr.exportCount})
                                      </span>
                                    ) : (
                                      <span>Bazadagi holat</span>
                                    )}
                                  </div>
                                </button>

                                {isConfirming ? (
                                  <div className="flex items-center gap-1 shrink-0 pt-0.5">
                                    <button
                                      type="button"
                                      onClick={() => void handleDeleteAdminTree(tr)}
                                      className="rounded-lg bg-rose-500 px-2 py-1 text-[10px] font-extrabold text-white cursor-pointer"
                                    >
                                      Ha
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteTreeId(null)}
                                      className="rounded-lg bg-[var(--bg-elevated)] px-2 py-1 text-[10px] font-bold cursor-pointer"
                                    >
                                      Yo‘q
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    title="Shajarani o‘chirish"
                                    onClick={() => setConfirmDeleteTreeId(tr.id)}
                                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-rose-500/15 hover:text-rose-400 transition cursor-pointer"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Canvas Area: Exact User-Matching Visual Tree View */}
        <section
          className={`${
            mobileTab === 'tree' ? 'flex' : 'hidden'
          } lg:flex flex-1 flex-col min-w-0 min-h-0`}
        >
          {activeTree && activeLayout ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="truncate text-sm font-extrabold">{activeTree.title}</h3>
                    {activeTree.exportCount > 0 && (
                      <span className="rounded-full bg-amber-500/15 border border-amber-400/35 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-400">
                        Eksport: {activeTree.lastExportFormat} • {formatTime(activeTree.lastExportedAt)}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Egasi: <span className="font-semibold">{activeTree.ownerName}</span> ({activeTree.ownerEmail}) •{' '}
                    {activeTree.memberCount} ta a’zo
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setOrientation((o) => (o === 'vertical' ? 'horizontal' : 'vertical'))}
                    className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold cursor-pointer"
                  >
                    {orientation === 'vertical' ? (
                      <ArrowDownUp className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <ArrowLeftRight className="h-3.5 w-3.5 text-emerald-400" />
                    )}
                    {orientation === 'vertical' ? 'Vertikal' : 'Gorizontal'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setFocusMode((f) => !f)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold border cursor-pointer ${
                      focusMode
                        ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                        : 'glass-pill text-[var(--text-secondary)]'
                    }`}
                  >
                    <Compass className="h-3.5 w-3.5" />
                    Fokus
                  </button>
                </div>
              </div>

              <div className="flex flex-1 min-h-0 overflow-hidden">
                <TreeCanvas
                  layout={activeLayout}
                  selectedId={selectedPersonId || activeTree.data.rootFocusId}
                  focusRootId={activeTree.data.rootFocusId}
                  focusMode={focusMode}
                  lineagePersonIds={lineagePersonIds}
                  lineageUnionIds={lineageUnionIds}
                  yettiPushtSteps={yettiPushtSteps}
                  onSelectPerson={(id) => setSelectedPersonId(id)}
                  onAddRelative={() => undefined}
                  centerTrigger={centerTrigger}
                />

                <MemberDrawer
                  person={selectedPerson}
                  canDelete={false}
                  readOnly
                  isFocusRoot={selectedPerson?.id === activeTree.data.rootFocusId}
                  partnerUnions={selectedPartnerUnions}
                  onClose={() => setSelectedPersonId(undefined)}
                  onUpdate={() => undefined}
                  onAddRelative={() => undefined}
                  onSetFocusRoot={() => undefined}
                  onDelete={() => undefined}
                />
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 text-sm text-[var(--text-muted)]">
              Ko‘rish uchun chap ro‘yxatdan foydalanuvchi shajarasini tanlang.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
