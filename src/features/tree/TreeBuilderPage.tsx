import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Download,
  Compass,
  ArrowDownUp,
  ArrowLeftRight,
  Plus,
  Check,
  LogOut,
  FileImage,
  FileCode2,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '@/shared/lib/AppContext';
import { useAuth } from '@/features/auth/AuthContext';
import { SAMPLE_SHARAJA_TREE } from '@/shared/lib/sampleTree';
import { apiRequest } from '@/shared/lib/api';
import { logClientActivity } from '@/shared/lib/activityClient';
import type { LayoutOrientation, Person, RelativeRole, ShajaraTreeData, ShajaraTreeRecord } from '@/shared/types/shajara';
import { computeTreeLayout } from '@/features/tree/lib/layoutEngine';
import { computeYettiPusht } from '@/features/tree/lib/yettiPusht';
import {
  addRelative,
  deletePerson,
  findPartnerUnions,
  updatePerson,
  updateUnionMarriageYear,
} from '@/features/tree/lib/treeMutations';
import { downloadPng, downloadSvg, printTreeAsPdf } from '@/features/tree/lib/exportTree';
import { Logo } from '@/shared/ui/Logo';
import { ThemeToggle } from '@/shared/ui/Controls';
import { TreeCanvas } from '@/features/tree/components/TreeCanvas';
import { MemberDrawer } from '@/features/tree/components/MemberDrawer';

