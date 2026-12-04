import { describe, expect, it } from 'vitest'
import { calculateCompat, calculateStandard, compareWithActual, defaultInput, getYearData, patchMonths, projectSalary, recurringDecember, type SalaryInput } from '../src/calc'
import { standardSimplifiedTax } from '../src/calc/data'
import { decodeShare, encodeShare, sanitize } from '../src/ui/persist'
import { nearestWorkedMonth, rollToYear } from '../src/ui/util'

const base = { ...defaultInput(), grade: 15, years: 5, bonusGrade: null, bonusMonth: null } satisfies SalaryInput
const d = getYearData(base.year)
const down10 = (n: number) => Math.floor(n / 10) * 10

describe('월별 가족 조건과 공제', () => {
  it('5월 가족 변경은 그 이전 달과 다른 항목을 보존한다', () => {
    const monthlyOverrides = patchMonths(base, 4, 11, { taxDependents: 2, familyAllowance: 40000 })
    const before = calculateStandard(base), after = calculateStandard({ ...base, monthlyOverrides })
    expect(after.grossPay.months.slice(0, 4)).toEqual(before.grossPay.months.slice(0, 4))
    expect(after.pay.family.months).toEqual([0, 0, 0, 0, ...Array(8).fill(40000)])
    expect(after.deductions.incomeTax.months[4]).toBeLessThan(before.deductions.incomeTax.months[4])
    expect(calculateCompat({ ...base, monthlyOverrides }).netPay).toEqual(calculateCompat(base).netPay)
  })
  it('6월 정액분은 11일 / 15이며 두 배 하지 않는다', () => {
    const x = { ...base, attendance: Array(12).fill(11) }
    const r = calculateStandard(x)
    expect(r.pay.overtimeFixed.months[5]).toBe(r.pay.overtimeFixed.months[4])
    expect(calculateCompat(x).pay.overtimeFixed.months[5]).toBeGreaterThan(r.pay.overtimeFixed.months[5] * 1.9)
  })
  it('확정 0원, 건강보험 우선순위와 음수 환급', () => {
    const x = { ...base, monthlyOverrides: patchMonths(base, 3, 3, { pension: 0, health: 100000, incomeTax: 0, healthAdjustment: -20000, localTaxAdjustment: -1000 }) }
    const r = calculateStandard(x)
    expect(r.deductions.pension.months[3]).toBe(0)
    expect(r.deductions.incomeTax.months[3]).toBe(0)
    expect(r.deductions.localTax.months[3]).toBe(0)
    expect(r.deductions.longTermCare.months[3]).toBe(13140)
    expect(r.deductions.healthAdjustment.months[3]).toBe(-20000)
    const noRefund = calculateStandard({ ...x, monthlyOverrides: patchMonths(x, 3, 3, { healthAdjustment: 0, localTaxAdjustment: 0 }) })
    expect(r.netPay.months[3] - noRefund.netPay.months[3]).toBe(21000)
    expect(compareWithActual(r, 3, { incomeTax: 0, localTax: 0 })).toHaveLength(2)
  })
  it('고지 기준액을 사용하며, 월별 고지액은 이를 우선한다', () => {
    const x = { ...base, pensionMonthlyIncome: 4000000, healthMonthlyWage: 5000000 }
    const r = calculateStandard(x)
    expect(r.deductions.pension.months[5]).toBe(360000)
    expect(r.deductions.health.months[5]).toBe(179750)
    const p = calculateStandard({ ...x, monthlyOverrides: patchMonths(x, 5, 5, { health: 123450, longTermCare: 15670, pension: 345670 }) })
    expect(p.deductions.pension.months[5]).toBe(345670)
    expect(p.deductions.health.months[5]).toBe(123450)
    expect(p.deductions.longTermCare.months[5]).toBe(15670)
  })
  it('퇴직 이후에도 입력된 정산만 반영한다', () => {
    const r = calculateStandard({ ...base, workEnd: '2026-03-31', monthlyOverrides: patchMonths(base, 3, 3, { healthAdjustment: -20000 }) })
    expect(r.grossPay.months[3]).toBe(0)
    expect(r.netPay.months[3]).toBe(20000)
    expect(nearestWorkedMonth(r, 3)).toBe(3)
  })
})

