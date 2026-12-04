/** 화면의 '지금 호봉' 변환 등 순수 함수 검사 */
import { describe, expect, it } from 'vitest'
import { calculate, defaultInput, monthlyGrades, type SalaryInput } from '../src/calc'
import { attendanceForStart, janGradeFor, janYearsFor, reachableGrades, reanchor, rollToYear, setCurrentValues, yearsFor } from '../src/ui/util'
import { sanitize } from '../src/ui/persist'

const variants: Partial<SalaryInput>[] = [
  { stepMonth: 3 },
  { stepMonth: null },
  { stepMonth: 12 },
  { stepMonth: 3, cert1Month: 9 },
  { stepMonth: 9, cert1Month: 9 },
  { stepMonth: 2, grade: 50 },
  { stepMonth: 3, grade: 8 },
]

describe('지금 호봉 ↔ 1월 호봉 변환', () => {
  for (const v of variants) {
    for (const cur of [0, 2, 9, 11]) {
      it(`${JSON.stringify(v)} · ${cur + 1}월: 고른 호봉이 그대로 보인다`, () => {
        const input = { ...defaultInput(), ...v }
        for (const target of reachableGrades(input, cur)) {
          const g0 = janGradeFor(input, cur, target)
          expect(g0, `target ${target}`).not.toBeNull()
          expect(monthlyGrades({ ...input, grade: g0! })[cur]).toBe(target)
        }
      })
    }
  }
  it('재직년수도 고른 값이 그대로 보인다 (두 방식)', () => {
    for (const mode of ['compat', 'standard'] as const) {
      const input = { ...defaultInput(), stepMonth: 3 }
      for (const target of [1, 5, 10, 30]) {
        const y0 = janYearsFor(input, 9, target, mode)
        expect(y0).not.toBeNull()
        expect(yearsFor({ ...input, years: y0! }, mode)[9]).toBe(target)
      }
    }
  })
  it('승급월·1정 반영월을 바꿔도 지금 호봉은 그대로다', () => {
    const input = { ...defaultInput(), grade: 29, stepMonth: 3 }
    const before = monthlyGrades(input)[9]
    for (const patch of [{ stepMonth: null }, { stepMonth: 11 }, { cert1Month: 9 }, { cert1Month: 5 }] as Partial<SalaryInput>[]) {
      const next = { ...input, ...reanchor(input, patch, 9, 'compat') }
      expect(monthlyGrades(next)[9], JSON.stringify(patch)).toBe(before)
    }
  })
})

describe('3차 검토 반영: 실제 방식 세부', () => {
  const base = defaultInput(2026)
  it('자녀 차감은 2026년 3월부터 커진다', () => {
    const a = calculate({ ...base, taxDependents: 3, taxChildren: 1 }, 'standard')
    const b = calculate({ ...base, taxDependents: 3, taxChildren: 0 }, 'standard')
    expect(b.deductions.incomeTax.months[1] - a.deductions.incomeTax.months[1]).toBeLessThanOrEqual(12500)
    expect(b.deductions.incomeTax.months[9] - a.deductions.incomeTax.months[9]).toBeGreaterThan(12500)
  })
  it('기간제가 3일에 임용되면 그 달 국민연금·건강보험이 없다', () => {
    const r = calculate({ ...base, teacherType: 'fixedTerm', grade: 14, years: 3, workStart: '2026-03-03' }, 'standard')
    expect(r.deductions.pension.months[2]).toBe(0)
    expect(r.deductions.health.months[2]).toBe(0)
    expect(r.deductions.pension.months[3]).toBeGreaterThan(0)
  })
  it('기간제가 국민연금 대상이 아니면 0', () => {
    const r = calculate({ ...base, teacherType: 'fixedTerm', pensionDone: true }, 'standard')
    expect(r.deductions.pension.total).toBe(0)
  })
  it('지급월 원천징수 선택 시 추석 세금은 7월 정근수당 이후 기간으로 나눈다', () => {
    const r = calculate({ ...base, bonusTaxMethod: 'payment' }, 'standard')
    expect(r.pay.holidayBonus.months[8]).toBeGreaterThan(0)
    expect(r.deductions.incomeTax.months[8]).toBeGreaterThan(r.deductions.incomeTax.months[9])
  })
})

