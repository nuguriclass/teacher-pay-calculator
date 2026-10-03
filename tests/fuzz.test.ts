/**
 * 무작위 입력 검사 (시드 고정이라 매번 같은 입력).
 * 저장값·공유 링크가 망가져 들어와도 sanitize를 거치면 계산이 깨지지 않고, 기본 항등식이 늘 성립하는지 본다.
 */
import { describe, expect, it } from 'vitest'
import { calculate, DEDUCTION_ITEMS, PAY_ITEMS, type CalcMode } from '../src/calc'
import { sanitize } from '../src/ui/persist'

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

const KEYS = [
  'teacherType', 'grade', 'years', 'stepMonth', 'cert1Month', 'prevH2Months', 'bonusGrade', 'bonusMonth', 'bonusMonths',
  'seolMonth', 'chuseokMonth', 'homeroom', 'departmentHead', 'seniorTeacher', 'pensionDone', 'familyAllowance',
  'researchAllowance', 'mealAllowance', 'positionSupplement', 'specialAllowance', 'taxDependents', 'taxChildren', 'taxRate',
  'workStart', 'workEnd', 'attendance', 'overtimeHours', 'otherPay', 'otherAllowance1', 'otherAllowance2',
  'deductMutual', 'deductSchoolMeal', 'deductClub', 'deductOther',
]

function junk(r: () => number): unknown {
  const pick = Math.floor(r() * 10)
  const n = Math.floor(r() * 200) - 50
  switch (pick) {
    case 0: return null
    case 1: return 'x'
    case 2: return n
    case 3: return n * 100000
    case 4: return r() < 0.5
    case 5: return Array.from({ length: Math.floor(r() * 15) }, () => Math.floor(r() * 40) - 5)
    case 6: return `2026-${String(1 + Math.floor(r() * 12)).padStart(2, '0')}-${String(1 + Math.floor(r() * 28)).padStart(2, '0')}`
    case 7: return ['regular', 'fixedTerm', 'vicePrincipal', 'principal', 'S', 'A', 'B', 'special', 'practical'][Math.floor(r() * 9)]
    case 8: return r() * 3
    default: return undefined
  }
}

function check(input: ReturnType<typeof sanitize>, mode: CalcMode) {
  const res = calculate(input, mode)
  for (let i = 0; i < 12; i++) {
    const gross = PAY_ITEMS.reduce((a, item) => a + res.pay[item].months[i], 0)
    const ded = DEDUCTION_ITEMS.reduce((a, item) => a + res.deductions[item].months[i], 0)
    expect(Number.isFinite(res.netPay.months[i])).toBe(true)
    // 지급합계 = 항목 합(10원 미만 버림), 실수령 = 지급 − 공제
    expect(Math.abs(res.grossPay.months[i] - gross)).toBeLessThan(10)
    expect(Math.abs(res.totalDeductions.months[i] - ded)).toBeLessThan(0.5)
    expect(Math.abs(res.netPay.months[i] - (res.grossPay.months[i] - res.totalDeductions.months[i]))).toBeLessThan(0.5)
    for (const item of PAY_ITEMS) expect(res.pay[item].months[i]).toBeGreaterThanOrEqual(0)
    for (const item of DEDUCTION_ITEMS) expect(res.deductions[item].months[i]).toBeGreaterThanOrEqual(0)
  }
  expect(Math.abs(res.netPay.total - res.netPay.months.reduce((a, b) => a + b, 0))).toBeLessThan(0.5)
}

describe('무작위 입력 500건 × 두 계산 방식', () => {
  const r = rng(20261003)
  const inputs = Array.from({ length: 500 }, () => {
    const raw: Record<string, unknown> = {}
    for (const key of KEYS) if (r() < 0.6) raw[key] = junk(r)
    return sanitize(raw)
  })
  for (const mode of ['compat', 'standard'] as CalcMode[]) {
    it(mode, () => {
      inputs.forEach((input, k) => {
        try {
          check(input, mode)
        } catch (e) {
          throw new Error(`무작위 입력 #${k}: ${JSON.stringify(input)}\n${(e as Error).message}`)
        }
      })
    })
  }
})