describe('간이세액표 공식 경계와 상여 방식', () => {
  it('공식 2026 별표 대표 행과 가족 11명 초과', () => {
    expect(standardSimplifiedTax(d, 3500000, 1)).toBe(127220)
    expect(standardSimplifiedTax(d, 3440000, 2)).toBe(94880)
    expect(standardSimplifiedTax(d, 3440000, 12)).toBe(6060)
    expect(standardSimplifiedTax(d, 100, 1)).toBe(0)
  })
  for (const [x, extra] of [[10000000, 0], [10000001, 25000 + 0.98 * 0.35], [14000000, 1397000], [28000000, 6610600], [30000000, 7394600], [45000000, 13394600], [87000000, 31034600], [88000000, 31484600]]) {
    it(`고액 과세급여 ${x}`, () => expect(standardSimplifiedTax(d, x, 1)).toBeCloseTo(1507400 + extra, 5))
  }
  for (const taxRate of [0.8, 1, 1.2]) {
    it(`매월 분할 특례와 ${taxRate * 100}%`, () => {
      const x = { ...base, taxRate, bonusTaxMethod: 'monthly' as const, annualTaxableBonus: 2400000 }
      const r = calculateStandard(x)
      const regular = r.grossPay.months[4] - 220000
      expect(r.taxBase[4]).toBe(regular + 200000)
      expect(r.deductions.incomeTax.months[4]).toBe(down10(standardSimplifiedTax(d, regular + 200000, 1) * taxRate))
      expect(r.grossPay).toEqual(calculateStandard(base).grossPay)
    })
  }
  it('상여 기간 중 징수율 변경은 각 월 실제 기납부세액을 사용한다', () => {
    const input = { ...base, bonusTaxMethod: 'payment' as const, monthlyOverrides: patchMonths(base, 4, 11, { taxRate: 1.2 }) }
    const r = calculateStandard(input)
    const regular = [2, 3, 4, 5, 6].map(i => r.grossPay.months[i] - r.pay.longevity.months[i] - 220000)
    const paid = [2, 3, 4, 5].reduce((s, i) => s + r.deductions.incomeTax.months[i], 0)
    const total = regular.reduce((s, v) => s + v, r.pay.longevity.months[6])
    const expected = Math.max(down10(standardSimplifiedTax(d, regular[4], 1) * 1.2), down10(standardSimplifiedTax(d, total / 5, 1) * 5 * 1.2 - paid))
    expect(r.deductions.incomeTax.months[6]).toBe(expected)
  })
  it('나이스는 기지급 상여만 12분의 1씩 더하고 미래 상여를 앞당기지 않는다', () => {
    const input = { ...base, bonusGrade: 'A' as const, bonusMonth: 4, performanceTaxNextMonth: true }
    const r = calculateStandard(input)
    const januaryRegular = r.grossPay.months[0] - r.pay.longevity.months[0] - 220000
    expect(r.taxBase[0]).toBe(januaryRegular + r.pay.longevity.months[0] / 12)
    const aprilRegular = r.grossPay.months[3] - r.pay.performanceBonus.months[3] - 220000
    expect(r.taxBase[3]).toBeCloseTo(aprilRegular + (r.pay.longevity.months[0] + r.pay.holidayBonus.months[1]) / 12)
    const mayRegular = r.grossPay.months[4] - 220000
    expect(r.taxBase[4]).toBeCloseTo(mayRegular + (r.pay.longevity.months[0] + r.pay.holidayBonus.months[1] + r.pay.performanceBonus.months[3]) / 12)
    const confirmed = calculateStandard({ ...input, monthlyOverrides: patchMonths(input, 3, 3, { neisBonusCumulative: 3600000 }) })
    expect(confirmed.taxBase[3]).toBe(aprilRegular + 300000)
    expect(confirmed.taxBase[4]).toBe(mayRegular + (3600000 + r.pay.performanceBonus.months[3]) / 12)
  })
})

describe('저장 호환과 다음 해', () => {
  it('기존 입력은 유지되고 월별 입력·음수 정산·0원이 공유 왕복한다', () => {
    expect(sanitize(base)).toEqual(base)
    const input = { ...base, pensionMonthlyIncome: 4321000, healthMonthlyWage: null, bonusTaxMethod: 'monthly' as const, annualTaxableBonus: 3000000, monthlyOverrides: patchMonths(base, 4, 5, { incomeTax: 0, healthAdjustment: -12340, taxDependents: 2 }) }
    expect(decodeShare(encodeShare({ input, mode: 'standard' }))?.input).toEqual(input)
  })
  it('오염된 월별 값과 알 수 없는 키를 제거한다', () => {
    const monthlyOverrides = Array.from({ length: 12 }, () => ({ health: NaN, taxDependents: 100, incomeTax: -10, healthAdjustment: -Infinity, injected: 1, taxRate: 10 }))
    expect(sanitize({ monthlyOverrides }).monthlyOverrides?.[0]).toEqual({ taxDependents: 20, incomeTax: 0 })
    expect(sanitize({ monthlyOverrides: [{}] }).monthlyOverrides).toBeUndefined()
  })
  it('다음 해·미래 전망에 일회성 고지액·정산이 반복되지 않는다', () => {
    const input = { ...base, monthlyOverrides: patchMonths(base, 11, 11, { familyAllowance: 40000, taxDependents: 2, health: 100000, incomeTaxAdjustment: -300000, deductMutual: 40000 }) }
    expect(recurringDecember(input)).toMatchObject({ familyAllowance: 40000, taxDependents: 2, deductMutual: 40000, monthlyOverrides: undefined })
    // 현재 설치된 연도 데이터로 이월 변환을 검증한다 (2027 기준표는 아직 없음).
    expect(rollToYear(input, 2026).monthlyOverrides).toBeUndefined()
    const p = projectSalary(input, d, [0, 0], undefined, 0)[1]
    expect(p.result.deductions.incomeTaxAdjustment.total).toBe(0)
    expect(p.input.familyAllowance).toBe(40000)
    expect(p.input.taxDependents).toBe(2)
  })
})