export function TreeBuilderPage() {
  const { theme } = useApp();
  const { user, backendMode, logout } = useAuth();

  const [trees, setTrees] = useState<ShajaraTreeRecord[]>([]);
  const [activeTreeId, setActiveTreeId] = useState<string>('');
  const [title, setTitle] = useState<string>('Shajaram');
  const [treeData, setTreeData] = useState<ShajaraTreeData>(SAMPLE_SHARAJA_TREE);

  const [selectedId, setSelectedId] = useState<string | undefined>(treeData.rootFocusId || 'p-self');
  const [orientation, setOrientation] = useState<LayoutOrientation>('vertical');
  const [focusMode, setFocusMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [centerTrigger, setCenterTrigger] = useState(0);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const saveTimerRef = useRef<number | null>(null);

  const localUserTreesKey = user ? `shajara_local_trees_${user.id}` : '';

  useEffect(() => {
    if (!user) return;

    if (backendMode === 'local') {
      try {
        const stored = JSON.parse(localStorage.getItem(localUserTreesKey) || '[]') as ShajaraTreeRecord[];
        if (stored.length > 0) {
          setTrees(stored);
          const first = stored[0];
          setActiveTreeId(first.id);
          setTitle(first.title);
          setTreeData(first.data);
          setSelectedId(first.data.rootFocusId || Object.keys(first.data.people)[0]);
          setCenterTrigger((c) => c + 1);
          return;
        }
      } catch {
        // ignore invalid local storage
      }
      const now = new Date().toISOString();
      const firstRecord: ShajaraTreeRecord = {
        id: `local-tree-${Date.now().toString(36)}`,
        title: `${user.name.split(/\s+/)[0]} oilasi shajarasi`,
        data: SAMPLE_SHARAJA_TREE,
        createdAt: now,
        updatedAt: now,
      };
      localStorage.setItem(localUserTreesKey, JSON.stringify([firstRecord]));
      setTrees([firstRecord]);
      setActiveTreeId(firstRecord.id);
      setTitle(firstRecord.title);
      setTreeData(firstRecord.data);
      setSelectedId(firstRecord.data.rootFocusId || 'p-self');
      setCenterTrigger((c) => c + 1);
      return;
    }

    let mounted = true;
    apiRequest<{ trees: ShajaraTreeRecord[] }>('/api/trees')
      .then((res) => {
        if (!mounted || res.trees.length === 0) return;
        setTrees(res.trees);
        const first = res.trees[0];
        setActiveTreeId(first.id);
        setTitle(first.title);
        setTreeData(first.data);
        setSelectedId(first.data.rootFocusId || Object.keys(first.data.people)[0]);
        setCenterTrigger((c) => c + 1);
      })
      .catch(() => undefined);

    return () => {
      mounted = false;
    };
  }, [user, backendMode, localUserTreesKey]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
        setTimeout(() => searchInputRef.current?.focus(), 40);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const persistTree = (nextTitle: string, nextData: ShajaraTreeData) => {
    if (!user || !activeTreeId) return;
    setSaveState('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);

    if (backendMode === 'local') {
      const now = new Date().toISOString();
      setTrees((prev) => {
        const updated = prev.map((item) =>
          item.id === activeTreeId ? { ...item, title: nextTitle, data: nextData, updatedAt: now } : item,
        );
        localStorage.setItem(localUserTreesKey, JSON.stringify(updated));
        return updated;
      });
      saveTimerRef.current = window.setTimeout(() => setSaveState('saved'), 180);
      return;
    }

    saveTimerRef.current = window.setTimeout(async () => {
      try {
        await apiRequest(`/api/trees/${encodeURIComponent(activeTreeId)}`, {
          method: 'PUT',
          body: JSON.stringify({ title: nextTitle, data: nextData }),
        });
        setTrees((prev) =>
          prev.map((item) => (item.id === activeTreeId ? { ...item, title: nextTitle, data: nextData } : item)),
        );
      } finally {
        setSaveState('saved');
      }
    }, 350);
  };

  const applyTreeChange = (nextData: ShajaraTreeData, nextTitle = title) => {
    setTreeData(nextData);
    persistTree(nextTitle, nextData);
  };

  const layout = useMemo(() => computeTreeLayout(treeData, orientation), [treeData, orientation]);

  const focusAnchorId = selectedId || treeData.rootFocusId || Object.keys(treeData.people)[0];
  const { steps: yettiPushtSteps, lineagePersonIds, lineageUnionIds } = useMemo(
    () => computeYettiPusht(treeData, focusAnchorId),
    [treeData, focusAnchorId],
  );

  const selectedPerson = selectedId ? treeData.people[selectedId] || null : null;

  const selectedPartnerUnions = useMemo(() => {
    if (!selectedPerson) return [];
    return findPartnerUnions(treeData, selectedPerson.id)
      .filter((u) => Boolean(u.partner2Id))
      .map((u) => {
        const partnerId = u.partner1Id === selectedPerson.id ? u.partner2Id : u.partner1Id;
        return {
          union: u,
          partner: partnerId ? treeData.people[partnerId] : undefined,
        };
      });
  }, [treeData, selectedPerson]);

  const filteredPeople = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = Object.values(treeData.people);
    if (!q) return list.slice(0, 8);
    return list.filter((p) => `${p.firstName} ${p.lastName} ${p.birthPlace || ''}`.toLowerCase().includes(q));
  }, [treeData.people, searchQuery]);

  const handleAddRelative = (personId: string, role: RelativeRole) => {
    const anchor = treeData.people[personId];
    const { nextTree, newPersonId } = addRelative(treeData, personId, role);
    applyTreeChange(nextTree);
    setSelectedId(newPersonId);
    logClientActivity(
      backendMode,
      user,
      'ADD_MEMBER',
      title,
      `${anchor?.firstName || 'Shaxs'} ga qarindosh qo‘shdi (${role})`,
    );
  };

  const handleUpdatePerson = (personId: string, patch: Partial<Person>) => {
    applyTreeChange(updatePerson(treeData, personId, patch));
  };

  const handleUpdateMarriageYear = (unionId: string, marriageYear: string) => {
    applyTreeChange(updateUnionMarriageYear(treeData, unionId, marriageYear));
  };

  const handleDeletePerson = (personId: string) => {
    const removed = treeData.people[personId];
    const nextTree = deletePerson(treeData, personId);
    applyTreeChange(nextTree);
    setSelectedId(nextTree.rootFocusId || Object.keys(nextTree.people)[0]);
    if (removed) {
      logClientActivity(
        backendMode,
        user,
        'DELETE_MEMBER',
        title,
        `${removed.firstName} ${removed.lastName} daraxtdan o‘chirildi`,
      );
    }
  };

  const handleCreateNewTree = async () => {
    if (!user) return;
    const starter: ShajaraTreeData = {
      rootFocusId: 'p-root',
      people: {
        'p-root': {
          id: 'p-root',
          firstName: user.name.split(/\s+/)[0] || 'Men',
          lastName: 'Oilaviy',
          gender: 'M',
          isAlive: true,
        },
      },
      unions: {},
    };
    if (backendMode === 'local') {
      const now = new Date().toISOString();
      const created: ShajaraTreeRecord = {
        id: `local-tree-${Date.now().toString(36)}`,
        title: 'Yangi shajara',
        data: starter,
        createdAt: now,
        updatedAt: now,
      };
      setTrees((prev) => {
        const next = [created, ...prev];
        localStorage.setItem(localUserTreesKey, JSON.stringify(next));
        return next;
      });
      setActiveTreeId(created.id);
      setTitle(created.title);
      setTreeData(created.data);
      setSelectedId('p-root');
      setCenterTrigger((c) => c + 1);
      logClientActivity(backendMode, user, 'CREATE_TREE', created.title, 'Yangi shajara yaratildi');
      return;
    }
    const res = await apiRequest<{ tree: ShajaraTreeRecord }>('/api/trees', {
      method: 'POST',
      body: JSON.stringify({ title: 'Yangi shajara', data: starter }),
    });
    setTrees((prev) => [res.tree, ...prev]);
    setActiveTreeId(res.tree.id);
    setTitle(res.tree.title);
    setTreeData(res.tree.data);
    setSelectedId('p-root');
    setCenterTrigger((c) => c + 1);
  };

  const handleExport = (format: 'PNG' | 'SVG' | 'PDF') => {
    if (format === 'PNG') downloadPng(layout, title, theme);
    if (format === 'SVG') downloadSvg(layout, title, theme);
    if (format === 'PDF') printTreeAsPdf(layout, title, theme);
    setExportOpen(false);
    logClientActivity(backendMode, user, 'EXPORT_TREE', title, `Shajara ${format} formatda eksport qilindi`);
  };

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-[var(--bg-canvas)]">
      {/* Top Toolbar */}
      <header className="no-print z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] backdrop-blur-xl px-4 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Logo size="sm" />
            <div className="hidden sm:block h-6 w-px bg-[var(--border-hairline)]" />

            {trees.length > 1 && (
              <select
                value={activeTreeId}
                onChange={(e) => {
                  const chosen = trees.find((tr) => tr.id === e.target.value);
                  if (!chosen) return;
                  setActiveTreeId(chosen.id);
                  setTitle(chosen.title);
                  setTreeData(chosen.data);
                  setSelectedId(chosen.data.rootFocusId || Object.keys(chosen.data.people)[0]);
                  setCenterTrigger((c) => c + 1);
                }}
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-bold outline-none"
              >
                {trees.map((tr) => (
                  <option key={tr.id} value={tr.id} className="bg-slate-900 text-white">
                    {tr.title}
                  </option>
                ))}
              </select>
            )}

            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                persistTree(e.target.value, treeData);
              }}
              aria-label="Shajara nomi"
              className="w-40 sm:w-52 rounded-xl border border-transparent hover:border-[var(--border-hairline)] focus:border-emerald-400 bg-transparent px-2.5 py-1.5 text-sm font-extrabold outline-none transition"
            />

            <span className="hidden md:inline-flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-muted)]">
              <Check className="h-3 w-3 text-emerald-400" />
              {saveState === 'saving'
                ? 'Saqlanmoqda...'
                : backendMode === 'server'
                  ? 'SQLite saqlandi'
                  : 'Brauzerda saqlandi'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Search trigger */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setSearchOpen((v) => !v);
                  setTimeout(() => searchInputRef.current?.focus(), 30);
                }}
                className="glass-pill inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <Search className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Qidiruv</span>
                <kbd className="hidden lg:inline rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px]">Ctrl+K</kbd>
              </button>

              {searchOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-2xl glass-panel p-3 z-50">
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Ism yoki shahar bo‘yicha qidiring..."
                    className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs outline-none focus:border-emerald-400"
                  />
                  <div className="mt-2 max-h-52 overflow-y-auto space-y-1">
                    {filteredPeople.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(p.id);
                          setSearchOpen(false);
                          setSearchQuery('');
                        }}
                        className="w-full flex items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs hover:bg-[var(--bg-subtle)] cursor-pointer"
                      >
                        <span className="font-bold">
                          {p.firstName} {p.lastName}
                        </span>
                        <span className="text-[10px] text-[var(--text-muted)]">{p.birthYear || ''}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Layout orientation */}
            <button
              type="button"
              onClick={() => setOrientation((o) => (o === 'vertical' ? 'horizontal' : 'vertical'))}
              className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold hover:border-[var(--border-strong)] cursor-pointer"
              title="Yo‘nalishni almashtirish"
            >
              {orientation === 'vertical' ? (
                <ArrowDownUp className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <ArrowLeftRight className="h-3.5 w-3.5 text-emerald-400" />
              )}
              <span className="hidden md:inline">{orientation === 'vertical' ? 'Vertikal' : 'Gorizontal'}</span>
            </button>

            {/* Focus Mode */}
            <button
              type="button"
              onClick={() => setFocusMode((f) => !f)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition cursor-pointer border ${
                focusMode
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                  : 'glass-pill text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
              title="Faqat 7-pusht zanjirini yoritish"
            >
              <Compass className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Fokus</span>
            </button>

            {/* Export Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setExportOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-400 to-emerald-600 px-3.5 py-1.5 text-xs font-extrabold text-slate-950 shadow-md shadow-emerald-500/20 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Eksport
              </button>
              {exportOpen && (
                <div className="absolute right-0 mt-2 w-48 rounded-2xl glass-panel p-1.5 z-50 space-y-1">
                  <button
                    type="button"
                    onClick={() => handleExport('PNG')}
                    className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold hover:bg-[var(--bg-subtle)] cursor-pointer"
                  >
                    <FileImage className="h-3.5 w-3.5 text-emerald-400" />
                    PNG rasm (2x HD)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport('SVG')}
                    className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold hover:bg-[var(--bg-subtle)] cursor-pointer"
                  >
                    <FileCode2 className="h-3.5 w-3.5 text-teal-400" />
                    Vektorli SVG
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport('PDF')}
                    className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold hover:bg-[var(--bg-subtle)] cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5 text-amber-400" />
                    PDF chop etish
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleCreateNewTree}
              className="glass-pill inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold hover:border-[var(--border-strong)] cursor-pointer"
              title="Yangi shajara yaratish"
            >
              <Plus className="h-3.5 w-3.5 text-emerald-400" />
              <span className="hidden lg:inline">Yangi</span>
            </button>

            {user?.role === 'admin' && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/15 px-3 py-1.5 text-xs font-extrabold text-amber-400 hover:brightness-110 transition"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Admin</span>
              </Link>
            )}

            <ThemeToggle />

            <button
              type="button"
              onClick={logout}
              className="glass-pill inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-muted)] hover:text-rose-400 cursor-pointer"
              title="Chiqish"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Workspace */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <TreeCanvas
          layout={layout}
          selectedId={selectedId}
          focusRootId={treeData.rootFocusId}
          focusMode={focusMode}
          lineagePersonIds={lineagePersonIds}
          lineageUnionIds={lineageUnionIds}
          yettiPushtSteps={yettiPushtSteps}
          onSelectPerson={(id) => setSelectedId(id)}
          onAddRelative={handleAddRelative}
          onUpdateMarriageYear={handleUpdateMarriageYear}
          centerTrigger={centerTrigger}
        />

        <MemberDrawer
          person={selectedPerson}
          canDelete={Object.keys(treeData.people).length > 1}
          isFocusRoot={selectedPerson?.id === treeData.rootFocusId}
          partnerUnions={selectedPartnerUnions}
          onClose={() => setSelectedId(undefined)}
          onUpdate={handleUpdatePerson}
          onAddRelative={handleAddRelative}
          onUpdateMarriageYear={handleUpdateMarriageYear}
          onSetFocusRoot={(id) => applyTreeChange({ ...treeData, rootFocusId: id })}
          onDelete={handleDeletePerson}
        />
      </div>
    </div>
  );
}
