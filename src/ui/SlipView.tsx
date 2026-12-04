import { useState } from 'react'
import {
  DEDUCTION_ITEMS,
  PAY_ITEMS,
  deductionLabel,
  explainDeduction,
  explainPay,
  gradeLabel,
  payLabel,
  pct,
  slipValue,
  suggestTaxSettings,
  patchMonths,
  won,
  type ActualSlip,
  type CalcMode,
  type SalaryInput,
  type SalaryResult,
  type SlipField,
} from '../calc'
import { ds } from './ds'
import { Button, Notice } from './layout'
import { typicalMonthIndex } from './util'

type Set = (p: Partial<SalaryInput>) => void
type Row = { key: string; label: string; value: number; why?: string; typical?: number; slip?: SlipField }

/** 막대·점 색: 같은 파랑의 진하기 다섯 단계 + 회색(그 밖에). 큰 항목부터 진하게 */
const SHADES = ['bg-accent', 'bg-accent/70', 'bg-accent/45', 'bg-accent/25', 'bg-line-strong']
const OUT_SHADES = ['bg-ink-soft', 'bg-ink-soft/70', 'bg-ink-soft/45', 'bg-ink-soft/25', 'bg-line-strong']

function shadeOf(rows: Row[], key: string, palette: string[]): string {
  const order = [...rows].sort((a, b) => b.value - a.value).map((x) => x.key)
  const k = order.indexOf(key)
  return palette[Math.min(k, palette.length - 1)]
}

/** 구성 막대: 항목별 비율. 큰 항목부터, 다섯째부터는 '그 밖에'로 묶는다 */
function StackBar({ rows, total, palette, label }: { rows: Row[]; total: number; palette: string[]; label: string }) {
  if (total <= 0) return null
  const sorted = [...rows].sort((a, b) => b.value - a.value)
  const head = sorted.slice(0, 4)
  const rest = sorted.slice(4).reduce((a, x) => a + x.value, 0)
  const parts = [...head.map((x, n) => ({ key: x.key, label: x.label, value: x.value, cls: palette[n] })), ...(rest > 0 ? [{ key: 'rest', label: '그 밖에', value: rest, cls: palette[4] }] : [])]
  return (
    <div>
      <p className="mb-1.5 text-caption text-ink-soft">{label}</p>
      <div className="meter-grow flex h-3 gap-0.5 overflow-hidden rounded-pill" role="img" aria-label={`${label}: ${parts.map((p) => `${p.label} ${Math.round((p.value / total) * 100)}%`).join(', ')}`}>
        {parts.map((p) => (
          <span key={p.key} className={`h-full ${p.cls}`} style={{ width: `${(p.value / total) * 100}%` }} />
        ))}
      </div>
    </div>
  )
}

function Badge({ now, typical, outgoing }: { now: number; typical?: number; outgoing?: boolean }) {
  if (typical === undefined) return null
  const d = now - typical
  if (Math.abs(d) < 1000) return null
  const up = d > 0
  const cls = up ? (outgoing ? 'bg-warn-soft text-warn' : 'bg-accent-soft text-accent') : 'bg-sunken text-ink-soft'
  const text = typical === 0 ? `이번 달만` : `보통 달보다 ${up ? '+' : '−'}${won(Math.abs(d))}`
  return <span className={`tabular shrink-0 rounded-pill px-2 py-0.5 text-caption font-semibold ${cls}`}>{text}</span>
}

function CompareInput({ field, calc, value, onChange, label }: { field: SlipField; calc: number; value?: number; onChange: (v: number | undefined) => void; label: string }) {
  const diff = value !== undefined ? calc - value : null
  return (
    <div className="mt-2 flex flex-wrap items-center justify-end gap-2" data-slip={field}>
      <label className="text-caption text-ink-soft" htmlFor={`slip-${field}`}>
        내 명세서
      </label>
      <span className="relative w-36">
        <input
          id={`slip-${field}`}
          aria-label={`내 명세서 ${label}`}
          type="text"
          inputMode="numeric"
          placeholder="금액"
          className={`${ds.controlCell} h-9 pr-7 text-right`}
          value={value !== undefined ? value.toLocaleString('ko-KR') : ''}
          onChange={(e) => { const raw = e.target.value.replace(/[^\d]/g, ''); onChange(raw === '' ? undefined : Number(raw)) }}
        />
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-caption text-ink-soft">
          원
        </span>
      </span>
      {diff === null ? null : (
        <span className={`animate-pop text-caption font-semibold ${diff === 0 ? 'text-good' : 'text-bad'}`}>
          {diff === 0 ? '✓ 일치' : `계산이 ${won(Math.abs(diff))} ${diff > 0 ? '많음' : '적음'}`}
        </span>
      )}
    </div>
  )
}

/**
 * 명세서 탭 '한 달 보기': 위에 지급·공제·실수령과 구성 막대, 아래에 눌러서 설명을 펼치는 항목.
 * 보통 달과 다른 항목에는 배지. '내 명세서와 비교'를 켜면 주요 항목 옆에 실제 명세서 금액을 넣는다(저장하지 않음).
 */
