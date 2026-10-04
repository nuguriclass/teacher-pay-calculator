import { useEffect, useRef, useState, type ReactNode } from 'react'
import { won, type CalcMode, type SalaryInput, type SalaryResult } from '../calc'
import { BasicForm } from './BasicForm'
import { AllowanceStep, BonusStep, TaxStep } from './DetailSettings'
import { ds } from './ds'
import { Button } from './layout'
import { useCountUp } from './useCountUp'
import { stepSummary } from './util'

type Set = (patch: Partial<SalaryInput>) => void
const STEPS = [
  { n: 1, title: '자리·호봉' },
  { n: 2, title: '수당' },
  { n: 3, title: '상여·명절·근무' },
  { n: 4, title: '세금·공제' },
] as const

/**
 * 입력 탭 '차례로 답하기': 네 묶음을 차례로 연다(한 번에 하나).
 * 지나온 묶음에는 ✓, 지금 묶음은 파란 번호. 1단계만 답해도 계산된다.
 */
export function InputSteps({ input, set, mode, onDone }: { input: SalaryInput; set: Set; mode: CalcMode; onDone: () => void }) {
  const [open, setOpen] = useState(1)
  const [seen, setSeen] = useState<number[]>([1])
  const refs = useRef<Record<number, HTMLElement | null>>({})
  const go = (n: number) => {
    setOpen(n)
    if (n) setSeen((s) => (s.includes(n) ? s : [...s, n]))
    if (n) window.setTimeout(() => refs.current[n]?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30)
  }
  const body: Record<number, ReactNode> = {
    1: <BasicForm input={input} set={set} mode={mode} />,
    2: <AllowanceStep input={input} set={set} mode={mode} />,
    3: <BonusStep input={input} set={set} mode={mode} />,
    4: <TaxStep input={input} set={set} mode={mode} />,
  }
  return (
    <div className="space-y-3">
      {STEPS.map(({ n, title }) => {
        const on = open === n
        const done = seen.includes(n) && !on
        return (
          <section key={n} id={n === 1 ? 'basic' : `step-${n}`} ref={(el) => void (refs.current[n] = el)} className={`${ds.card} scroll-mt-24 overflow-hidden transition duration-150 ease-out ${on ? 'ring-2 ring-accent/30' : ''}`}>
            <h2>
              <button type="button" aria-expanded={on} aria-controls={`step-body-${n}`} onClick={() => go(on ? 0 : n)} className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left sm:px-6">
                <span
                  aria-hidden="true"
                  className={`grid size-8 shrink-0 place-items-center rounded-pill text-body-sm font-semibold transition duration-150 ease-out ${
                    on ? 'bg-accent text-on-accent' : done ? 'bg-good-soft text-good' : 'bg-sunken text-ink-soft'
                  }`}
                >
                  {done ? '✓' : n}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-lead font-semibold text-ink">
                    <span className="sr-only">{n}단계 </span>
                    {title}
                    {done ? <span className="sr-only"> (확인함)</span> : null}
                  </span>
                  <span className="block truncate text-body-sm text-ink-soft">{stepSummary(n as 1 | 2 | 3 | 4, input)}</span>
                </span>
                <svg className={`size-5 shrink-0 text-ink-soft transition duration-150 ease-out ${on ? 'rotate-180' : ''}`} viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </h2>
            {on ? (
              <div id={`step-body-${n}`} className="animate-pop border-t border-line px-4 pt-5 pb-4 sm:px-6 sm:pb-6">
                {n === 1 ? <p className="mb-4 text-body-sm text-ink-soft">이것만 답해도 계산됩니다. 명세서와 맞추려면 다음 단계도 확인하세요.</p> : null}
                {body[n]}
                <div className="mt-6 flex justify-end">
                  {n < 4 ? <Button onClick={() => go(n + 1)}>다음: {STEPS.find((x) => x.n === n + 1)?.title} →</Button> : <Button onClick={onDone}>입력 끝, 결과 보기 →</Button>}
                </div>
              </div>
            ) : null}
          </section>
        )
      })}
    </div>
  )
}

/** 입력하는 동안 화면 아래에 떠 있는 실시간 결과: 고른 달 실수령(숫자 굴림)과 방금 바뀐 금액 */
export function LiveResult({ r, month, invalid, onGo }: { r: SalaryResult; month: number; invalid: boolean; onGo: () => void }) {
  const net = r.netPay.months[month]
  const shown = useCountUp(net, net)
  const prev = useRef(net)
  const [delta, setDelta] = useState<{ v: number; k: number } | null>(null)
  useEffect(() => {
    const d = net - prev.current
    prev.current = net
    if (!d) return
    setDelta((x) => ({ v: d, k: (x?.k ?? 0) + 1 }))
    const t = window.setTimeout(() => setDelta(null), 2600)
    return () => window.clearTimeout(t)
  }, [net])
  return (
    <div className="no-print sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 sm:bottom-4">
      <div className={`${ds.floating} flex items-center justify-between gap-3 px-4 py-3`}>
        <div className="min-w-0">
          <p className="text-caption text-ink-soft">{invalid ? '날짜를 확인해 주세요' : `${month + 1}월 실수령 (지금 조건)`}</p>
          <p className="flex flex-wrap items-baseline gap-x-2">
            <strong className="tabular text-title font-semibold text-ink" aria-live="polite">
              {invalid ? '–' : won(shown)}
            </strong>
            {delta && !invalid ? (
              <span key={delta.k} className={`tabular animate-pop text-body-sm font-semibold ${delta.v > 0 ? 'text-good' : 'text-bad'}`}>
                {delta.v > 0 ? '+' : '−'}
                {won(Math.abs(delta.v))}
              </span>
            ) : null}
          </p>
        </div>
        <Button variant="primary" onClick={onGo}>
          결과 보기 →
        </Button>
      </div>
    </div>
  )
}
