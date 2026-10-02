import { useState } from 'react'
import { compareWithActual, pct, suggestTaxSettings, won, SLIP_FIELDS, SLIP_LABEL, type ActualSlip, type CalcMode, type SalaryInput, type SalaryResult } from '../calc'
import { MoneyInput } from './fields'
import { Button } from './layout'

/** 실제 급여명세서 금액을 넣어 계산과 맞춰보는 도우미. 입력값은 저장하지 않는다 */
export function SlipMatch({ r, month, input, mode, set }: { r: SalaryResult; month: number; input: SalaryInput; mode: CalcMode; set: (p: Partial<SalaryInput>) => void }) {
  const [actual, setActual] = useState<Record<number, ActualSlip>>({})
  const cur = actual[month] ?? {}
  const diffs = compareWithActual(r, month, cur)
  const taxDiff = diffs.find((d) => d.field === 'incomeTax')
  const suggestions = taxDiff && taxDiff.diff !== 0 ? suggestTaxSettings(input, mode, month, taxDiff.actual) : []
  const best = suggestions[0]
  const canImprove = best && Math.abs(best.diff) < Math.abs(taxDiff?.diff ?? 0)

  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-ink-soft">
        나이스에서 받은 {month + 1}월 급여명세서의 금액을 아는 것만 넣어 보세요. 계산과 다른 항목을 바로 보여주고, 소득세가 다르면 맞는 설정을 찾아 드립니다. 넣은 금액은 저장되지 않습니다.
      </p>
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {SLIP_FIELDS.map((f) => (
          <MoneyInput key={f} label={`명세서 ${SLIP_LABEL[f]}`} value={cur[f] ?? 0} onChange={(v) => setActual((a) => ({ ...a, [month]: { ...a[month], [f]: v } }))} />
        ))}
      </div>
      {diffs.length ? (
        <ul className="tabular divide-y divide-line rounded-xl border border-line text-sm">
          {diffs.map((d) => {
            const ok = Math.abs(d.diff) < 10
            return (
              <li key={d.field} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                <span className="text-ink">{d.label}</span>
                <span className="text-right">
                  <span className="text-ink-soft">계산 {won(d.calc)} · 명세서 {won(d.actual)}</span>{' '}
                  <span className={`font-semibold ${ok ? 'text-good' : 'text-bad'}`}>{ok ? '일치' : `${d.diff > 0 ? '+' : '−'}${won(Math.abs(d.diff))}`}</span>
                </span>
              </li>
            )
          })}
        </ul>
      ) : null}
      {canImprove ? (
        <div className="rounded-xl bg-accent-soft p-4 text-sm">
          <p className="text-ink">
            소득세 공제가족을 <strong>{best.taxDependents}명</strong>, 징수 비율을 <strong>{pct(best.taxRate)}</strong>로 바꾸면 {month + 1}월 소득세가 {won(best.tax)}
            {best.diff === 0 ? '으로 명세서와 같아집니다.' : `(차이 ${won(Math.abs(best.diff))})이 됩니다.`}
          </p>
          <div className="mt-3">
            <Button variant="primary" onClick={() => set({ taxDependents: best.taxDependents, taxRate: best.taxRate })}>
              이 설정 적용
            </Button>
          </div>
        </div>
      ) : null}
      {Object.keys(cur).length ? (
        <button type="button" className="text-sm text-ink-soft underline underline-offset-4" onClick={() => setActual((a) => ({ ...a, [month]: {} }))}>
          {month + 1}월 입력 지우기
        </button>
      ) : null}
    </div>
  )
}