export function SlipView({ r, month, input, mode, set }: { r: SalaryResult; month: number; input: SalaryInput; mode: CalcMode; set: Set }) {
  const i = month
  const [open, setOpen] = useState<string | null>(null)
  const [compare, setCompare] = useState(false)
  const [actual, setActual] = useState<Record<number, ActualSlip>>({})
  const cur = actual[i] ?? {}
  if (r.grossPay.months[i] === 0 && r.totalDeductions.months[i] === 0) {
    return <p className="rounded-panel bg-sunken p-4 text-body-sm text-ink-soft">{i + 1}월은 근무 기간이 아니어서 받는 급여가 없습니다.</p>
  }
  const t = typicalMonthIndex(r)
  const tm = t >= 0 && t !== i ? t : -1
  const pays: Row[] = PAY_ITEMS.filter((k) => k !== 'overtimeHoursRaw' && r.pay[k].months[i] !== 0).map((k) => ({
    key: k,
    label: payLabel(k, r),
    value: r.pay[k].months[i],
    why: explainPay(k, r, i),
    typical: tm >= 0 ? r.pay[k].months[tm] : undefined,
  }))
  // 보통 달에는 있는데 이번 달에 없는 항목도 0원으로 보여 준다(예: 방학 다음 달 시간외 정액)
  const missing: Row[] = tm >= 0 ? PAY_ITEMS.filter((k) => k !== 'overtimeHoursRaw' && r.pay[k].months[i] === 0 && r.pay[k].months[tm] !== 0).map((k) => ({ key: k, label: payLabel(k, r), value: 0, why: explainPay(k, r, i), typical: r.pay[k].months[tm] })) : []
  const slipOf: Partial<Record<string, SlipField>> = { incomeTax: 'incomeTax', localTax: 'localTax', pension: 'pension', health: 'health', longTermCare: 'longTermCare' }
  const deds: Row[] = DEDUCTION_ITEMS.filter((k) => r.deductions[k].months[i] !== 0 || compare && slipOf[k]).map((k) => ({
    key: k,
    label: deductionLabel(k, r),
    value: r.deductions[k].months[i],
    why: explainDeduction(k, r, i),
    typical: tm >= 0 ? r.deductions[k].months[tm] : undefined,
    slip: slipOf[k],
  }))
  const gross = r.grossPay.months[i]
  const ded = r.totalDeductions.months[i]
  const positiveDed = deds.reduce((s, x) => s + Math.max(0, x.value), 0)
  const refund = deds.reduce((s, x) => s + Math.max(0, -x.value), 0)
  const net = r.netPay.months[i]
  const setSlip = (f: SlipField, v: number | undefined) => setActual((a) => ({ ...a, [i]: { ...a[i], [f]: v } }))

  // 소득세가 다르면 공제가족·자녀·징수율 조합으로 맞춰 본다
  const taxActual = cur.incomeTax
  const suggestions = compare && taxActual !== undefined && taxActual !== slipValue(r, 'incomeTax', i) ? suggestTaxSettings(input, mode, i, taxActual) : []
  const best = suggestions[0]
  const canImprove = best && Math.abs(best.diff) < Math.abs(slipValue(r, 'incomeTax', i) - (taxActual ?? 0))

  const item = (row: Row, outgoing: boolean) => {
    const on = open === row.key
    return (
      <li key={row.key} className="py-1">
        <button type="button" aria-expanded={on} onClick={() => setOpen(on ? null : row.key)} className="flex min-h-11 w-full items-center gap-2.5 rounded-control px-1 text-left transition duration-150 ease-out hover:bg-sunken">
          <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-pill ${row.value ? shadeOf(outgoing ? deds : pays, row.key, outgoing ? OUT_SHADES : SHADES) : 'bg-line'}`} />
          <span className="flex min-w-0 flex-1 flex-col items-start gap-1 py-1.5 sm:flex-row sm:items-center sm:gap-2">
            <span className="text-body-sm text-ink">{row.label}</span>
            <Badge now={row.value} typical={row.typical} outgoing={outgoing} />
          </span>
          <span className={`tabular whitespace-nowrap text-body-sm font-medium ${row.value ? 'text-ink' : 'text-ink-soft'}`}>{won(row.value)}</span>
          <svg className={`size-4 shrink-0 text-ink-soft transition duration-150 ease-out ${on ? 'rotate-90' : ''}`} viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M6 4l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {on && row.why ? <p className="animate-pop px-6 pb-2 text-caption leading-relaxed text-ink-soft">{row.why}</p> : null}
        {compare && row.slip ? <CompareInput field={row.slip} label={row.label} calc={row.value} value={cur[row.slip]} onChange={(v) => setSlip(row.slip as SlipField, v)} /> : null}
      </li>
    )
  }
  const total = (label: string, value: number, field: SlipField, strong = false) => (
    <li className="py-2">
      <div className="flex items-baseline justify-between gap-3 px-1">
        <span className={strong ? 'font-semibold text-ink' : 'font-medium text-ink'}>{label}</span>
        <span className={`tabular whitespace-nowrap ${strong ? 'text-title font-semibold text-ink' : 'font-semibold text-ink'}`}>{won(value)}</span>
      </div>
      {compare ? <CompareInput field={field} label={label} calc={value} value={cur[field]} onChange={(v) => setSlip(field, v)} /> : null}
    </li>
  )

  return (
    <div className="space-y-5">
      <div className="grid gap-4 rounded-panel bg-sunken p-4 sm:p-5">
        <dl className="grid grid-cols-3 gap-1.5 sm:gap-3">
          {[
            ['지급', gross],
            ['공제', ded],
            ['실수령', net],
          ].map(([k, v]) => (
            <div key={k as string} className={`min-w-0 ${k === '실수령' ? 'rounded-control bg-accent-soft px-2.5 py-2' : 'px-1 py-2 sm:px-3'}`}>
              <dt className="text-caption text-ink-soft">{k}</dt>
              <dd key={`${k}-${i}`} className="tabular animate-pop whitespace-nowrap text-body font-semibold text-ink sm:text-title">
                {won(v as number)}
              </dd>
            </div>
          ))}
        </dl>
        <StackBar key={`in-${i}`} rows={pays} total={gross} palette={SHADES} label="들어오는 돈 구성" />
        <StackBar key={`out-${i}`} rows={deds.filter(x => x.value > 0)} total={positiveDed} palette={OUT_SHADES} label={`공제 구성${refund ? ' (환급 제외)' : ` (지급의 ${pct(gross ? ded / gross : 0)})`}`} />
        {refund > 0 ? <p className="text-caption text-ink-soft">환급 {won(refund)}은 실수령액에 더했습니다.</p> : null}
        <p className="text-caption text-ink-soft">{input.monthlyOverrides?.[i]?.incomeTax !== undefined ? '소득세: 직접 입력한 고지액' : '소득세: 선택한 방식의 예상액'} · 연금·보험: 개인 고지액 미입력 항목은 추정</p>
        <p className="text-caption text-ink-soft">
          {gradeLabel(r.grades[i])} · 재직 {r.years[i]}년{tm >= 0 ? ` · 배지는 보통 달(${tm + 1}월)과 비교한 차이` : ''}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-body-sm text-ink-soft">항목을 누르면 계산 방법이 펼쳐집니다</p>
        <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-body-sm font-medium text-ink">
          <input type="checkbox" className="size-5 accent-accent" checked={compare} onChange={(e) => setCompare(e.target.checked)} />
          내 명세서와 비교
        </label>
      </div>
      {compare ? (
        <p className="-mt-2 text-caption text-ink-soft">나이스 급여명세서의 금액을 아는 칸에만 넣으세요. 넣은 금액은 저장되지 않습니다.</p>
      ) : null}

      <div className="grid gap-5 md:grid-cols-2">
        <section aria-label="들어오는 돈">
          <h3 className={`${ds.eyebrow} mb-1 border-b border-line pb-1.5`}>들어오는 돈</h3>
          <ul className="divide-y divide-line">
            {[...pays, ...missing].map((row) => item(row, false))}
            {total('지급 합계', gross, 'gross')}
          </ul>
        </section>
        <section aria-label="나가는 돈">
          <h3 className={`${ds.eyebrow} mb-1 border-b border-line pb-1.5`}>나가는 돈</h3>
          <ul className="divide-y divide-line">
            {deds.map((row) => item(row, true))}
            <li className="py-2">
              <div className="flex items-baseline justify-between gap-3 px-1">
                <span className="font-medium text-ink">공제 합계</span>
                <span className="tabular font-semibold text-ink">{won(ded)}</span>
              </div>
            </li>
          </ul>
          <ul className="mt-3 rounded-panel bg-accent-soft px-3">{total(`${i + 1}월 실수령액`, net, 'net', true)}</ul>
        </section>
      </div>

      {compare && canImprove ? (
        <Notice>
          <p>
            소득세 공제가족이 <strong>{best.taxDependents}명</strong>(본인 포함), 8~20세 자녀가 <strong>{best.taxChildren}명</strong>, 징수 비율이 <strong>{pct(best.taxRate)}</strong>라면 {i + 1}월 소득세가 {won(best.tax)}
            {best.diff === 0 ? '으로 명세서와 같아집니다.' : `(차이 ${won(Math.abs(best.diff))})이 됩니다.`}
          </p>
          <p className="mt-1 text-caption text-ink-soft">숫자를 맞추려고 실제와 다른 가족 수를 넣지는 마세요. 연말정산 때 내 실제 공제와 달라집니다.</p>
          <div className="mt-3">
            <Button variant="primary" onClick={() => { const patch = { taxDependents: best.taxDependents, taxChildren: best.taxChildren, taxRate: best.taxRate }; set(mode === 'standard' ? { monthlyOverrides: patchMonths(input, i, i, patch) } : patch) }}>
              내 상황이 맞아요, {i + 1}월에 적용
            </Button>
          </div>
        </Notice>
      ) : null}
    </div>
  )
}
