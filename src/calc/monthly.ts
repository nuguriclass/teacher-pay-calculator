import type { MonthlyOverride, SalaryInput } from './types'

export function monthSettings(input: SalaryInput, i: number): SalaryInput {
  const m = input.monthlyOverrides?.[i]
  if (!m) return input
  return { ...input,
    taxDependents: m.taxDependents ?? input.taxDependents,
    taxChildren: Math.min(m.taxChildren ?? input.taxChildren, (m.taxDependents ?? input.taxDependents) - 1),
    childcareChildren: m.childcareChildren ?? input.childcareChildren,
    taxRate: m.taxRate ?? input.taxRate,
  }
}

/** 부분 변경: 다른 달과 같은 달의 다른 항목을 보존한다. undefined는 그 칸을 자동 계산으로 복원 */
export function patchMonths(input: SalaryInput, from: number, to: number, patch: MonthlyOverride): MonthlyOverride[] {
  return Array.from({ length: 12 }, (_, i) => {
    const m = { ...input.monthlyOverrides?.[i] }
    if (i >= from && i <= to) {
      for (const key of Object.keys(patch) as (keyof MonthlyOverride)[]) {
        if (patch[key] === undefined) delete m[key]
        else m[key] = patch[key]
      }
    }
    return m
  })
}

/** 다음 해에는 12월의 계속 적용 조건만 넘기고 고지액·세액·일회성 정산은 반복하지 않는다. */
export function recurringDecember(input: SalaryInput): Partial<SalaryInput> {
  const dec = input.monthlyOverrides?.[11] ?? {}
  const keys = ['familyAllowance', 'taxDependents', 'taxChildren', 'childcareChildren', 'taxRate', 'deductMutual', 'deductSchoolMeal', 'deductClub', 'deductOther'] as const
  const out: Partial<SalaryInput> = {}
  for (const key of keys) if (dec[key] !== undefined) out[key] = dec[key]
  return { ...out, monthlyOverrides: undefined, pensionMonthlyIncome: null, healthMonthlyWage: null, annualTaxableBonus: null }
}
