import { describe, expect, it } from 'vitest'
import { calculate, CURRENT_YEAR, defaultInput, getYearData, MAX_GRADE, projectSalary, presentValue, projectionRates, retirementDate, type TeacherType } from '../src/calc'
import { baseSalary } from '../src/calc/data'

const d = getYearData(CURRENT_YEAR)

describe('n년 뒤 월급', () => {
  it('기본 인상률: 다음 해는 데이터의 연도별 값, 그 뒤는 기본값. 화면에서 바꾼 값이 우선', () => {
    const r = projectionRates(d, 3)
    expect(r[0]).toBe(d.projection?.raise_rates[String(CURRENT_YEAR + 1)] ?? d.projection?.default_rate)
    expect(r[2]).toBe(d.projection?.default_rate)
    expect(projectionRates(d, 3, { first: 0.02, after: 0.01 })).toEqual([0.02, 0.01, 0.01])
  })
  it('해마다 호봉 +1·재직년수 +1, 봉급표는 인상률만큼', () => {
    const input = { ...defaultInput(), stepMonth: 3 }
    const rates = projectionRates(d, 3)
    const p = projectSalary(input, d, rates)
    expect(p.map((x) => x.year)).toEqual([CURRENT_YEAR + 1, CURRENT_YEAR + 2, CURRENT_YEAR + 3])
    expect(p[0].input.grade).toBe(input.grade + 1)
    expect(p[0].input.years).toBe(input.years + 1)
    expect(p[1].input.grade).toBe(input.grade + 2)
    // 1월 본봉 = 올해 봉급표 × (1+인상률), 100원 단위
    const expected = Math.round((baseSalary(d, p[0].input.grade) * (1 + rates[0])) / 100) * 100
    expect(p[0].result.pay.base.months[0]).toBe(expected)
  })
  it('정교사 연간 실수령은 해마다 늘고, 모든 직위에서 오류 없이 계산된다', () => {
    const types: TeacherType[] = ['regular', 'fixedTerm', 'vicePrincipal', 'principal']
    for (const teacherType of types)
      for (const grade of [9, 20, 35, 48]) {
        const input = { ...defaultInput(), teacherType, grade, years: Math.max(0, grade - 9) }
        const p = projectSalary(input, d, projectionRates(d, 10))
        expect(p).toHaveLength(10)
        for (const y of p) {
          expect(Number.isFinite(y.result.netPay.total)).toBe(true)
          expect(y.result.netPay.total).toBeGreaterThan(0)
        }
        if (teacherType === 'regular') {
          const base = calculate(input, 'standard').netPay.total
          expect(p[0].result.netPay.total).toBeGreaterThan(base)
          for (let k = 1; k < p.length; k++) expect(p[k].result.netPay.total).toBeGreaterThan(p[k - 1].result.netPay.total * 0.99)
        }
      }
  })
  it('인상률 0%면 봉급표는 그대로이고 호봉 승급만큼만 오른다', () => {
    const input = { ...defaultInput(), stepMonth: 3 }
    const p = projectSalary(input, d, [0, 0])
    expect(p[0].result.pay.base.months[0]).toBe(baseSalary(d, input.grade + 1))
  })
})

describe('n년 뒤 성과상여금', () => {
  it('내년 성과급 = 올해 금액 × 올해/작년 기준호봉 본봉 비율', () => {
    const input = { ...defaultInput(), bonusGrade: 'A' as const, bonusMonth: 4 }
    const now = calculate(input, 'standard').pay.performanceBonus.total
    const p = projectSalary(input, d, [0.039])
    const t = d.performance_bonus.regular_teacher
    const lift = baseSalary(d, t.ref_grade) / baseSalary(d, t.ref_grade, 'prev')
    expect(Math.abs(p[0].result.pay.performanceBonus.total - now * lift)).toBeLessThan(20)
  })
})

describe('정년까지', () => {
  it('정년퇴직일: 3~8월생은 그해 8월 31일, 9~12월생은 다음 해 2월 말, 1~2월생은 그해 2월 말', () => {
    expect(retirementDate(1980, 5)).toBe('2042-08-31')
    expect(retirementDate(1980, 3)).toBe('2042-08-31')
    expect(retirementDate(1980, 9)).toBe('2043-02-28')
    expect(retirementDate(1981, 11)).toBe('2044-02-29')
    expect(retirementDate(1980, 2)).toBe('2042-02-28')
  })
  it('정년 해는 퇴직일까지만 근무하고 거기서 멈춘다(최대 40년 이상도 오류 없음)', () => {
    const end = retirementDate(2000, 6)
    const years = Number(end.slice(0, 4)) - d.year
    const input = { ...defaultInput(), grade: 9, years: 0 }
    const p = projectSalary(input, d, projectionRates(d, years + 5), end)
    expect(p).toHaveLength(years)
    const last = p[p.length - 1]
    expect(last.input.workEnd).toBe(end)
    expect(last.result.pay.base.months.slice(8).every((v) => v === 0)).toBe(true)
    expect(last.result.pay.base.months[7]).toBeGreaterThan(0)
    for (const y of p) expect(Number.isFinite(y.result.netPay.total)).toBe(true)
    expect(Math.max(...p.map((y) => y.input.grade))).toBeLessThanOrEqual(MAX_GRADE)
  })
  it('지금 돈 가치 = 금액 ÷ (1+물가)^햇수', () => {
    expect(presentValue(1_000_000, 0, 0.02)).toBe(1_000_000)
    expect(presentValue(1_040_400, 2, 0.02)).toBe(1_000_000)
  })
})

describe('정액 수당 인상', () => {
  it('정액 수당은 매년 수당 인상률(기본 1.5%)로 오르고 1,000원 단위로 반올림', () => {
    const input = { ...defaultInput(), homeroom: true }
    const p = projectSalary(input, d, projectionRates(d, 10))
    const af = (k: number) => (1 + d.projection!.allowance_rate) ** k
    expect(d.projection!.allowance_rate).toBe(0.015)
    expect(p[0].result.pay.teaching.months[5]).toBe(Math.round((d.allowances.teaching * af(1)) / 1000) * 1000)
    expect(p[9].result.pay.teaching.months[5]).toBe(Math.round((d.allowances.teaching * af(10)) / 1000) * 1000)
    expect(p[9].result.pay.meal.months[5]).toBe(Math.round((input.mealAllowance * af(10)) / 1000) * 1000)
  })
  it('수당 인상률 0%면 수당은 올해와 같다', () => {
    const input = { ...defaultInput(), homeroom: true }
    const now = calculate(input, 'standard')
    const p = projectSalary(input, d, projectionRates(d, 3), undefined, 0)
    expect(p[2].result.pay.teaching.months[5]).toBe(now.pay.teaching.months[5])
    expect(p[2].result.pay.meal.months[5]).toBe(now.pay.meal.months[5])
  })
})
