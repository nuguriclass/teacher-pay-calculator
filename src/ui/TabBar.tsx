import type { ReactNode } from 'react'
import type { TabId } from './tabs'

const icon = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" className="size-6 sm:hidden" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d}
  </svg>
)

const TABS: { id: TabId; label: string; icon: ReactNode }[] = [
  { id: 'input', label: '입력', icon: icon(<><path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3z" /><path d="M13.5 7.5l3 3" /></>) },
  { id: 'glance', label: '한눈에', icon: icon(<path d="M4 20V10M10 20V4M16 20v-7M21 20H3" />) },
  { id: 'slip', label: '명세서', icon: icon(<><path d="M7 3h10a2 2 0 0 1 2 2v16l-3-2-2 2-2-2-2 2-2-2-3 2V5a2 2 0 0 1 2-2z" /><path d="M9 8h6M9 12h6" /></>) },
  { id: 'more', label: '더보기', icon: icon(<><circle cx="5" cy="12" r="1.2" /><circle cx="12" cy="12" r="1.2" /><circle cx="19" cy="12" r="1.2" /></>) },
]

/**
 * 화면 고르기. 휴대폰은 엄지가 닿는 아래쪽에 붙고(아이콘+이름), 컴퓨터는 머리글 아래에 붙는다.
 * 선택 표시(알약)가 미끄러지며 옮겨 간다. 화살표 키로 옮길 수 있다.
 */
export function TabBar({ tab, onTab }: { tab: TabId; onTab: (t: TabId) => void }) {
  const idx = TABS.findIndex((t) => t.id === tab)
  return (
    <nav
      aria-label="화면 고르기"
      className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 px-2 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] shadow-float backdrop-blur sm:sticky sm:top-0 sm:bottom-auto sm:border-t-0 sm:border-b sm:px-0 sm:py-2 sm:shadow-none"
    >
      <div className="mx-auto max-w-5xl sm:px-6">
        <div role="tablist" aria-label="화면" className="relative grid grid-cols-4 sm:max-w-xl sm:rounded-panel sm:bg-sunken sm:p-1">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-1/4 px-1.5 transition-transform duration-300 ease-out sm:inset-y-1 sm:left-1 sm:w-[calc((100%-0.5rem)/4)] sm:px-0"
            style={{ transform: `translateX(${idx * 100}%)` }}
          >
            <span className="block h-full rounded-panel bg-accent-soft sm:rounded-control sm:bg-surface sm:shadow-thumb sm:ring-1 sm:ring-line" />
          </span>
          {TABS.map((t, i) => {
            const on = t.id === tab
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`tab-${t.id}`}
                aria-controls="tabpanel"
                aria-selected={on}
                tabIndex={on ? 0 : -1}
                onClick={() => onTab(t.id)}
                onKeyDown={(e) => {
                  const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
                  if (!d) return
                  e.preventDefault()
                  const next = TABS[(i + d + TABS.length) % TABS.length]
                  onTab(next.id)
                  document.getElementById(`tab-${next.id}`)?.focus()
                }}
                className={`relative z-10 flex min-h-13 flex-col items-center justify-center gap-0.5 text-caption font-medium transition duration-150 ease-out active:scale-95 sm:min-h-10 sm:flex-row sm:text-body-sm ${
                  on ? 'text-accent sm:text-ink' : 'text-ink-soft hover:text-ink'
                }`}
              >
                {t.icon}
                {t.label}
              </button>
            )
          })}
        </div>
      </div>
    </nav>
  )
}
