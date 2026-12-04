import React from 'react';
import { X, Upload, Trash2, Sparkles, UserPlus, Heart } from 'lucide-react';
import type { Person, RelativeRole, Union } from '@/shared/types/shajara';

interface PartnerUnionItem {
  union: Union;
  partner?: Person;
}

interface MemberDrawerProps {
  person: Person | null;
  canDelete: boolean;
  isFocusRoot: boolean;
  readOnly?: boolean;
  partnerUnions?: PartnerUnionItem[];
  onClose: () => void;
  onUpdate: (personId: string, patch: Partial<Person>) => void;
  onAddRelative: (personId: string, role: RelativeRole) => void;
  onAddChildToUnion?: (unionId: string) => void;
  onUpdateMarriageYear?: (unionId: string, marriageYear: string) => void;
  onSetFocusRoot: (personId: string) => void;
  onDelete: (personId: string) => void;
}

const RELATIVE_ACTIONS: Array<{ role: RelativeRole; label: string }> = [
  { role: 'father', label: '+ Ota' },
  { role: 'mother', label: '+ Ona' },
  { role: 'spouse', label: '+ Turmush o‘rtoq' },
  { role: 'child', label: '+ Farzand' },
  { role: 'sibling', label: '+ Aka/Uka/Singil' },
];

