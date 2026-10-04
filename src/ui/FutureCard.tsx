import { useId, useMemo, useState } from 'react'
import { gradeLabel, man, projectSalary, projectionRates, won, type SalaryInput, type SalaryResult } from '../calc'
import type { YearData } from '../calc/data'
import { ds } from './ds'
import { Notice } from './layout'
import { useCountUp } from './useCountUp'
import { typicalNet } from './util'

const pctText = (x: number) => `${Math.round(x * 1000) / 10}%`

/** 인상률 칸: % 단위로 받아 0~10% 범위만 반영 */
function RateField({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const id = useId()
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className={ds.labelCompact}>
        {label}
      </label>
      <span className="relative block">
        <input
          id={id}
          type="text"
          inputMode="decimal"
          className={`${ds.controlCompact} tabular pr-8 text-right`}
          value={draft ?? String(Math.round(value * 1000) / 10)}
          onChange={(e) => {
            const t = e.target.value.replace(/[^\d.]/g, '')
            setDraft(t)
            const v = Number(t)
            if (t !== '' && Number.isFinite(v) && v >= 0 && v <= 10) onChange(Math.round(v * 10) / 1000)
          }}
          onBlur={() => setDraft(null)}
        />
        <span aria-hidden="true" className={ds.unit}>
          %
        </span>
      </span>
    </div>
  )
}

/**
 * 한눈에 탭 '앞으로' 카드: n년 뒤(최대 10년) 보통 달 실수령·1년 실수령.
 * 해마다 호봉 +1·재직년수 +1, 봉급표는 가정한 인상률만큼 오른다(calc/project.ts).
 */
