import { Plus, Sparkles } from 'lucide-react';
import type { PositionedPerson } from '@/features/tree/lib/layoutEngine';
import type { RelativeRole } from '@/shared/types/shajara';

interface PersonCardProps {
  node: PositionedPerson;
  isSelected: boolean;
  isFocusRoot: boolean;
  inLineage: boolean;
  pushtLevel?: number;
  dimmed: boolean;
  onSelect: (personId: string) => void;
  onAddRelative: (personId: string, role: RelativeRole) => void;
}

export function PersonCard({
  node,
  isSelected,
  isFocusRoot,
  inLineage,
  pushtLevel,
  dimmed,
  onSelect,
  onAddRelative,
}: PersonCardProps) {
  const { person } = node;
  const fullName = `${person.firstName} ${person.lastName}`.trim();
  const displayName = fullName || 'Ism kiritilmagan';
  const initials = `${person.firstName[0] || ''}${person.lastName[0] || ''}`.toUpperCase() || '?';
  const yearsText = person.birthYear
    ? person.deathYear
      ? `${person.birthYear}–${person.deathYear}`
      : `${person.birthYear}–...`
    : person.isAlive === false
      ? 'Xotira'
      : 'Tirik';

  const isFemale = person.gender === 'F';

  return (
    <div
      data-person-card="true"
      style={{
        left: `${node.x}px`,
        top: `${node.y}px`,
        width: `${node.width}px`,
        height: `${node.height}px`,
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(person.id);
      }}
      className={`group absolute select-none rounded-2xl p-3 transition-[border-color,box-shadow,opacity,background-color] duration-200 cursor-pointer border ${
        isSelected
          ? 'z-30 border-emerald-400 bg-[var(--bg-elevated)] shadow-xl shadow-emerald-500/25 ring-2 ring-emerald-400/30'
          : inLineage
            ? 'z-20 border-emerald-500/55 bg-[var(--bg-elevated)] shadow-lg'
            : 'z-10 border-[var(--border-hairline)] bg-[var(--bg-surface)] backdrop-blur-md hover:border-[var(--border-strong)] hover:shadow-lg'
      } ${dimmed ? 'opacity-30' : 'opacity-100'}`}
    >
      {/* Top ancestor quick add */}
      <button
        type="button"
        title="Ota yoki ona qo‘shish"
        onClick={(e) => {
          e.stopPropagation();
          onAddRelative(person.id, 'father');
        }}
        className={`${
          isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus:opacity-100'
        } absolute -top-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-0.5 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-extrabold text-slate-950 shadow-md transition hover:scale-105 cursor-pointer`}
      >
        <Plus className="h-2.5 w-2.5" />
        Ota/Ona
      </button>

      {/* Spouse quick add */}
      <button
        type="button"
        title="Turmush o‘rtoq qo‘shish"
        onClick={(e) => {
          e.stopPropagation();
          onAddRelative(person.id, 'spouse');
        }}
        className={`${
          isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus:opacity-100'
        } absolute top-1/2 -right-3 -translate-y-1/2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-slate-950 shadow-md transition hover:scale-110 cursor-pointer`}
      >
        <Plus className="h-3.5 w-3.5" />
      </button>

      {/* Child quick add */}
      <button
        type="button"
        title="Farzand qo‘shish"
        onClick={(e) => {
          e.stopPropagation();
          onAddRelative(person.id, 'child');
        }}
        className={`${
          isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus:opacity-100'
        } absolute -bottom-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-0.5 rounded-full bg-teal-400 px-2 py-0.5 text-[10px] font-extrabold text-slate-950 shadow-md transition hover:scale-105 cursor-pointer`}
      >
        <Plus className="h-2.5 w-2.5" />
        Farzand
      </button>

      {/* Lineage / Focus badge */}
      {(isFocusRoot || pushtLevel) && (
        <span className="absolute -top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-[var(--bg-elevated)] border border-emerald-400/50 px-2 py-0.5 text-[9px] font-extrabold text-[var(--accent-emerald)] shadow-sm">
          {isFocusRoot && <Sparkles className="h-2.5 w-2.5" />}
          {pushtLevel ? `${pushtLevel}-pusht` : 'Markaz'}
        </span>
      )}

      <div className="flex h-full items-center gap-3">
        {person.avatarUrl ? (
          <img
            src={person.avatarUrl}
            alt={fullName}
            className={`h-12 w-12 shrink-0 rounded-xl object-cover border ${
              isFemale ? 'border-amber-400/50' : 'border-emerald-400/50'
            }`}
          />
        ) : (
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold border ${
              isFemale
                ? 'bg-amber-500/15 text-amber-400 border-amber-400/35'
                : 'bg-emerald-500/15 text-emerald-400 border-emerald-400/35'
            }`}
          >
            {initials}
          </div>
        )}

        <div className="min-w-0 flex-1 leading-tight">
          <div
            className={`truncate text-[13px] font-extrabold ${
              fullName ? 'text-[var(--text-primary)]' : 'italic text-[var(--text-muted)]'
            }`}
          >
            {displayName}
          </div>
          <div className="mt-1 text-[11px] font-semibold text-[var(--accent-emerald)]">{yearsText}</div>
          <div className="mt-0.5 truncate text-[10.5px] text-[var(--text-muted)]">
            {person.occupation || person.birthPlace || (isFemale ? 'Ayol' : 'Erkak')}
          </div>
        </div>
      </div>
    </div>
  );
}