export function MemberDrawer({
  person,
  canDelete,
  isFocusRoot,
  readOnly = false,
  partnerUnions = [],
  onClose,
  onUpdate,
  onAddRelative,
  onAddChildToUnion,
  onUpdateMarriageYear,
  onSetFocusRoot,
  onDelete,
}: MemberDrawerProps) {
  if (!person) return null;

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (readOnly) return;
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 160;
        canvas.height = 160;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const minDim = Math.min(img.width, img.height);
        const sx = (img.width - minDim) / 2;
        const sy = (img.height - minDim) / 2;
        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, 160, 160);
        onUpdate(person.id, { avatarUrl: canvas.toDataURL('image/jpeg', 0.82) });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <>
      <div
        onClick={onClose}
        className="no-print fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px] md:hidden"
        aria-hidden="true"
      />
      <aside className="no-print fixed inset-y-0 right-0 z-50 w-[90vw] max-w-[380px] md:static md:z-auto md:w-[330px] lg:w-[360px] xl:w-[385px] shrink-0 border-l border-[var(--border-hairline)] bg-[var(--bg-elevated)] md:bg-[var(--bg-surface)] backdrop-blur-xl overflow-y-auto p-4 sm:p-5 flex flex-col gap-4 sm:gap-5 shadow-2xl md:shadow-none">
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-[var(--accent-emerald)]">
            {readOnly ? 'Shaxs profili (Ko‘rish)' : 'Shaxs profili (Bento)'}
          </span>
          <h2 className="text-lg font-extrabold truncate">
            {`${person.firstName} ${person.lastName}`.trim() || 'Yangi qarindosh'}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="glass-pill flex h-8 w-8 items-center justify-center rounded-full hover:text-[var(--accent-emerald)] cursor-pointer"
          aria-label="Yopish"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Avatar + Quick Status Bento */}
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 flex items-center gap-4">
        {person.avatarUrl ? (
          <img
            src={person.avatarUrl}
            alt={person.firstName}
            className="h-16 w-16 rounded-2xl object-cover border border-emerald-400/40"
          />
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/15 text-lg font-extrabold text-emerald-400 border border-emerald-400/30">
            {`${person.firstName[0] || ''}${person.lastName[0] || ''}`.toUpperCase() || '?'}
          </div>
        )}
        <div className="flex-1 space-y-2">
          {!readOnly && (
            <>
              <label className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] px-3 py-1.5 text-xs font-bold hover:border-[var(--border-strong)] cursor-pointer">
                <Upload className="h-3.5 w-3.5 text-[var(--accent-emerald)]" />
                Surat yuklash
                <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
              </label>
              {person.avatarUrl && (
                <button
                  type="button"
                  onClick={() => onUpdate(person.id, { avatarUrl: undefined })}
                  className="ml-2 text-[11px] font-semibold text-rose-400 hover:underline cursor-pointer"
                >
                  Olib tashlash
                </button>
              )}
            </>
          )}
          <div className="flex gap-1.5">
            {(['M', 'F'] as const).map((g) => (
              <button
                key={g}
                type="button"
                disabled={readOnly}
                onClick={() => !readOnly && onUpdate(person.id, { gender: g })}
                className={`flex-1 rounded-lg py-1 text-[11px] font-bold transition ${
                  person.gender === g
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                } ${readOnly ? 'cursor-default' : 'cursor-pointer'}`}
              >
                {g === 'M' ? 'Erkak' : 'Ayol'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Add Relatives Bento */}
      {!readOnly && (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--text-primary)] mb-2.5">
            <UserPlus className="h-3.5 w-3.5 text-[var(--accent-emerald)]" />
            Qarindosh bog‘lash
          </div>
          <div className="flex flex-wrap gap-1.5">
            {RELATIVE_ACTIONS.map((item) => (
              <button
                key={item.role}
                type="button"
                onClick={() => onAddRelative(person.id, item.role)}
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-bold hover:border-[var(--border-strong)] hover:text-[var(--accent-emerald)] transition cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Marriage / Union Year Bento (with per-spouse + Farzand!) */}
      {partnerUnions.length > 0 && (
        <div className="rounded-2xl border border-amber-400/25 bg-amber-500/5 p-4 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-400">
            <Heart className="h-3.5 w-3.5" />
            Oilalar va nikoh yili ({partnerUnions.length})
          </div>
          {partnerUnions.map(({ union, partner }) => (
            <div key={union.id} className="flex items-center justify-between gap-2">
              <span className="truncate text-xs font-semibold text-[var(--text-secondary)]">
                {partner ? (`${partner.firstName} ${partner.lastName}`.trim() || 'Ism kiritilmagan') : 'Turmush o‘rtoq'}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <input
                  type="text"
                  readOnly={readOnly}
                  maxLength={12}
                  placeholder={String(new Date().getFullYear())}
                  value={union.marriageYear || ''}
                  onChange={(e) => !readOnly && onUpdateMarriageYear?.(union.id, e.target.value)}
                  className="w-20 rounded-xl border border-amber-400/35 bg-[var(--bg-elevated)] px-2 py-1 text-center text-xs font-extrabold text-amber-400 outline-none focus:border-amber-300"
                />
                {!readOnly && onAddChildToUnion && (
                  <button
                    type="button"
                    title="Shu nikohdan farzand qo‘shish"
                    onClick={() => onAddChildToUnion(union.id)}
                    className="rounded-xl border border-teal-400/35 bg-teal-500/15 px-2 py-1 text-[10.5px] font-extrabold text-teal-300 hover:brightness-110 transition cursor-pointer"
                  >
                    + Farzand
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Editable / Viewable Details */}
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-bold text-[var(--text-muted)] mb-1">Ism</label>
            <input
              type="text"
              readOnly={readOnly}
              placeholder="Ism"
              value={person.firstName}
              onChange={(e) => !readOnly && onUpdate(person.id, { firstName: e.target.value })}
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-semibold outline-none focus:border-emerald-400"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[var(--text-muted)] mb-1">Familiya</label>
            <input
              type="text"
              readOnly={readOnly}
              placeholder="Familiya"
              value={person.lastName}
              onChange={(e) => !readOnly && onUpdate(person.id, { lastName: e.target.value })}
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-semibold outline-none focus:border-emerald-400"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-bold text-[var(--text-muted)] mb-1">Tug‘ilgan yili</label>
            <input
              type="text"
              readOnly={readOnly}
              placeholder="1970"
              value={person.birthYear || ''}
              onChange={(e) => !readOnly && onUpdate(person.id, { birthYear: e.target.value })}
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-semibold outline-none focus:border-emerald-400"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[var(--text-muted)] mb-1">Vafot yili</label>
            <input
              type="text"
              readOnly={readOnly}
              placeholder={person.isAlive === false ? '2016' : 'Tirik'}
              value={person.deathYear || ''}
              onChange={(e) =>
                !readOnly &&
                onUpdate(person.id, {
                  deathYear: e.target.value,
                  isAlive: e.target.value.trim() === '',
                })
              }
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-semibold outline-none focus:border-emerald-400"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-bold text-[var(--text-muted)] mb-1">Tug‘ilgan joyi</label>
            <input
              type="text"
              readOnly={readOnly}
              placeholder="Toshkent"
              value={person.birthPlace || ''}
              onChange={(e) => !readOnly && onUpdate(person.id, { birthPlace: e.target.value })}
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-semibold outline-none focus:border-emerald-400"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[var(--text-muted)] mb-1">Kasbi / Maqomi</label>
            <input
              type="text"
              readOnly={readOnly}
              placeholder="Muallim"
              value={person.occupation || ''}
              onChange={(e) => !readOnly && onUpdate(person.id, { occupation: e.target.value })}
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-semibold outline-none focus:border-emerald-400"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-[var(--text-muted)] mb-1">Tarjimayi hol / Xotiralar</label>
          <textarea
            rows={3}
            readOnly={readOnly}
            placeholder="Hayotiy voqealar va eslatmalar..."
            value={person.bio || ''}
            onChange={(e) => !readOnly && onUpdate(person.id, { bio: e.target.value })}
            className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs outline-none focus:border-emerald-400 resize-none"
          />
        </div>
      </div>

      {/* Footer Actions */}
      {!readOnly && (
        <div className="mt-auto pt-3 border-t border-[var(--border-hairline)] flex flex-col gap-2">
          {!isFocusRoot && (
            <button
              type="button"
              onClick={() => onSetFocusRoot(person.id)}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-soft)] border border-[var(--border-strong)] py-2.5 text-xs font-extrabold text-[var(--accent-emerald)] hover:brightness-110 transition cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Markazga (7-pusht asosi) qo‘yish
            </button>
          )}

          {canDelete && (
            <button
              type="button"
              onClick={() => onDelete(person.id)}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 py-2.5 text-xs font-bold text-rose-400 hover:bg-rose-500/20 transition cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Shaxsni o‘chirish
            </button>
          )}
        </div>
      )}
      </aside>
    </>
  );
}
