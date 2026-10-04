import { useId, useMemo, useRef, useState, type PointerEvent } from 'react'
import { gradeLabel, man, presentValue, projectSalary, projectionRates, retirementDate, won, type SalaryInput, type SalaryResult } from '../calc'
import type { YearData } from '../calc/data'
import { ds } from './ds'
import { Notice } from './layout'
import { useBirth } from './useBirth'
import { useCountUp } from './useCountUp'
import { bigWon, typicalNet } from './util'

const pctText = (x: number) => `${Math.round(x * 1000) / 10}%`

/** 비율 칸: % 단위로 받아 0~10% 범위만 반영 */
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

function SmallSelect({ label, value, options, onChange }: { label: string; value: number; options: { value: number; label: string }[]; onChange: (v: number) => void }) {
  const id = useId()
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className={ds.labelCompact}>
        {label}
      </label>
      <select id={id} className={ds.controlCompact} value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  )
}

interface Point {
  k: number
  year: number
  typical: number
  real: number
  total: number
  realTotal: number
  grade: number
  years: number
  partial: boolean
}

/** 해마다 보통 달 실수령 곡선(그해 금액 실선, 지금 돈 가치 점선). 누르거나 끌면 그해를 고른다 */
function Curve({ points, n, onPick }: { points: Point[]; n: number; onPick: (k: number) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const last = points.length - 1
  const lo = Math.min(...points.map((p) => p.real))
  const hi = Math.max(...points.map((p) => p.typical))
  const step = 500_000
  const yMin = Math.max(0, Math.floor((lo * 0.95) / step) * step)
  const yMax = Math.ceil((hi * 1.03) / step) * step
  const xp = (k: number) => (last ? (k / last) * 100 : 0)
  const yp = (v: number) => 100 - ((v - yMin) / Math.max(1, yMax - yMin)) * 100
  const path = (key: 'typical' | 'real') => points.map((p, i) => `${i ? 'L' : 'M'}${xp(p.k).toFixed(2)},${yp(p[key]).toFixed(2)}`).join(' ')
  const area = `${path('typical')} L100,100 L0,100 Z`
  const sel = points[n]
  const pick = (e: PointerEvent<HTMLDivElement>) => {
    const r = box.current?.getBoundingClientRect()
    if (!r || !last) return
    const k = Math.round(((e.clientX - r.left) / r.width) * last)
    onPick(Math.min(last, Math.max(1, k)))
  }
  const ticks = [yMax, (yMax + yMin) / 2, yMin]
  const mid = Math.round(last / 2)
  return (
    <figure className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-ink-soft">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="block h-0.5 w-5 rounded-pill bg-accent" />
          그해 금액
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="block w-5 border-t-2 border-dashed border-ink-soft" />
          지금 돈 가치
        </span>
      </div>
      <div className="flex gap-2">
        <div className="flex h-44 w-12 shrink-0 flex-col justify-between whitespace-nowrap text-right text-caption text-ink-soft" aria-hidden="true">
          {ticks.map((t) => (
            <span key={t} className="tabular -my-2">
              {man(t)}
            </span>
          ))}
        </div>
        <div
          ref={box}
          className="relative h-44 min-w-0 flex-1 cursor-pointer touch-none select-none"
          role="img"
          aria-label={`해마다 보통 달 실수령: 올해 ${man(points[0].typical)} 원에서 ${points[last].year}년 ${man(points[last].typical)} 원(지금 돈 가치 ${man(points[last].real)} 원)`}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            pick(e)
          }}
          onPointerMove={(e) => {
            if (e.buttons || e.pointerType === 'mouse') pick(e)
          }}
        >
          <div aria-hidden="true" className="absolute inset-0 flex flex-col justify-between">
            {ticks.map((t) => (
              <span key={t} className="block border-t border-line" />
            ))}
          </div>
          <svg aria-hidden="true" className="absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
            <path d={area} className="fill-accent/10" />
            <path d={path('real')} className="fill-none stroke-ink-soft" strokeWidth={2} strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
            <path d={path('typical')} className="fill-none stroke-accent" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>
          <span aria-hidden="true" className="absolute inset-y-0 block border-l border-ink-soft/40 transition-[left] duration-150 ease-out" style={{ left: `${xp(n)}%` }} />
          <span
            aria-hidden="true"
            className="absolute block size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-pill bg-surface ring-2 ring-ink-soft transition-[left,top] duration-150 ease-out"
            style={{ left: `${xp(n)}%`, top: `${yp(sel.real)}%` }}
          />
          <span
            aria-hidden="true"
            className="absolute block size-3 -translate-x-1/2 -translate-y-1/2 rounded-pill bg-accent ring-2 ring-surface transition-[left,top] duration-150 ease-out"
            style={{ left: `${xp(n)}%`, top: `${yp(sel.typical)}%` }}
          />
        </div>
      </div>
      <div className="relative ml-14 h-5 text-caption text-ink-soft" aria-hidden="true">
        {xp(n) > 18 ? <span className="absolute left-0">올해</span> : null}
        {last >= 6 && Math.abs(mid - n) > last / 6 ? (
          <span className="absolute -translate-x-1/2" style={{ left: `${xp(mid)}%` }}>
            {points[mid].year}
          </span>
        ) : null}
        {xp(n) < 82 ? <span className="absolute right-0">{points[last].year}</span> : null}
        <span className="absolute -translate-x-1/2 font-semibold text-ink" style={{ left: `${Math.min(92, Math.max(8, xp(n)))}%` }}>
          {sel.year}
        </span>
      </div>
      <figcaption className="text-caption text-ink-soft">그래프를 누르거나 끌어도 해가 바뀝니다.</figcaption>
    </figure>
  )
}

