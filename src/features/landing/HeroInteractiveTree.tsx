import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles } from 'lucide-react';
import { useApp } from '@/shared/lib/AppContext';
import { useAuth } from '@/features/auth/AuthContext';

interface DemoNode {
  id: string;
  name: string;
  years: string;
  role: string;
  gen: number;
  x: number;
  y: number;
  parentId?: string;
  spouseOf?: string;
}

const DEMO_NODES: DemoNode[] = [
  { id: 'bobo', name: 'Karim Otaboyev', years: '1941–2016', role: 'Bobo (3-pusht)', gen: 0, x: 35, y: 16 },
  { id: 'buvi', name: 'Malika Otaboyeva', years: '1945–2021', role: 'Buvi', gen: 0, x: 70, y: 16, spouseOf: 'bobo' },
  { id: 'ota', name: 'Rustam Otaboyev', years: '1970', role: 'Ota (2-pusht)', gen: 1, x: 32, y: 49, parentId: 'bobo' },
  { id: 'ona', name: 'Dilnoza Otaboyeva', years: '1973', role: 'Ona', gen: 1, x: 68, y: 49, spouseOf: 'ota' },
  { id: 'self', name: 'Sardor Otaboyev', years: '1997', role: 'O‘zi (1-pusht)', gen: 2, x: 18, y: 82, parentId: 'ota' },
  { id: 'singil', name: 'Nilufar Karimova', years: '2001', role: 'Singil', gen: 2, x: 50, y: 82, parentId: 'ota' },
  { id: 'farzand', name: 'Amirbek', years: '2024', role: 'Farzand', gen: 2, x: 82, y: 82, parentId: 'self' },
];

export function HeroInteractiveTree() {
  const { t } = useApp();
  const { user } = useAuth();
  const [selectedId, setSelectedId] = useState<string>('self');

  const activeNode = DEMO_NODES.find((n) => n.id === selectedId) || DEMO_NODES[4];

  const lineageIds = new Set<string>();
  let cursor: DemoNode | undefined = activeNode;
  while (cursor) {
    lineageIds.add(cursor.id);
    if (cursor.spouseOf) lineageIds.add(cursor.spouseOf);
    const nextId: string | undefined = cursor.parentId;
    cursor = nextId ? DEMO_NODES.find((n) => n.id === nextId) : undefined;
  }

  return (
    <div className="glass-panel relative overflow-hidden rounded-[28px] p-5 sm:p-6">
      <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-emerald-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-16 -left-12 h-48 w-48 rounded-full bg-teal-500/15 blur-3xl" />

      <div className="relative z-10 flex items-center justify-between gap-3 mb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--accent-emerald)]">
            <Sparkles className="h-3.5 w-3.5" />
            {t.hero.previewLabel}
          </span>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{t.hero.previewHint}</p>
        </div>
        <Link
          to={user ? '/builder' : '/login'}
          className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-bold text-[var(--accent-emerald)] border border-[var(--border-strong)] hover:brightness-110 transition"
        >
          Editor
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="relative h-[300px] sm:h-[330px] w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/75 canvas-dots overflow-hidden">
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
          {/* Couple bridges */}
          <line x1="35" y1="16" x2="70" y2="16" stroke="rgba(148,163,184,0.45)" strokeWidth="0.6" strokeDasharray="1.5 1.2" />
          <line x1="32" y1="49" x2="68" y2="49" stroke="rgba(148,163,184,0.45)" strokeWidth="0.6" strokeDasharray="1.5 1.2" />

          {/* Generation curves */}
          {[
            { fromX: 52.5, fromY: 16, toX: 32, toY: 49, active: lineageIds.has('ota') && lineageIds.has('bobo') },
            { fromX: 50, fromY: 49, toX: 18, toY: 82, active: lineageIds.has('self') && lineageIds.has('ota') },
            { fromX: 50, fromY: 49, toX: 50, toY: 82, active: lineageIds.has('singil') && lineageIds.has('ota') },
            { fromX: 18, fromY: 82, toX: 82, toY: 82, active: lineageIds.has('farzand') && lineageIds.has('self') },
          ].map((edge, idx) => {
            const midY = (edge.fromY + edge.toY) / 2;
            const d =
              edge.fromY === edge.toY
                ? `M ${edge.fromX} ${edge.fromY} Q ${(edge.fromX + edge.toX) / 2} ${edge.fromY - 12} ${edge.toX} ${edge.toY}`
                : `M ${edge.fromX} ${edge.fromY} C ${edge.fromX} ${midY}, ${edge.toX} ${midY}, ${edge.toX} ${edge.toY}`;
            return (
              <path
                key={idx}
                d={d}
                fill="none"
                stroke={edge.active ? '#10b981' : 'rgba(148,163,184,0.35)'}
                strokeWidth={edge.active ? '1.15' : '0.65'}
                className="transition-all duration-300"
              />
            );
          })}
        </svg>

        {DEMO_NODES.map((node) => {
          const isSelected = node.id === selectedId;
          const isInLineage = lineageIds.has(node.id);
          return (
            <button
              key={node.id}
              type="button"
              onClick={() => setSelectedId(node.id)}
              style={{ left: `${node.x}%`, top: `${node.y}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-xl px-2.5 py-1.5 text-left transition-all duration-200 cursor-pointer border ${
                isSelected
                  ? 'z-20 scale-105 bg-emerald-500/20 border-emerald-400 shadow-lg shadow-emerald-500/25'
                  : isInLineage
                    ? 'z-10 bg-[var(--bg-elevated)] border-emerald-500/50 shadow-md'
                    : 'bg-[var(--bg-elevated)]/90 border-[var(--border-hairline)] opacity-80 hover:opacity-100'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-[78px] sm:min-w-[88px]">
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold ${
                    isSelected || isInLineage
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  {node.name[0]}
                </span>
                <div className="leading-tight">
                  <div className="text-[11px] font-bold text-[var(--text-primary)] whitespace-nowrap">
                    {node.name.split(' ')[0]}
                  </div>
                  <div className="text-[9px] text-[var(--text-muted)] whitespace-nowrap">{node.years}</div>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="relative z-10 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3">
        <div>
          <div className="text-xs font-extrabold text-[var(--text-primary)]">{activeNode.name}</div>
          <div className="text-[11px] text-[var(--accent-emerald)] font-semibold">
            {activeNode.role} • {activeNode.years}
          </div>
        </div>
        <p className="font-serif-heritage italic text-sm text-[var(--text-secondary)] max-w-xs">
          {t.hero.quote}
        </p>
      </div>
    </div>
  );
}
