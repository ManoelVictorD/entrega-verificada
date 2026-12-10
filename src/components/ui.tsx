// ui.tsx — componentes compartilhados (selo, cartões, botões).
import type { ReactNode } from 'react';

/** Selo circular de autenticidade (SVG, sem imagem externa, sem style inline — a CSP bloqueia). */
export function Seal({ size = 'md', label = 'VERIFICADO' }: { size?: 'md' | 'lg'; label?: string }) {
  const sizeClass = size === 'lg' ? 'h-28 w-28' : 'h-24 w-24';
  return (
    <span
      className={`relative inline-flex items-center justify-center rounded-full bg-seal-900 text-paper ${sizeClass}`}
      role="img"
      aria-label={`Selo de autenticidade: ${label}`}
    >
      <span className="seal-spin absolute inset-1 rounded-full border-2 border-dashed border-gold-600" aria-hidden="true" />
      <span className="text-center leading-tight">
        <svg viewBox="0 0 24 24" className="mx-auto h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 6 9 17l-5-5" />
        </svg>
        <span className="block px-1 text-[10px] font-bold tracking-widest">{label}</span>
      </span>
    </span>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-seal-900/15 bg-card p-5 shadow-sm ${className}`}>
      {children}
    </section>
  );
}

export function SectionTitle({ children, hint }: { children: ReactNode; hint?: string }) {
  return (
    <div className="mb-4">
      <h2 className="font-display text-2xl font-bold text-seal-900">{children}</h2>
      {hint ? <p className="mt-1 text-sm text-ink-soft">{hint}</p> : null}
    </div>
  );
}

export function Field({
  label, hint, error, children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="block text-sm font-semibold text-ink">{label}</span>
      {hint ? <span className="block text-xs text-ink-faint">{hint}</span> : null}
      <span className="mt-1 block">{children}</span>
      {error ? (
        <span className="mt-1 block text-xs font-semibold text-alert-700" role="alert">
          {error}
        </span>
      ) : null}
    </label>
  );
}

export const inputClass =
  'w-full rounded-lg border border-seal-900/30 bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-faint focus:border-seal-800 focus:ring-2 focus:ring-seal-800/30 focus:outline-none';

export const primaryBtn =
  'rounded-full bg-seal-900 px-5 py-2.5 text-sm font-semibold text-paper hover:bg-seal-800 focus:outline-none focus:ring-2 focus:ring-seal-800/50 disabled:opacity-50';

export const ghostBtn =
  'rounded-full border border-seal-900/40 px-4 py-2 text-sm font-semibold text-seal-900 hover:bg-seal-100 focus:outline-none focus:ring-2 focus:ring-seal-800/30 disabled:opacity-50';