/**
 * 한눈에 탭 '앞으로' 카드: 태어난 해·월을 넣으면 정년까지, 아니면 10년 뒤까지.
 * 해마다 호봉 +1·재직년수 +1, 봉급표는 가정한 인상률만큼 오른다(calc/project.ts).
 */
export function FutureCard({ input, r, d }: { input: SalaryInput; r: SalaryResult; d: YearData }) {
  const p = d.projection
  const [birth, setBirth] = useBirth(d.year)
  const [over, setOver] = useState<{ first?: number; after?: number }>({})
  const [infl, setInfl] = useState<number | null>(null)
  const [allow, setAllow] = useState<number | null>(null)
  const [edit, setEdit] = useState(false)
  const [pick, setPick] = useState(1)
  const [month, setMonth] = useState(birth?.month ?? 3)
  const retire = birth && p ? retirementDate(birth.year, birth.month, p.retire_age) : null
  const retireYear = retire ? Number(retire.slice(0, 4)) : null
  const horizon = retireYear !== null ? retireYear - d.year : (p?.max_years ?? 10)
  const rates = useMemo(() => (p && horizon > 0 ? projectionRates(d, horizon, over) : []), [p, d, horizon, over])
  const allowanceRate = allow ?? p?.allowance_rate ?? 0
  const years = useMemo(() => projectSalary(input, d, rates, retire ?? undefined, allowanceRate), [input, d, rates, retire, allowanceRate])
  const inflation = infl ?? p?.inflation_rate ?? 0.02
  const points: Point[] = useMemo(() => {
    const now = typicalNet(r)
    return [
      { k: 0, year: d.year, typical: now, real: now, total: r.netPay.total, realTotal: r.netPay.total, grade: input.grade, years: input.years, partial: false },
      ...years.map((y, i) => {
        const t = typicalNet(y.result)
        return {
          k: i + 1,
          year: y.year,
          typical: t,
          real: presentValue(t, i + 1, inflation),
          total: y.result.netPay.total,
          realTotal: presentValue(y.result.netPay.total, i + 1, inflation),
          grade: y.input.grade,
          years: y.input.years,
          partial: y.input.workEnd !== `${y.year}-12-31`,
        }
      }),
    ]
  }, [r, d.year, input.grade, input.years, years, inflation])
  const last = points.length - 1
  const n = Math.min(Math.max(1, pick), Math.max(1, last))
  const sel = points[n] ?? points[0]
  const shown = useCountUp(sel.typical, sel.typical)
  const gain = sel.typical - points[0].typical
  // 합계는 내년부터(올해는 이미 대부분 받은 돈)
  const sum = points.slice(1).reduce((a, x) => a + x.total, 0)
  const sumReal = points.slice(1).reduce((a, x) => a + x.realTotal, 0)
  const sliderId = useId()
  if (!p) return null

  const thisYear = d.year
  const yearOpts = [{ value: 0, label: '고르세요' }, ...Array.from({ length: 46 }, (_, i) => thisYear - 20 - i).map((y) => ({ value: y, label: `${y}년` }))]
  const monthOpts = Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: `${i + 1}월` }))
  const retireLabel = retire ? `${Number(retire.slice(5, 7))}월 ${Number(retire.slice(8))}일` : ''
  const first = rates[0] ?? p.raise_rates[String(thisYear + 1)] ?? p.default_rate
  const after = rates[1] ?? over.after ?? p.default_rate

  return (
    <div className="space-y-5">
      <div className="rounded-panel bg-sunken p-3">
        <p className="text-body-sm text-ink">
          {retire ? (
            <>
              정년퇴직: <strong className="font-semibold">{retireYear}년 {retireLabel}</strong> (만 {p.retire_age}세가 되는 학기 말)
            </>
          ) : (
            <>태어난 해·월을 넣으면 정년까지 보여 드려요. 지금은 {p.max_years}년 뒤까지입니다.</>
          )}
        </p>
        <div className="mt-2 grid grid-cols-[1fr_1fr_auto] items-end gap-2">
          <SmallSelect label="태어난 해" value={birth?.year ?? 0} options={yearOpts} onChange={(y) => setBirth(y ? { year: y, month } : null)} />
          <SmallSelect label="태어난 달" value={month}
            options={monthOpts}
            onChange={(m) => {
              setMonth(m)
              if (birth) setBirth({ ...birth, month: m })
            }} />
          {birth ? (
            <button type="button" className={`${ds.button.base} ${ds.button.quiet}`} onClick={() => setBirth(null)}>
              지우기
            </button>
          ) : null}
        </div>
        <p className="mt-2 text-caption text-ink-soft">이 기기 브라우저에만 저장되고 공유 링크에는 들어가지 않습니다.</p>
      </div>

      {last < 1 ? (
        <Notice tone="info">올해가 정년 해라서 앞으로의 월급은 없습니다.</Notice>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            <label htmlFor={sliderId} className="flex items-baseline justify-between gap-3">
              <span className={ds.label}>몇 년 뒤?</span>
              <span key={n} className="animate-pop text-body-sm font-semibold text-accent">
                {n}년 뒤 · {sel.year}년{retire && n === last ? ' · 정년 해' : ''}
              </span>
            </label>
            <input
              id={sliderId}
              type="range"
              min={1}
              max={last}
              step={1}
              value={n}
              onChange={(e) => setPick(Number(e.target.value))}
              className="h-10 w-full cursor-pointer accent-accent"
              aria-valuetext={`${n}년 뒤, ${sel.year}년`}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-panel bg-accent-soft p-4">
              <p className="text-caption text-ink-soft">{sel.year}년 보통 달 실수령</p>
              <p className="tabular text-heading font-semibold text-ink" aria-live="polite">
                {won(shown)}
              </p>
              <p className="mt-1 text-caption font-semibold text-accent">
                지금보다 {gain >= 0 ? '+' : '−'}
                {won(Math.abs(gain))} ({gain >= 0 ? '+' : '−'}
                {pctText(Math.abs(gain) / Math.max(1, points[0].typical))})
              </p>
              <p className="mt-1 text-caption text-ink-soft">지금 돈으로 약 {man(sel.real)} 원</p>
            </div>
            <div className="rounded-panel bg-sunken p-4">
              <p className="text-caption text-ink-soft">
                {sel.year}년 1년 실수령{sel.partial && retire ? ` (${Number(retire.slice(5, 7))}월까지)` : ''}
              </p>
              <p className="tabular text-title font-semibold text-ink">{won(sel.total)}</p>
              <p className="mt-1 text-caption text-ink-soft">
                {gradeLabel(sel.grade)} · 재직 {sel.years}년(1월 기준)
              </p>
            </div>
            <div className="rounded-panel bg-sunken p-4">
              <p className="text-caption text-ink-soft">
                내년부터 {retire ? '정년까지' : `${points[last].year}년까지`} 실수령 합계
              </p>
              <p className="tabular text-title font-semibold text-ink" data-testid="future-sum">
                {bigWon(sum)}
              </p>
              <p className="mt-1 text-caption text-ink-soft">지금 돈으로 약 {bigWon(sumReal)}</p>
            </div>
          </div>

          <Curve points={points} n={n} onPick={setPick} />

          <details className="group rounded-panel border border-line">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-3 text-body-sm font-medium text-ink [&::-webkit-details-marker]:hidden">
              해마다 표로 보기
              <span aria-hidden="true" className="text-ink-soft transition-transform duration-150 group-open:rotate-180">
                ▾
              </span>
            </summary>
            <div className="max-h-80 overflow-auto border-t border-line" tabIndex={0} role="region" aria-label="해마다 예상 표">
              <table className="w-full text-body-sm">
                <thead className="sticky top-0 bg-surface text-caption text-ink-soft">
                  <tr>
                    <th scope="col" className="px-3 py-2 text-left font-medium">
                      해
                    </th>
                    <th scope="col" className="px-2 py-2 text-left font-medium">
                      호봉
                    </th>
                    <th scope="col" className="px-2 py-2 text-right font-medium">
                      보통 달
                    </th>
                    <th scope="col" className="px-2 py-2 text-right font-medium">
                      1년
                    </th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">
                      지금 돈 가치(보통 달)
                    </th>
                  </tr>
                </thead>
                <tbody className="tabular">
                  {points.map((x) => (
                    <tr key={x.year} className={`border-t border-line ${x.k === n ? 'bg-accent-soft' : ''}`}>
                      <th scope="row" className="px-3 py-1.5 text-left font-medium text-ink">
                        {x.k === 0 ? `${x.year} 올해` : x.year}
                      </th>
                      <td className="px-2 py-1.5 text-ink-soft">{gradeLabel(x.grade)}</td>
                      <td className="px-2 py-1.5 text-right text-ink">{man(x.typical)}</td>
                      <td className="px-2 py-1.5 text-right text-ink">{man(x.total)}</td>
                      <td className="px-3 py-1.5 text-right text-ink-soft">{man(x.real)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}

      <div className="rounded-panel border border-line p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-body-sm text-ink">
            가정: <strong className="font-semibold">{thisYear + 1}년 {pctText(first)}</strong>, 그 뒤 <strong className="font-semibold">매년 {pctText(after)}</strong> 봉급 인상 · 수당 매년 {pctText(allowanceRate)} · 해마다 호봉 1 승급 · 물가 {pctText(inflation)}
          </p>
          <button type="button" className={`${ds.link} text-body-sm`} aria-expanded={edit} onClick={() => setEdit((x) => !x)}>
            {edit ? '닫기' : '가정 바꾸기'}
          </button>
        </div>
        {edit ? (
          <div className="mt-3 grid animate-pop grid-cols-2 gap-3 sm:grid-cols-[1fr_1fr_1fr_1fr_auto] sm:items-end">
            <RateField label={`${thisYear + 1}년 인상률`} value={first} onChange={(v) => setOver((o) => ({ ...o, first: v }))} />
            <RateField label="그 뒤 매년 인상률" value={after} onChange={(v) => setOver((o) => ({ ...o, after: v }))} />
            <RateField label="수당 매년 인상률" value={allowanceRate} onChange={setAllow} />
            <RateField label="물가상승률" value={inflation} onChange={setInfl} />
            <button
              type="button"
              className={`${ds.button.base} ${ds.button.quiet}`}
              onClick={() => {
                setOver({})
                setInfl(null)
                setAllow(null)
              }}
            >
              기본값으로
            </button>
          </div>
        ) : null}
        <p className="mt-2 text-caption text-ink-soft">
          {thisYear + 1}년 {pctText(p.raise_rates[String(thisYear + 1)] ?? p.default_rate)}는 정부 예산안(국회 확정 전), 그 뒤 {pctText(p.default_rate)}는 최근 5년 평균, 수당 {pctText(p.allowance_rate)}는 몇 년에 한 번 오르는 수당을 해마다 고르게 나눈 값, 물가 {pctText(p.inflation_rate)}는 한국은행 물가안정목표입니다. 세율·보험료율은 올해 값 그대로이고
          승진·휴직·퇴직수당·연금은 넣지 않은 예상값입니다.
        </p>
      </div>
      {input.teacherType === 'fixedTerm' ? <Notice tone="warn">기간제는 해마다 같은 조건으로 재계약하고 호봉이 오른다고 가정한 값입니다.</Notice> : null}
    </div>
  )
}
