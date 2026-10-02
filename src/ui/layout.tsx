import type { ReactNode } from 'react'

export function Card({ title, subtitle, children, actions, id, className = '' }: { title?: ReactNode; subtitle?: ReactNode; children: ReactNode; actions?: ReactNode; id?: string; className?: string }) {
  return (
    <section id={id} className={`rounded-2xl border border-line bg-surface p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:p-6 ${className}`}>
      {title || actions ? (
        <header className="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div>
            {title ? <h2 className="text-lg font-semibold tracking-tight text-ink">{title}</h2> : null}
            {subtitle ? <p className="mt-0.5 text-balance text-sm text-ink-soft">{subtitle}</p> : null}
          </div>
          {actions}
        </header>
      ) : null}
      {children}
    </section>
  )
}

export function Disclosure({ title, summary, children, defaultOpen = false }: { title: string; summary?: ReactNode; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details className="group border-b border-line last:border-b-0" open={defaultOpen}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 py-3 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-3">
          <span className="whitespace-nowrap font-medium text-ink">{title}</span>
          {summary ? <span className="truncate text-sm text-ink-soft">{summary}</span> : null}
        </span>
        <svg className="size-4 shrink-0 text-ink-soft transition group-open:rotate-180" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <div className="grid gap-4 pb-5 sm:grid-cols-2 [&>*]:min-w-0">{children}</div>
    </details>
  )
}

export function Stat({ label, value, sub, emphasis = false }: { label: string; value: ReactNode; sub?: ReactNode; emphasis?: boolean }) {
  return (
    <div className={`h-full rounded-xl p-3.5 sm:p-4 ${emphasis ? 'bg-accent-soft' : 'bg-sunken'}`}>
      <div className="text-xs font-medium text-ink-soft">{label}</div>
      <div className={`tabular mt-1 whitespace-nowrap font-semibold tracking-tight text-ink ${emphasis ? 'text-[26px] sm:text-3xl' : 'text-[17px] sm:text-xl'}`}>{value}</div>
      {sub ? <div className="mt-1 text-xs text-ink-soft">{sub}</div> : null}
    </div>
  )
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'good' | 'accent' }) {
  const cls = tone === 'good' ? 'text-good ring-good/30' : tone === 'accent' ? 'text-accent ring-accent/30' : 'text-ink-soft ring-line'
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${cls}`}>{children}</span>
}

export function Button({ children, onClick, variant = 'ghost', type = 'button', ariaLabel }: { children: ReactNode; onClick?: () => void; variant?: 'ghost' | 'primary'; type?: 'button' | 'submit'; ariaLabel?: string }) {
  const cls =
    variant === 'primary'
      ? 'bg-accent text-on-accent hover:opacity-90'
      : 'bg-surface text-ink ring-1 ring-line hover:bg-sunken'
  return (
    <button type={type} aria-label={ariaLabel} onClick={onClick} className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3.5 text-sm font-medium transition ${cls}`}>
      {children}
    </button>
  )
}
