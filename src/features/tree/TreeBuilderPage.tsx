import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Download,
  Upload,
  Compass,
  ArrowDownUp,
  ArrowLeftRight,
  Plus,
  Check,
  LogOut,
  FileImage,
  FileCode2,
  FileJson,
  Printer,
  ShieldCheck,
  Trash2,
  ChevronDown,
  Undo2,
  Redo2,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '@/shared/lib/AppContext';
import { useAuth } from '@/features/auth/AuthContext';
import { SAMPLE_SHARAJA_TREE } from '@/shared/lib/sampleTree';
import { apiRequest } from '@/shared/lib/api';
import type {
  ExportFormat,
  LayoutOrientation,
  Person,
  RelativeRole,
  ShajaraTreeData,
  ShajaraTreeRecord,
} from '@/shared/types/shajara';
import { computeTreeLayout } from '@/features/tree/lib/layoutEngine';
import { computeYettiPusht } from '@/features/tree/lib/yettiPusht';
import {
  addChildToUnion,
  addRelative,
  deletePerson,
  findPartnerUnions,
  getPersonDeletionImpact,
  updatePerson,
  updateUnionMarriageYear,
  type PersonDeletionImpact,
} from '@/features/tree/lib/treeMutations';
import {
  downloadPng,
  downloadShajaraJson,
  downloadSvg,
  parseImportedShajaraJson,
  printTreeAsPdf,
} from '@/features/tree/lib/exportTree';
import { Logo } from '@/shared/ui/Logo';
import { ThemeToggle } from '@/shared/ui/Controls';
import { TreeCanvas } from '@/features/tree/components/TreeCanvas';
import { MemberDrawer } from '@/features/tree/components/MemberDrawer';

