import React, { useEffect, useRef, useState } from 'react';
import { ZoomIn, ZoomOut, Maximize2, Compass } from 'lucide-react';
import type { TreeLayout } from '@/features/tree/lib/layoutEngine';
import type { AncestorStep } from '@/features/tree/lib/yettiPusht';
import type { RelativeRole } from '@/shared/types/shajara';
import { PersonCard } from '@/features/tree/components/PersonCard';

interface TreeCanvasProps {
  layout: TreeLayout;
  selectedId?: string;
  focusRootId?: string;
  focusMode: boolean;
  lineagePersonIds: Set<string>;
  lineageUnionIds: Set<string>;
  yettiPushtSteps: AncestorStep[];
  onSelectPerson: (id: string) => void;
  onAddRelative: (id: string, role: RelativeRole) => void;
  onUpdateMarriageYear?: (unionId: string, marriageYear: string) => void;
  centerTrigger: number;
}

export function TreeCanvas({
  layout,
  selectedId,
  focusRootId,
  focusMode,
  lineagePersonIds,
  lineageUnionIds,
  yettiPushtSteps,
  onSelectPerson,
  onAddRelative,
  onUpdateMarriageYear,
  centerTrigger,
}: TreeCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.95);
  const [pan, setPan] = useState({ x: 40, y: 40 });
  const [editingUnionId, setEditingUnionId] = useState<string | null>(null);
  const [draftYear, setDraftYear] = useState('');
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const pushtLevelById = new Map<string, number>();
  yettiPushtSteps.forEach((step) => pushtLevelById.set(step.person.id, step.level));

  const fitView = () => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const topReserve = yettiPushtSteps.length > 0 ? 72 : 24;
    const bottomReserve = 72;
    const availW = Math.max(300, rect.width - 48);
    const availH = Math.max(240, rect.height - topReserve - bottomReserve);
    const fitScale = Math.min(0.95, Math.max(0.25, Math.min(availW / layout.width, availH / layout.height)));
    const focusNode = focusRootId ? layout.nodes[focusRootId] : undefined;
    const nextX =
      layout.width * fitScale <= availW || !focusNode
        ? (rect.width - layout.width * fitScale) / 2
        : rect.width / 2 - (focusNode.x + focusNode.width / 2) * fitScale;
    const nextY = topReserve + Math.max(0, (availH - layout.height * fitScale) / 2);
    setScale(Number(fitScale.toFixed(2)));
    setPan({ x: nextX, y: nextY });
  };

  useEffect(() => {
    fitView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [centerTrigger, layout.orientation, layout.width, layout.height]);

  const prevSelectedRef = useRef<string | undefined>(selectedId);

  useEffect(() => {
    if (prevSelectedRef.current === selectedId) return;
    prevSelectedRef.current = selectedId;
    if (!selectedId || !layout.nodes[selectedId] || !containerRef.current) return;
    const el = containerRef.current;
    const rect = el.getBoundingClientRect();
    const node = layout.nodes[selectedId];
    const cx = node.x + node.width / 2;
    const cy = node.y + node.height / 2;
    // Only pan gently if selected node is near/outside viewport
    const screenX = cx * scale + pan.x;
    const screenY = cy * scale + pan.y;
    if (screenX < 90 || screenX > rect.width - 90 || screenY < 90 || screenY > rect.height - 90) {
      setPan({
        x: rect.width / 2 - cx * scale,
        y: rect.height / 2 - cy * scale,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.08 : -0.08;
      setScale((prev) => Math.min(1.85, Math.max(0.25, Number((prev + delta).toFixed(2)))));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const handlePointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('[data-person-card="true"], [data-marriage-pill="true"]')) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current.active) return;
    setPan({
      x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
    });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (dragRef.current.active) {
      dragRef.current.active = false;
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    }
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      className="relative flex-1 min-w-0 overflow-hidden canvas-dots bg-[var(--bg-canvas)] cursor-grab active:cursor-grabbing select-none"
    >
      <div
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
          transformOrigin: '0 0',
          width: `${layout.width}px`,
          height: `${layout.height}px`,
        }}
        className="relative transition-transform duration-75 ease-out"
      >
        <svg width={layout.width} height={layout.height} className="pointer-events-none absolute inset-0 overflow-visible">
          {/* Spouse marriage connectors */}
          {layout.spouseBridges.map((bridge) => {
            const active = lineageUnionIds.has(bridge.unionId);
            return (
              <line
                key={bridge.unionId}
                x1={bridge.x1}
                y1={bridge.y1}
                x2={bridge.x2}
                y2={bridge.y2}
                stroke={active ? '#f59e0b' : 'rgba(148,163,184,0.45)'}
                strokeWidth={active ? 2.4 : 1.7}
                strokeDasharray="5 4"
              />
            );
          })}

          {/* Parent-child Bézier connectors */}
          {layout.edges.map((edge) => {
            const isHighlighted = lineageUnionIds.has(edge.unionId) && lineagePersonIds.has(edge.childId);
            return (
              <path
                key={edge.id}
                d={edge.path}
                fill="none"
                stroke={isHighlighted ? '#10b981' : 'rgba(148,163,184,0.38)'}
                strokeWidth={isHighlighted ? 2.8 : 1.8}
                strokeLinecap="round"
                className="transition-all duration-300"
              />
            );
          })}
        </svg>

        {/* Interactive Marriage Year Badges */}
        {layout.spouseBridges.map((bridge) => {
          const isEditing = editingUnionId === bridge.unionId;
          if (!onUpdateMarriageYear && !bridge.marriageYear) return null;

          const commitYear = () => {
            if (onUpdateMarriageYear) {
              onUpdateMarriageYear(bridge.unionId, draftYear);
            }
            setEditingUnionId(null);
          };

          return (
            <div
              key={`pill-${bridge.unionId}`}
              data-marriage-pill="true"
              style={{ left: `${bridge.midX}px`, top: `${bridge.midY}px` }}
              className="absolute z-30 -translate-x-1/2 -translate-y-1/2"
              onClick={(e) => e.stopPropagation()}
            >
              {isEditing ? (
                <input
                  type="text"
                  autoFocus
                  maxLength={12}
                  value={draftYear}
                  placeholder="Yil"
                  onChange={(e) => setDraftYear(e.target.value)}
                  onBlur={commitYear}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitYear();
                    if (e.key === 'Escape') setEditingUnionId(null);
                  }}
                  className="w-14 rounded-full border border-amber-400 bg-[var(--bg-elevated)] px-2 py-0.5 text-center text-[10px] font-extrabold text-amber-400 shadow-lg outline-none"
                />
              ) : onUpdateMarriageYear ? (
                <button
                  type="button"
                  title="Oila qurilgan yilni tahrirlash"
                  onClick={() => {
                    setDraftYear(bridge.marriageYear || String(new Date().getFullYear()));
                    setEditingUnionId(bridge.unionId);
                  }}
                  className="rounded-full border border-amber-400/55 bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[10px] font-extrabold text-amber-400 shadow-sm transition hover:scale-110 hover:border-amber-300 cursor-pointer"
                >
                  {bridge.marriageYear || '+ Yil'}
                </button>
              ) : (
                <span className="inline-block rounded-full border border-amber-400/50 bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[10px] font-bold text-amber-400">
                  {bridge.marriageYear}
                </span>
              )}
            </div>
          );
        })}

        {Object.values(layout.nodes).map((node) => {
          const inLineage = lineagePersonIds.has(node.person.id);
          return (
            <PersonCard
              key={node.person.id}
              node={node}
              isSelected={node.person.id === selectedId}
              isFocusRoot={node.person.id === focusRootId}
              inLineage={inLineage}
              pushtLevel={pushtLevelById.get(node.person.id)}
              dimmed={focusMode && !inLineage}
              onSelect={onSelectPerson}
              onAddRelative={onAddRelative}
            />
          );
        })}
      </div>

      {/* Top-left Yetti Pusht Chain */}
      {yettiPushtSteps.length > 0 && (
        <div className="no-print pointer-events-auto absolute top-3 left-4 z-30 glass-panel rounded-2xl px-3.5 py-2 max-w-[92vw] sm:max-w-xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[var(--accent-emerald)]">
              <Compass className="h-3.5 w-3.5" />
              Yetti pusht ({yettiPushtSteps.length}/7):
            </span>
            <div className="flex flex-wrap items-center gap-1">
              {yettiPushtSteps.map((step, i) => (
                <button
                  key={step.person.id}
                  type="button"
                  onClick={() => onSelectPerson(step.person.id)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold transition cursor-pointer ${
                    step.person.id === selectedId
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-emerald-500/20'
                  }`}
                >
                  <span className="opacity-70">{i + 1}.</span>
                  <span>{step.person.firstName || 'Nomsiz'}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Bottom HUD: Mini-map + Zoom */}
      <div className="no-print pointer-events-none absolute bottom-4 left-4 right-4 flex items-end justify-between gap-3">
        <div className="pointer-events-auto">
          {/* Compact Radar Minimap */}
          <div className="hidden sm:block glass-panel rounded-2xl p-2 w-36 h-20 overflow-hidden">
            <svg viewBox={`0 0 ${layout.width} ${layout.height}`} className="h-full w-full">
              {layout.edges.map((e) => (
                <path key={e.id} d={e.path} fill="none" stroke="rgba(148,163,184,0.35)" strokeWidth="8" />
              ))}
              {Object.values(layout.nodes).map((n) => (
                <rect
                  key={n.person.id}
                  x={n.x}
                  y={n.y}
                  width={n.width}
                  height={n.height}
                  rx="24"
                  fill={n.person.id === selectedId ? '#34d399' : '#64748b'}
                  fillOpacity={n.person.id === selectedId ? 0.95 : 0.65}
                />
              ))}
            </svg>
          </div>
        </div>

        {/* Bottom-right Zoom Pill */}
        <div className="pointer-events-auto glass-panel inline-flex items-center gap-1 rounded-full p-1.5">
          <button
            type="button"
            onClick={() => setScale((s) => Math.max(0.25, Number((s - 0.12).toFixed(2))))}
            className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[var(--bg-subtle)] cursor-pointer"
            title="Kichiklashtirish"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="min-w-[46px] text-center text-xs font-extrabold">{Math.round(scale * 100)}%</span>
          <button
            type="button"
            onClick={() => setScale((s) => Math.min(1.85, Number((s + 0.12).toFixed(2))))}
            className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[var(--bg-subtle)] cursor-pointer"
            title="Kattalashtirish"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={fitView}
            className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[var(--bg-subtle)] text-[var(--accent-emerald)] cursor-pointer"
            title="Ekranga moslash"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
