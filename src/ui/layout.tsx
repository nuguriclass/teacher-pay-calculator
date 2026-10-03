import type { ReactNode } from 'react'
import { ds, type Tone } from './ds'

export function Card({ title, subtitle, children, actions, id, className = '' }: { title?: ReactNode; subtitle?: ReactNode; children: ReactNode; actions?: ReactNode; id?: string; className?: string }) {
  return (
    <section id={id} className={`${ds.card} p-4 sm:p-6 ${className}`}>
      {title || actions ? (
        <header className="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div>
            {title ? <h2 className="text-balance text-title font-semibold text-ink">{title}</h2> : null}
            {subtitle ? <p className="mt-0.5 text-balance text-body-sm text-ink-soft">{subtitle}</p> : null}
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
          {summary ? <span className="truncate text-body-sm text-ink-soft">{summary}</span> : null}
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
    <div className={`h-full rounded-panel p-3.5 sm:p-4 ${emphasis ? 'bg-accent-soft' : 'bg-sunken'}`}>
      <div className="text-caption font-medium text-ink-soft">{label}</div>
      <div className={`tabular mt-1 whitespace-nowrap font-semibold tracking-tight text-ink ${emphasis ? 'text-heading sm:text-display' : 'text-lead sm:text-title'}`}>{value}</div>
      {sub ? <div className="mt-1 text-caption text-ink-soft">{sub}</div> : null}
    </div>
  )
}

/** 버튼: primary(한 화면에 하나, 가장 중요한 행동) / ghost(나머지) / quiet(표 안·보조) */
export function Button({ children, onClick, variant = 'ghost', type = 'button', ariaLabel }: { children: ReactNode; onClick?: () => void; variant?: 'ghost' | 'primary' | 'quiet'; type?: 'button' | 'submit'; ariaLabel?: string }) {
  const cls = variant === 'primary' ? ds.button.primary : variant === 'quiet' ? ds.button.quiet : ds.button.secondary
  return (
    <button type={type} aria-label={ariaLabel} onClick={onClick} className={`${ds.button.base} ${cls}`}>
      {children}
    </button>
  )
}

/** 안내 띠: info(알림) / good(일치·완료) / warn(확인 필요) / bad(오류). 색만으로 구분하지 않도록 문구가 상태를 말한다 */
export function Notice({ tone = 'info', children, role, className = '' }: { tone?: Tone; children: ReactNode; role?: 'status' | 'alert'; className?: string }) {
  return (
    <div role={role} className={`${ds.notice.base} ${ds.notice[tone]} ${className}`}>
      {children}
    </div>
  )
}
