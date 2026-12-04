/**
 * 실제 급여명세서와 맞춰보기.
 * 사용자가 명세서 금액 몇 개를 넣으면 차이를 보여주고, 소득세 차이는 공제가족 수·징수율 조합으로 맞춰 본다.
 */
import { calculateCompat, calculateStandard } from './compat'
import { getYearData } from './data'
import type { CalcMode, SalaryInput, SalaryResult } from './types'
import { monthSettings, patchMonths } from './monthly'

export const SLIP_FIELDS = ['gross', 'incomeTax', 'localTax', 'pension', 'health', 'longTermCare', 'net'] as const
export type SlipField = (typeof SLIP_FIELDS)[number]
export type ActualSlip = Partial<Record<SlipField, number>>

export const SLIP_LABEL: Record<SlipField, string> = {
  gross: '지급 합계',
  incomeTax: '소득세',
  localTax: '지방소득세',
  pension: '일반기여금(연금)',
  health: '건강보험',
  longTermCare: '노인장기요양보험',
  net: '실수령액',
}

export function slipValue(r: SalaryResult, field: SlipField, i: number): number {
  switch (field) {
    case 'gross':
      return r.grossPay.months[i]
    case 'incomeTax':
      return r.deductions.incomeTax.months[i]
    case 'pension':
      return r.deductions.pension.months[i]
    case 'health':
      return r.deductions.health.months[i]
    case 'localTax': return r.deductions.localTax.months[i]
    case 'longTermCare': return r.deductions.longTermCare.months[i]
    case 'net':
      return r.netPay.months[i]
  }
}

export interface SlipDiff {
  field: SlipField
  label: string
  calc: number
  actual: number
  diff: number
}

export function slipLabel(f: SlipField, r: SalaryResult): string {
  return f === 'pension' && r.input.teacherType === 'fixedTerm' ? '국민연금' : SLIP_LABEL[f]
}

export function compareWithActual(r: SalaryResult, i: number, actual: ActualSlip): SlipDiff[] {
  return SLIP_FIELDS.filter((f) => typeof actual[f] === 'number' && Number.isFinite(actual[f])).map((f) => {
    const calc = slipValue(r, f, i)
    const a = actual[f] as number
    return { field: f, label: slipLabel(f, r), calc, actual: a, diff: calc - a }
  })
}

export interface TaxSuggestion {
  taxDependents: number
  taxChildren: number
  taxRate: number
  tax: number
  diff: number
}

/** 그 달 소득세가 명세서와 가장 가까워지는 공제가족 수(1~11) × 징수율(80/100/120%) 조합 상위 3개 */
export function suggestTaxSettings(input: SalaryInput, mode: CalcMode, i: number, actualTax: number): TaxSuggestion[] {
  const out: TaxSuggestion[] = []
  if (mode === 'standard' && input.monthlyOverrides?.[i]?.incomeTax !== undefined) return out
  const settings = mode === 'standard' ? monthSettings(input, i) : input
  // 현실적인 범위만: 공제가족 −1~+2명, 8~20세 자녀 0~3명(공제가족 수를 넘지 않게), 징수율 3가지
  for (let dep = Math.max(1, settings.taxDependents - 1); dep <= Math.min(mode === 'standard' ? 20 : 11, settings.taxDependents + 2); dep++) {
    for (let kids = 0; kids <= Math.min(3, dep - 1); kids++) {
      for (const rate of [1, ...getYearData(input.year).income_tax.collection_rate_options.filter((v) => v !== 1)]) {
        const patch = { taxDependents: dep, taxChildren: kids, taxRate: rate }
        const x = mode === 'standard' ? { ...input, monthlyOverrides: patchMonths(input, i, i, patch) } : { ...input, ...patch }
        const r = mode === 'compat' ? calculateCompat(x) : calculateStandard(x)
        const tax = r.deductions.incomeTax.months[i]
        out.push({ taxDependents: dep, taxChildren: kids, taxRate: rate, tax, diff: tax - actualTax })
      }
    }
  }
  // 차이가 작은 순. 징수율 80·120%는 따로 신청해야 하는 드문 경우라 5,000원 차이만큼 덜 선호한다
  const score = (x: TaxSuggestion) => Math.abs(x.diff) + (x.taxRate === 1 ? 0 : 5000)
  const dist = (x: TaxSuggestion) => Math.abs(x.taxDependents - settings.taxDependents) + Math.abs(x.taxChildren - settings.taxChildren)
  out.sort((a, b) => score(a) - score(b) || dist(a) - dist(b))
  return out.slice(0, 3)
}
