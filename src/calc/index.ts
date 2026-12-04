/** 계산 엔진 공개 API. 화면은 여기서만 가져다 쓴다. */
import { calculateCompat, calculateStandard } from './compat'
import { DEDUCTION_ITEMS, PAY_ITEMS, type CalcMode, type SalaryInput, type SalaryResult } from './types'
import { DEFAULT_BONUS_MONTH } from './defaults'
import { MAX_GRADE } from './data'

export * from './types'
export { monthSettings, patchMonths, recurringDecember } from './monthly'
export { defaultInput, DEFAULT_BONUS_MONTH } from './defaults'
export { familyAllowance, familyRuleText, FAMILY_RATES, type FamilyComposition, type FamilyRates } from './family'
export { payLabel, deductionLabel, explainPay, explainDeduction, monthHighlights, TEACHER_TYPE_LABEL } from './explain'
export { won, num, man, pct, rate, gradeLabel } from './format'
export { AVAILABLE_YEARS, CURRENT_YEAR, MIN_GRADE, MAX_GRADE, getYearData, baseSalary, performanceBonus } from './data'
export { calculateCompat, calculateStandard }
export { presentValue, projectSalary, projectionRates, retirementDate, type ProjectionYear } from './project'
export { monthlyGrades, monthlyYears, monthlyYearsStandard, SPECIAL_CODE, specialAmount } from './compat'

export function calculate(input: SalaryInput, mode: CalcMode = 'compat'): SalaryResult {
  return mode === 'compat' ? calculateCompat(input) : calculateStandard(input)
}

export interface ItemDiff {
  kind: 'pay' | 'deduction'
  item: string
  a: number
  b: number
  diff: number
}

/** 두 결과의 연간 항목별 차이 (b − a), 차이가 있는 항목만 */
export function diffResults(a: SalaryResult, b: SalaryResult): ItemDiff[] {
  const out: ItemDiff[] = []
  for (const k of PAY_ITEMS) {
    const d = b.pay[k].total - a.pay[k].total
    if (Math.abs(d) >= 1) out.push({ kind: 'pay', item: k, a: a.pay[k].total, b: b.pay[k].total, diff: d })
  }
  for (const k of DEDUCTION_ITEMS) {
    const d = b.deductions[k].total - a.deductions[k].total
    if (Math.abs(d) >= 1) out.push({ kind: 'deduction', item: k, a: a.deductions[k].total, b: b.deductions[k].total, diff: d })
  }
  return out
}

export interface Scenario {
  id: string
  label: string
  apply: (x: SalaryInput) => SalaryInput | null
}

/** "이렇게 바뀌면" 비교에 쓰는 대표 시나리오. 현재 입력에 해당하지 않으면 null */
export const SCENARIOS: Scenario[] = [
  {
    id: 'homeroom',
    label: '담임을 맡으면',
    apply: (x) => (x.teacherType === 'regular' || x.teacherType === 'fixedTerm') && !x.homeroom ? { ...x, homeroom: true } : null,
  },
  {
    id: 'no-homeroom',
    label: '담임을 안 맡으면',
    apply: (x) => (x.teacherType === 'regular' || x.teacherType === 'fixedTerm') && x.homeroom ? { ...x, homeroom: false } : null,
  },
  {
    id: 'head',
    label: '부장을 맡으면',
    apply: (x) => (x.teacherType === 'regular' || x.teacherType === 'fixedTerm') && !x.departmentHead ? { ...x, departmentHead: true } : null,
  },
  {
    id: 'no-head',
    label: '부장을 안 맡으면',
    apply: (x) => (x.teacherType === 'regular' || x.teacherType === 'fixedTerm') && x.departmentHead ? { ...x, departmentHead: false } : null,
  },
  {
    id: 'bonus-S',
    label: '성과급 S등급이면',
    apply: (x) => (x.bonusGrade !== 'S' ? { ...x, bonusGrade: 'S', bonusMonth: x.bonusMonth ?? DEFAULT_BONUS_MONTH } : null),
  },
  {
    id: 'bonus-B',
    label: '성과급 B등급이면',
    apply: (x) => (x.bonusGrade !== 'B' ? { ...x, bonusGrade: 'B', bonusMonth: x.bonusMonth ?? DEFAULT_BONUS_MONTH } : null),
  },
  {
    id: 'next-grade',
    label: '호봉이 하나 높으면',
    apply: (x) => (x.grade < MAX_GRADE ? { ...x, grade: x.grade + 1 } : null),
  },
]

export interface ScenarioResult {
  id: string
  label: string
  annualNetDiff: number
  monthlyAvgDiff: number
}

export function runScenarios(input: SalaryInput, mode: CalcMode): ScenarioResult[] {
  const base = calculate(input, mode)
  const out: ScenarioResult[] = []
  for (const s of SCENARIOS) {
    const next = s.apply(input)
    if (!next) continue
    const r = calculate(next, mode)
    out.push({
      id: s.id,
      label: s.label,
      annualNetDiff: r.netPay.total - base.netPay.total,
      monthlyAvgDiff: r.averageNetPay - base.averageNetPay,
    })
  }
  return out
}

export { compareWithActual, slipLabel, slipValue, suggestTaxSettings, SLIP_FIELDS, SLIP_LABEL, type ActualSlip, type SlipField, type SlipDiff, type TaxSuggestion } from './match'
