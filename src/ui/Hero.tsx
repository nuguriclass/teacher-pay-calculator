import { man, monthHighlights, won, type SalaryResult } from '../calc'
import { typicalNet } from './util'
import { useCountUp } from './useCountUp'
import { ds } from './ds'

const MODE_NAME = { compat: '엑셀과 같은 계산', standard: '실제 방식(참고)' } as const

/** 한눈에 탭 맨 위: 고른 달의 실수령액(숫자가 굴러가며 바뀜), 보통 달과의 차이, 1~12월 고르기 */
export function Hero({ r, month, onMonth, example }: { r: SalaryResult; month: number; onMonth: (i: number) => void; example: boolean }) {
  const net = r.netPay.months[month]
  const shown = useCountUp(net)
  const typical = typicalNet(r)
  const gap = net - typical
  const extra = monthHighlights(r, month)
  return (
    <section aria-label={`${month + 1}월 실수령액`} className="relative overflow-hidden rounded-card bg-hero px-5 pt-5 pb-4 text-on-hero sm:px-8 sm:pt-7 sm:pb-6">
      <div aria-hidden="true" className="pointer-events-none absolute -top-16 -right-16 size-60 rounded-pill bg-hero-2 opacity-50" />
      <div className="relative">
        <div className="flex items-center justify-between gap-3 text-body-sm text-on-hero-soft">
          <span>
            {r.input.year}년 · {MODE_NAME[r.mode]}
          </span>
          <span className="rounded-pill bg-hero-chip px-2.5 py-0.5 text-caption font-semibold text-on-hero">{example ? '예시 조건' : '내 조건'}</span>
        </div>
        <p className="mt-4 text-body-sm text-on-hero-soft">
          <span key={month} className="inline-block animate-pop font-semibold text-on-hero">
            {month + 1}월
          </span>{' '}
          실수령액
        </p>
        <p className="tabular text-jumbo font-semibold" aria-live="polite" aria-atomic="true">
          <span className="sr-only">{won(net)}</span>
          <span aria-hidden="true">{won(shown)}</span>
        </p>
        <p className="mt-2 flex flex-wrap gap-1.5 text-caption font-semibold">
          <span className="rounded-pill bg-hero-chip px-2.5 py-1">{Math.abs(gap) < 10000 ? '보통 달과 비슷' : `보통 달보다 ${gap > 0 ? '+' : '−'}${won(Math.abs(gap))}`}</span>
          {extra.length ? <span className="rounded-pill bg-hero-chip px-2.5 py-1">{extra.join('·')} 포함</span> : null}
        </p>
        <dl className="mt-5 grid grid-cols-3 gap-2">
          {[
            ['보통 달', man(typical)],
            ['1년 실수령', man(r.netPay.total)],
            ['월평균', man(r.averageNetPay)],
          ].map(([k, v]) => (
            <div key={k} className="rounded-panel bg-hero-chip px-3 py-2.5">
              <dt className="text-caption font-medium text-on-hero">{k}</dt>
              <dd className="tabular mt-0.5 text-body font-semibold sm:text-lead">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="-mx-5 mt-4 flex gap-1.5 overflow-x-auto px-5 pb-1 sm:mx-0 sm:grid sm:grid-cols-12 sm:px-0" role="group" aria-label="달 고르기">
          {r.netPay.months.map((_, i) => {
            const on = i === month
            const off = r.pay.base.months[i] === 0
            const bonus = monthHighlights(r, i).length > 0
            return (
              <button
                key={i}
                type="button"
                aria-pressed={on}
                disabled={off && !on}
                onClick={() => onMonth(i)}
                className={`relative min-h-9 shrink-0 rounded-pill px-3 text-body-sm font-semibold transition duration-150 ease-out focus-visible:outline-on-hero active:scale-95 disabled:opacity-40 ${on ? 'bg-on-hero text-hero' : 'bg-hero-chip text-on-hero hover:bg-on-hero/25'}`}
              >
                {i + 1}월
                {bonus ? <span aria-hidden="true" className={`absolute top-1 right-1.5 size-1.5 rounded-pill ${on ? 'bg-hero' : 'bg-on-hero'}`} /> : null}
                {bonus ? <span className="sr-only"> (정근수당·명절휴가비·성과상여금 달)</span> : null}
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/** 고른 달에 들어오고 나가는 돈(지급·공제 막대) */
export function FlowCard({ r, month, onOpenSlip }: { r: SalaryResult; month: number; onOpenSlip: () => void }) {
  const gross = r.grossPay.months[month]
  const ded = r.totalDeductions.months[month]
  const share = gross ? ded / gross : 0
  return (
    <div className="grid gap-4">
      {[
        ['들어오는 돈 (지급 합계)', gross, 1, 'bg-accent'],
        ['나가는 돈 (세금·보험·공제)', ded, share, 'bg-ink-soft'],
      ].map(([label, v, w, c]) => (
        <div key={label as string}>
          <div className="flex items-baseline justify-between gap-3 text-body-sm">
            <span className="text-ink-soft">{label}</span>
            <strong key={`${label}-${month}`} className="tabular animate-pop font-semibold text-ink">
              {won(v as number)}
            </strong>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-pill bg-sunken">
            <div key={month} className={`meter-grow h-full rounded-pill ${c}`} style={{ width: `${Math.round((w as number) * 100)}%` }} />
          </div>
        </div>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        <span className="text-body-sm text-ink-soft">
          실수령 <strong className="tabular font-semibold text-ink">{won(r.netPay.months[month])}</strong> · 공제 비율 {Math.round(share * 100)}%
        </span>
        <button type="button" className={`${ds.button.base} ${ds.button.secondary}`} onClick={onOpenSlip}>
          {month + 1}월 명세서 보기 →
        </button>
      </div>
    </div>
  )
}
