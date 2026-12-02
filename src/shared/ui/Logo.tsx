import { Link } from 'react-router-dom';

export function Logo({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const iconBox = size === 'sm' ? 'h-9 w-9 rounded-xl' : 'h-11 w-11 rounded-2xl';
  const textSize = size === 'sm' ? 'text-lg' : 'text-xl';

  return (
    <Link to="/" className="inline-flex items-center gap-2.5 group select-none">
      <span
        className={`${iconBox} relative flex items-center justify-center bg-gradient-to-br from-emerald-400 to-teal-600 text-slate-950 shadow-lg shadow-emerald-500/25 transition-transform duration-200 group-hover:scale-105`}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 21v-9" />
          <path d="M12 12c0-3.5 2.8-6 6-6" />
          <path d="M12 14c0-3-2.5-5-5.5-5" />
          <circle cx="12" cy="4.5" r="2" fill="currentColor" />
          <circle cx="18.5" cy="6" r="1.7" fill="currentColor" />
          <circle cx="5.5" cy="9" r="1.7" fill="currentColor" />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span className={`${textSize} font-extrabold tracking-tight text-[var(--text-primary)]`}>
          Shajara
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-emerald)]">
          Nasabnoma
        </span>
      </span>
    </Link>
  );
}