interface HistorySnapshot {
  title: string;
  data: ShajaraTreeData;
  selectedId?: string;
}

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
  const [treeMenuOpen, setTreeMenuOpen] = useState(false);
  const [confirmDeleteTreeId, setConfirmDeleteTreeId] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string; canUndo?: boolean } | null>(null);
  const [deleteModal, setDeleteModal] = useState<{
    person: Person;
    impact: PersonDeletionImpact;
  } | null>(null);
  const [undoStack, setUndoStack] = useState<HistorySnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<HistorySnapshot[]>([]);
  const [centerTrigger, setCenterTrigger] = useState(0);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const saveTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const lastCoalesceRef = useRef<{ key: string; at: number } | null>(null);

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
        exportCount: 0,
        lastExportFormat: null,
        lastExportedAt: null,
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

  const showNotice = (type: 'ok' | 'err', text: string, canUndo = false) => {
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    setNotice({ type, text, canUndo });
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), canUndo ? 5500 : 3500);
  };

  const persistTree = (nextTitle: string, nextData: ShajaraTreeData, immediate = false) => {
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
      saveTimerRef.current = window.setTimeout(() => setSaveState('saved'), 120);
      return;
    }

    const doSave = async () => {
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
    };

    if (immediate) {
      void doSave();
    } else {
      saveTimerRef.current = window.setTimeout(() => void doSave(), 300);
    }
  };

  const applyTreeChange = (
    nextData: ShajaraTreeData,
    nextTitle = title,
    options: { immediate?: boolean; coalesceKey?: string; nextSelectedId?: string } = {},
  ) => {
    const now = Date.now();
    const shouldCoalesce =
      Boolean(options.coalesceKey) &&
      lastCoalesceRef.current?.key === options.coalesceKey &&
      now - lastCoalesceRef.current!.at < 900;

    if (!shouldCoalesce) {
      setUndoStack((prev) => [...prev.slice(-29), { title, data: treeData, selectedId }]);
      setRedoStack([]);
    }

    lastCoalesceRef.current = options.coalesceKey ? { key: options.coalesceKey, at: now } : null;
    setTreeData(nextData);
    if (options.nextSelectedId !== undefined) {
      setSelectedId(options.nextSelectedId);
    }
    persistTree(nextTitle, nextData, Boolean(options.immediate));
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    lastCoalesceRef.current = null;
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s.slice(-29), { title, data: treeData, selectedId }]);
    setTitle(prev.title);
    setTreeData(prev.data);
    setSelectedId(
      prev.selectedId && prev.data.people[prev.selectedId]
        ? prev.selectedId
        : prev.data.rootFocusId || Object.keys(prev.data.people)[0],
    );
    persistTree(prev.title, prev.data, true);
    showNotice('ok', 'Oxirgi amal orqaga qaytarildi');
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    lastCoalesceRef.current = null;
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s.slice(-29), { title, data: treeData, selectedId }]);
    setTitle(next.title);
    setTreeData(next.data);
    setSelectedId(
      next.selectedId && next.data.people[next.selectedId]
        ? next.selectedId
        : next.data.rootFocusId || Object.keys(next.data.people)[0],
    );
    persistTree(next.title, next.data, true);
    showNotice('ok', 'Amal qayta tiklandi');
  };

  useEffect(() => {
    const onUndoRedoKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if ((key === 'z' && e.shiftKey) || key === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onUndoRedoKey);
    return () => window.removeEventListener('keydown', onUndoRedoKey);
  });

  const layout = useMemo(() => computeTreeLayout(treeData, orientation), [treeData, orientation]);

  const focusAnchorId = treeData.rootFocusId || selectedId || Object.keys(treeData.people)[0];
  const { steps: yettiPushtSteps, lineagePersonIds, lineageUnionIds } = useMemo(
    () => computeYettiPusht(treeData, focusAnchorId),
    [treeData, focusAnchorId],
  );

  const selectedPerson = selectedId ? treeData.people[selectedId] || null : null;

  const selectedPartnerUnions = useMemo(() => {
    if (!selectedPerson) return [];
    return findPartnerUnions(treeData, selectedPerson.id)
      .filter((u) => Boolean(u.partner1Id && u.partner2Id))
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
    const { nextTree, newPersonId } = addRelative(treeData, personId, role);
    applyTreeChange(nextTree, title, { nextSelectedId: newPersonId });
  };

  const handleAddChildToUnion = (unionId: string) => {
    const { nextTree, newPersonId } = addChildToUnion(treeData, unionId);
    applyTreeChange(nextTree, title, { nextSelectedId: newPersonId });
  };

  const handleUpdatePerson = (personId: string, patch: Partial<Person>) => {
    const fieldKey = Object.keys(patch).sort().join(',');
    applyTreeChange(updatePerson(treeData, personId, patch), title, {
      coalesceKey: `person:${personId}:${fieldKey}`,
    });
  };

  const handleUpdateMarriageYear = (unionId: string, marriageYear: string) => {
    applyTreeChange(updateUnionMarriageYear(treeData, unionId, marriageYear), title, {
      coalesceKey: `union:${unionId}:marriageYear`,
    });
  };

  const executeDeletePerson = (personId: string, deleteDescendants: boolean) => {
    const person = treeData.people[personId];
    const nextTree = deletePerson(treeData, personId, { deleteDescendants });
    const nextSel = nextTree.rootFocusId || Object.keys(nextTree.people)[0];
    applyTreeChange(nextTree, title, { immediate: true, nextSelectedId: nextSel });
    setDeleteModal(null);
    const label = person ? `${person.firstName} ${person.lastName}`.trim() || 'Shaxs' : 'Shaxs';
    showNotice(
      'ok',
      deleteDescendants ? `${label} va avlodlari o‘chirildi` : `${label} o‘chirildi`,
      true,
    );
  };

  const handleRequestDeletePerson = (personId: string) => {
    const person = treeData.people[personId];
    if (!person) return;
    const impact = getPersonDeletionImpact(treeData, personId);
    if (impact.directChildrenIds.length > 0) {
      setDeleteModal({ person, impact });
      return;
    }
    executeDeletePerson(personId, false);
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
        exportCount: 0,
        lastExportFormat: null,
        lastExportedAt: null,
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
      setUndoStack([]);
      setRedoStack([]);
      setCenterTrigger((c) => c + 1);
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
    setUndoStack([]);
    setRedoStack([]);
    setCenterTrigger((c) => c + 1);
  };

  const handleDeleteTree = async (targetTreeId: string) => {
    if (!user || trees.length <= 1) return;
    const remaining = trees.filter((tr) => tr.id !== targetTreeId);
    if (remaining.length === 0) return;

    if (backendMode === 'local') {
      localStorage.setItem(localUserTreesKey, JSON.stringify(remaining));
    } else {
      await apiRequest(`/api/trees/${encodeURIComponent(targetTreeId)}`, { method: 'DELETE' });
    }

    setTrees(remaining);
    if (activeTreeId === targetTreeId) {
      const next = remaining[0];
      setActiveTreeId(next.id);
      setTitle(next.title);
      setTreeData(next.data);
      setSelectedId(next.data.rootFocusId || Object.keys(next.data.people)[0]);
      setUndoStack([]);
      setRedoStack([]);
      setCenterTrigger((c) => c + 1);
    }
    setConfirmDeleteTreeId(null);
    showNotice('ok', 'Shajara o‘chirildi');
  };

  const handleExport = (format: ExportFormat) => {
    if (format === 'PNG') downloadPng(layout, title, theme);
    if (format === 'SVG') downloadSvg(layout, title, theme);
    if (format === 'PDF') printTreeAsPdf(layout, title, theme);
    if (format === 'JSON') downloadShajaraJson(treeData, title);
    setExportOpen(false);

    if (!activeTreeId) return;
    if (backendMode === 'local') {
      const now = new Date().toISOString();
      setTrees((prev) => {
        const next = prev.map((tr) =>
          tr.id === activeTreeId
            ? {
                ...tr,
                exportCount: (tr.exportCount || 0) + 1,
                lastExportFormat: format,
                lastExportedAt: now,
              }
            : tr,
        );
        localStorage.setItem(localUserTreesKey, JSON.stringify(next));
        return next;
      });
      return;
    }

    apiRequest<{ tree: ShajaraTreeRecord }>(`/api/trees/${encodeURIComponent(activeTreeId)}/export`, {
      method: 'POST',
      body: JSON.stringify({ format }),
    }).catch(() => undefined);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const imported = parseImportedShajaraJson(text);
      const nextTitle = imported.title || title;
      setTitle(nextTitle);
      applyTreeChange(imported.data, nextTitle, {
        immediate: true,
        nextSelectedId: imported.data.rootFocusId || Object.keys(imported.data.people)[0],
      });
      setCenterTrigger((c) => c + 1);
      showNotice('ok', `Import qilindi: ${Object.keys(imported.data.people).length} ta a’zo`, true);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Faylni import qilishda xatolik');
    }
  };

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-[var(--bg-canvas)]">
      {/* Top Toolbar */}
      <header className="no-print z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] backdrop-blur-xl px-3 sm:px-4 2xl:px-6 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Logo size="sm" />
            <div className="hidden sm:block h-6 w-px bg-[var(--border-hairline)]" />

            {trees.length > 0 && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setTreeMenuOpen((v) => !v);
                    setConfirmDeleteTreeId(null);
                  }}
                  className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold hover:border-[var(--border-strong)] cursor-pointer"
                >
                  <span>Shajaralar ({trees.length})</span>
                  <ChevronDown className="h-3.5 w-3.5 opacity-70" />
                </button>

                {treeMenuOpen && (
                  <div className="absolute left-0 mt-2 w-72 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] shadow-2xl p-2 z-50 space-y-1.5">
                    <div className="max-h-64 overflow-y-auto space-y-1">
                      {trees.map((tr) => {
                        const isActive = tr.id === activeTreeId;
                        const isConfirming = confirmDeleteTreeId === tr.id;
                        const count = Object.keys(tr.data?.people || {}).length;
                        return (
                          <div
                            key={tr.id}
                            className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 transition border ${
                              isActive
                                ? 'bg-emerald-500/15 border-emerald-400/50'
                                : 'border-transparent hover:bg-[var(--bg-subtle)]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setActiveTreeId(tr.id);
                                setTitle(tr.title);
                                setTreeData(tr.data);
                                setSelectedId(tr.data.rootFocusId || Object.keys(tr.data.people)[0]);
                                setUndoStack([]);
                                setRedoStack([]);
                                setCenterTrigger((c) => c + 1);
                                setTreeMenuOpen(false);
                                setConfirmDeleteTreeId(null);
                              }}
                              className="flex-1 min-w-0 text-left cursor-pointer"
                            >
                              <div className="truncate text-xs font-extrabold text-[var(--text-primary)]">{tr.title}</div>
                              <div className="text-[10px] text-[var(--text-muted)]">{count} ta a’zo</div>
                            </button>

                            {trees.length > 1 &&
                              (isConfirming ? (
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteTree(tr.id)}
                                    className="rounded-lg bg-rose-500 px-2 py-1 text-[10px] font-extrabold text-white hover:bg-rose-600 cursor-pointer"
                                  >
                                    Ha
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteTreeId(null)}
                                    className="rounded-lg bg-[var(--bg-subtle)] px-2 py-1 text-[10px] font-bold cursor-pointer"
                                  >
                                    Yo‘q
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  title="Shajarani o‘chirish"
                                  onClick={() => setConfirmDeleteTreeId(tr.id)}
                                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-rose-500/15 hover:text-rose-400 transition cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              ))}
                          </div>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setTreeMenuOpen(false);
                        void handleCreateNewTree();
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--border-strong)] py-2 text-xs font-extrabold text-[var(--accent-emerald)] hover:bg-[var(--accent-soft)] transition cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Yangi shajara qo‘shish
                    </button>
                  </div>
                )}
              </div>
            )}

            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                persistTree(e.target.value, treeData);
              }}
              aria-label="Shajara nomi"
              className="w-28 sm:w-44 lg:w-52 rounded-xl border border-transparent hover:border-[var(--border-hairline)] focus:border-emerald-400 bg-transparent px-2 py-1 text-xs sm:text-sm font-extrabold outline-none transition"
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
            {/* Undo / Redo */}
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                disabled={undoStack.length === 0}
                onClick={handleUndo}
                title="Oxirgi amalni orqaga qaytarish (Ctrl+Z)"
                className="glass-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-bold transition disabled:opacity-35 disabled:cursor-not-allowed hover:border-[var(--border-strong)] cursor-pointer"
              >
                <Undo2 className="h-3.5 w-3.5 text-amber-400" />
                <span className="hidden xl:inline">Orqaga</span>
                {undoStack.length > 0 && (
                  <span className="rounded-full bg-amber-500/20 px-1.5 text-[10px] font-extrabold text-amber-400">
                    {undoStack.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                disabled={redoStack.length === 0}
                onClick={handleRedo}
                title="Oldinga qaytarish (Ctrl+Y)"
                className="glass-pill hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-full transition disabled:opacity-35 disabled:cursor-not-allowed hover:border-[var(--border-strong)] cursor-pointer"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>
            </div>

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
                <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] shadow-2xl p-3 z-50">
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

            {/* Import JSON button */}
            <input
              ref={importInputRef}
              type="file"
              accept=".json,.shajara.json,application/json"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold hover:border-[var(--border-strong)] cursor-pointer"
              title="Eksport qilingan .shajara.json faylini qayta import qilish"
            >
              <Upload className="h-3.5 w-3.5 text-sky-400" />
              <span className="hidden sm:inline">Import</span>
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
                <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] shadow-2xl p-1.5 z-50 space-y-1">
                  <button
                    type="button"
                    onClick={() => handleExport('JSON')}
                    className="w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-bold hover:bg-[var(--bg-subtle)] cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <FileJson className="h-3.5 w-3.5 text-sky-400" />
                      Shajara fayli (.json)
                    </span>
                    <span className="text-[10px] text-[var(--accent-emerald)]">Import uchun</span>
                  </button>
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

      {notice && (
        <div
          className={`fixed top-16 left-1/2 -translate-x-1/2 z-50 inline-flex items-center gap-2.5 rounded-full px-4 py-2 text-xs font-extrabold shadow-xl border ${
            notice.type === 'ok'
              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 backdrop-blur-md'
              : 'bg-rose-500/20 border-rose-400 text-rose-300 backdrop-blur-md'
          }`}
        >
          <span>{notice.text}</span>
          {notice.canUndo && undoStack.length > 0 && (
            <button
              type="button"
              onClick={handleUndo}
              className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-extrabold text-slate-950 hover:brightness-110 cursor-pointer"
            >
              Orqaga qaytarish
            </button>
          )}
        </div>
      )}

      {/* Parent Deletion Alert Modal */}
      {deleteModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-parent-title"
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 border border-amber-400/35 text-amber-400">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 id="delete-parent-title" className="text-base font-extrabold text-[var(--text-primary)]">
                  Nikohdagi bolalar ham o‘chirilsinmi?
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  <span className="font-bold text-[var(--text-primary)]">
                    {`${deleteModal.person.firstName} ${deleteModal.person.lastName}`.trim() || 'Tanlangan shaxs'}
                  </span>{' '}
                  ning <span className="font-bold text-amber-400">{deleteModal.impact.directChildrenIds.length} ta farzandi</span>{' '}
                  (jami {deleteModal.impact.descendantIds.length} ta avlod) mavjud.
                </p>
                {deleteModal.impact.remainingIfDeleteAll === 0 && (
                  <p className="mt-2 rounded-xl bg-amber-500/10 border border-amber-400/25 px-3 py-2 text-[11px] font-semibold text-amber-300">
                    Butun shajarani bo‘shatib bo‘lmaydi — hozir faqat shu shaxsning o‘zini o‘chirishingiz mumkin.
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              {deleteModal.impact.remainingIfDeleteAll > 0 && (
                <button
                  type="button"
                  onClick={() => executeDeletePerson(deleteModal.person.id, true)}
                  className="w-full rounded-xl bg-rose-500 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-rose-600 transition cursor-pointer"
                >
                  Ha, bolalar ({deleteModal.impact.descendantIds.length}) ham o‘chirilsin
                </button>
              )}
              <button
                type="button"
                onClick={() => executeDeletePerson(deleteModal.person.id, false)}
                className="w-full rounded-xl border border-amber-400/35 bg-amber-500/15 px-4 py-2.5 text-xs font-extrabold text-amber-400 hover:brightness-110 transition cursor-pointer"
              >
                Yo‘q, faqat shu ota/ona o‘chirilsin
              </button>
              <button
                type="button"
                onClick={() => setDeleteModal(null)}
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2 text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition cursor-pointer"
              >
                Bekor qilish
              </button>
            </div>
          </div>
        </div>
      )}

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
          onAddChildToUnion={handleAddChildToUnion}
          onUpdateMarriageYear={handleUpdateMarriageYear}
          onSetFocusRoot={(id) => applyTreeChange({ ...treeData, rootFocusId: id })}
          onDelete={handleRequestDeletePerson}
        />
      </div>
    </div>
  );
}