describe('지금 호봉·경력 입력 (올해 임용 등)', () => {
  const base = { ...defaultInput(2026), stepMonth: 3 }
  for (const mode of ['compat', 'standard'] as const) {
    it(`${mode}: 3월 승급 뒤 10월에 경력 0년을 넣으면 '올해는 오르지 않음'으로 맞춘다`, () => {
      const r = setCurrentValues(base, 9, mode, { years: 0 })!
      expect(r.stepCleared).toBe(true)
      const next = { ...base, ...r.patch }
      expect(yearsFor(next, mode)[9]).toBe(0)
      expect(monthlyGrades(next)[9]).toBe(monthlyGrades(base)[9])
    })
    it(`${mode}: 10월에 8호봉을 고를 수 있다`, () => {
      const r = setCurrentValues(base, 9, mode, { grade: 8 })!
      expect(r.stepCleared).toBe(true)
      expect(monthlyGrades({ ...base, ...r.patch })[9]).toBe(8)
    })
    it(`${mode}: 가능한 값은 승급월을 건드리지 않는다`, () => {
      const r = setCurrentValues(base, 9, mode, { grade: 25, years: 12 })!
      expect(r.stepCleared).toBe(false)
      const next = { ...base, ...r.patch }
      expect(next.stepMonth).toBe(3)
      expect(monthlyGrades(next)[9]).toBe(25)
      expect(yearsFor(next, mode)[9]).toBe(12)
    })
  }
})

describe('검토 6차 회귀 방지', () => {
  const base = defaultInput(2026)
  it('승급월·1정 반영월이 같은 달이어도 8호봉을 고를 수 있다 (둘 다 해제)', () => {
    const x = { ...base, grade: 9, stepMonth: 3, cert1Month: 3 }
    const r = setCurrentValues(x, 9, 'compat', { grade: 8 })!
    expect(r).not.toBeNull()
    expect(r.patch.cert1Month).toBeNull()
    expect(monthlyGrades({ ...x, ...r.patch })[9]).toBe(8)
  })
  it('발령일을 늦췄다가 되돌리면 출근일수가 돌아온다', () => {
    const late = { ...base, attendance: attendanceForStart(base, '2026-09-01'), workStart: '2026-09-01' }
    expect(late.attendance.slice(0, 9).every((a) => a === 0)).toBe(true)
    const back = attendanceForStart(late, '2026-03-02')
    expect(back.slice(3)).toEqual(base.attendance.slice(3))
    expect(attendanceForStart(base, '2025-12-15')).toEqual(base.attendance)
  })
  it('저장값의 연도를 지킨다 (데이터에 있는 연도면)', () => {
    expect(sanitize({ year: 2026, workStart: '2026-03-01' }).workStart).toBe('2026-03-01')
    expect(sanitize({ year: 1999 }).year).not.toBe(1999)
  })
  it('새해로 넘기면 1월 호봉 = 작년 12월 호봉, 재직 +1, 1정 해제', () => {
    const x = { ...base, grade: 20, years: 10, stepMonth: 3, cert1Month: 9 }
    const r = rollToYear(x, 2026)
    expect(r.grade).toBe(monthlyGrades(x)[11])
    expect(r.years).toBe(11)
    expect(r.cert1Month).toBeNull()
    expect(r.prevH2Months).toBe(6)
    expect(() => calculate(r)).not.toThrow()
  })
})

describe('승급 달 바꾸기가 보통 교사에게 막히지 않는다', () => {
  for (const mode of ['compat', 'standard'] as const) {
    for (const cur of [0, 5, 9, 11]) {
      it(`${mode} ${cur + 1}월 기준`, () => {
        const base = defaultInput(2026)
        const g = monthlyGrades(base)[cur]
        const y = yearsFor(base, mode)[cur]
        for (const m of [null, 2, 3, 4, 6, 9, 12]) {
          const next = { ...base, ...reanchor(base, { stepMonth: m }, cur, mode) }
          expect([m, monthlyGrades(next)[cur], yearsFor(next, mode)[cur]]).toEqual([m, g, y])
        }
      })
    }
  }
})