export function FutureCard({ input, r, d }: { input: SalaryInput; r: SalaryResult; d: YearData }) {
  const p = d.projection
  const maxYears = p?.max_years ?? 10
  const [n, setN] = useState(2)
  const [over, setOver] = useState<{ first?: number; after?: number }>({})
  const [edit, setEdit] = useState(false)
  const rates = useMemo(() => projectionRates(d, maxYears, over), [d, maxYears, over])
  const years = useMemo(() => projectSalary(input, d, rates), [input, d, rates])
  const nowTypical = typicalNet(r)
  const series = [{ year: d.year, typical: nowTypical, total: r.netPay.total }, ...years.map((y) => ({ year: y.year, typical: typicalNet(y.result), total: y.result.netPay.total }))]
  const sel = years[n - 1]
  const selTypical = series[n].typical
  const shown = useCountUp(selTypical, selTypical)
  const gain = selTypical - nowTypical
  const max = Math.max(...series.map((s) => s.typical), 1)
  const sliderId = useId()
  if (!p || !sel) return null
  const first = rates[0]
  const after = rates[1] ?? p.default_rate

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2">
        <label htmlFor={sliderId} className="flex items-baseline justify-between gap-3">
          <span className={ds.label}>몇 년 뒤?</span>
          <span key={n} className="animate-pop text-body-sm font-semibold text-accent">
            {n}년 뒤 · {sel.year}년
          </span>
        </label>
        <input id={sliderId} type="range" min={1} max={maxYears} step={1} value={n} onChange={(e) => setN(Number(e.target.value))} className="h-10 w-full cursor-pointer accent-accent" aria-valuetext={`${n}년 뒤, ${sel.year}년`} />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-panel bg-accent-soft p-4 sm:col-span-1">
          <p className="text-caption text-ink-soft">{sel.year}년 보통 달 실수령</p>
          <p className="tabular text-heading font-semibold text-ink" aria-live="polite">
            {won(shown)}
          </p>
          <p className="mt-1 text-caption font-semibold text-accent">
            지금보다 {gain >= 0 ? '+' : '−'}
            {won(Math.abs(gain))} ({gain >= 0 ? '+' : '−'}
            {pctText(Math.abs(gain) / Math.max(1, nowTypical))})
          </p>
        </div>
        <div className="rounded-panel bg-sunken p-4">
          <p className="text-caption text-ink-soft">{sel.year}년 1년 실수령</p>
          <p className="tabular text-title font-semibold text-ink">{won(sel.result.netPay.total)}</p>
          <p className="mt-1 text-caption text-ink-soft">세전 {won(sel.result.grossPay.total)}</p>
        </div>
        <div className="rounded-panel bg-sunken p-4">
          <p className="text-caption text-ink-soft">{sel.year}년 1월 기준</p>
          <p className="text-title font-semibold text-ink">{gradeLabel(sel.input.grade)}</p>
          <p className="mt-1 text-caption text-ink-soft">재직 {sel.input.years}년 · 봉급표 지금의 {pctText(sel.factor)}</p>
        </div>
      </div>

      <figure>
        <div className="flex h-36 items-end gap-1 sm:gap-2" role="group" aria-label="해마다 보통 달 실수령">
          {series.map((s, k) => {
            const on = k === n
            return (
              <button
                key={s.year}
                type="button"
                aria-pressed={on}
                aria-label={`${s.year}년 보통 달 ${won(s.typical)}`}
                disabled={k === 0}
                onClick={() => setN(k)}
                className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
              >
                <span
                  className={`bar-grow block w-full rounded-control transition-colors duration-150 ease-out ${on ? 'bg-accent' : k === 0 ? 'bg-ink-soft/40' : 'bg-accent/30 group-hover:bg-accent/50'}`}
                  style={{ height: `${Math.max(6, (s.typical / max) * 100)}%`, ['--i' as string]: k }}
                />
              </button>
            )
          })}
        </div>
        <div className="mt-1 flex gap-1 sm:gap-2" aria-hidden="true">
          {series.map((s, k) => (
            <span key={s.year} className={`min-w-0 flex-1 text-center text-caption ${k === n ? 'font-semibold text-ink' : 'text-ink-soft'}`}>
              {k === 0 ? '올해' : `+${k}`}
            </span>
          ))}
        </div>
        <figcaption className="mt-2 text-caption text-ink-soft">막대를 누르면 그해로 바뀝니다. 맨 앞 회색은 올해({man(nowTypical)} 원)</figcaption>
      </figure>

      <div className="rounded-panel border border-line p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-body-sm text-ink">
            가정: <strong className="font-semibold">{d.year + 1}년 {pctText(first)}</strong>, 그 뒤 <strong className="font-semibold">매년 {pctText(after)}</strong> 봉급 인상 · 해마다 호봉 1 승급
          </p>
          <button type="button" className={ds.link + ' text-body-sm'} aria-expanded={edit} onClick={() => setEdit((x) => !x)}>
            {edit ? '닫기' : '인상률 바꾸기'}
          </button>
        </div>
        {edit ? (
          <div className="mt-3 grid animate-pop gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <RateField label={`${d.year + 1}년 인상률`} value={first} onChange={(v) => setOver((o) => ({ ...o, first: v }))} />
            <RateField label="그 뒤 매년" value={after} onChange={(v) => setOver((o) => ({ ...o, after: v }))} />
            <button type="button" className={`${ds.button.base} ${ds.button.quiet}`} onClick={() => setOver({})}>
              기본값으로
            </button>
          </div>
        ) : null}
        <p className="mt-2 text-caption text-ink-soft">
          {d.year + 1}년 {pctText(p.raise_rates[String(d.year + 1)] ?? p.default_rate)}는 정부 예산안(국회 확정 전), 그 뒤 {pctText(p.default_rate)}는 최근 5년 평균입니다. 수당 정액·세율·보험료율은 올해 값 그대로 둔 예상값입니다.
        </p>
      </div>
      {input.teacherType === 'fixedTerm' ? <Notice tone="warn">기간제는 해마다 같은 조건으로 재계약하고 호봉이 오른다고 가정한 값입니다.</Notice> : null}
    </div>
  )
}
