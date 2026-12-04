/**
 * 엑셀 정답지가 없는 영역의 무결성 검사.
 * 모든 호봉 × 직위 × 두 계산 방식에서 NaN·음수 없이 계산되고, 상식적인 관계가 성립하는지 본다.
 */
import { describe, expect, it } from 'vitest'
import { calculate, CURRENT_YEAR, defaultInput, deductionLabel, explainDeduction, explainPay, familyAllowance, payLabel, runScenarios, DEDUCTION_ITEMS, PAY_ITEMS, type CalcMode, type SalaryInput, type TeacherType } from '../src/calc'
import { decodeShare, encodeShare, sanitize } from '../src/ui/persist'
import { AVAILABLE_YEARS, getYearData, missingPaths, overtimeUnitFormula, withRaiseRate } from '../src/calc/data'
import { SITE } from '../src/ui/site'
import fixtures from '../src/verify/excel_fixtures.json'
import randomFixtures from './fixtures/excel_random.json'
import officialTaxCsv from './fixtures/simplified_table_2026-02-27.csv?raw'

const TYPES: TeacherType[] = ['regular', 'fixedTerm', 'vicePrincipal', 'principal']
const MODES: CalcMode[] = ['compat', 'standard']

function allFinite(r: ReturnType<typeof calculate>): boolean {
  const rows = [...PAY_ITEMS.map((k) => r.pay[k]), ...DEDUCTION_ITEMS.map((k) => r.deductions[k]), r.grossPay, r.totalDeductions, r.netPay]
  return rows.every((x) => x.months.every(Number.isFinite) && Number.isFinite(x.total)) && Number.isFinite(r.averageNetPay)
}

describe('전 호봉 × 직위 × 계산 방식 무결성', () => {
  for (const mode of MODES) {
    for (const t of TYPES) {
      it(`${mode} ${t}: 8~50호봉 모두 유한값, 지급≥0, 실수령<지급`, () => {
        for (let g = 8; g <= 50; g++) {
          const input: SalaryInput = { ...defaultInput(), teacherType: t, grade: g, years: Math.max(0, g - 9) }
          const r = calculate(input, mode)
          expect(allFinite(r), `${g}호봉`).toBe(true)
          for (const k of PAY_ITEMS) expect(Math.min(...r.pay[k].months), `${g}호봉 ${k}`).toBeGreaterThanOrEqual(0)
          for (let i = 0; i < 12; i++) expect(r.netPay.months[i]).toBeLessThanOrEqual(r.grossPay.months[i])
          expect(r.netPay.total).toBeGreaterThan(0)
        }
      })
    }
  }

  it('호봉이 오르면 연간 지급액이 줄지 않는다 (정교사)', () => {
    for (const mode of MODES) {
      let prev = 0
      for (let g = 8; g <= 50; g++) {
        const r = calculate({ ...defaultInput(), grade: g }, mode)
        expect(r.grossPay.total, `${mode} ${g}호봉`).toBeGreaterThanOrEqual(prev)
        prev = r.grossPay.total
      }
    }
  })
})

describe('월별 실제 방식은 엑셀 특이점을 고친다', () => {
  const base = defaultInput(2026)
  it('초과근무 시간 수가 지급액에 더해지지 않는다', () => {
    const r = calculate({ ...base, overtimeHours: Array(12).fill(20) }, 'standard')
    expect(r.pay.overtimeHoursRaw.total).toBe(0)
    const c = calculate({ ...base, overtimeHours: Array(12).fill(20) }, 'compat')
    expect(c.pay.overtimeHoursRaw.total).toBe(220)
  })
  it('2월 보전·직책수당과 2월 초과근무수당이 계산된다', () => {
    const x = { ...base, positionSupplement: 30000, overtimeHours: Array(12).fill(10) }
    const s = calculate(x, 'standard')
    const c = calculate(x, 'compat')
    expect(s.pay.positionSupplement.months[1]).toBe(30000)
    expect(c.pay.positionSupplement.months[1]).toBe(0)
    expect(s.pay.overtime.months[1]).toBeGreaterThan(0)
    expect(c.pay.overtime.months[1]).toBe(0)
  })
  it('근무 종료일이 1일이면 그 달은 하루만 근무한 것으로 본다', () => {
    const x = { ...base, workEnd: '2026-08-01' }
    expect(calculate(x, 'standard').workDays[7]).toBe(1)
    expect(calculate(x, 'compat').workDays[7]).toBe(31)
  })
  it('시작일과 종료일이 같은 달이면 그 사이만 근무로 센다', () => {
    const x = { ...base, workStart: '2026-03-10', workEnd: '2026-03-20' }
    expect(calculate(x, 'standard').workDays[2]).toBe(11)
  })
  it('설이 7월 이후여도 명절휴가비가 나온다', () => {
    const x = { ...base, seolMonth: 1, chuseokMonth: 9 }
    const s = calculate(x, 'standard')
    expect(s.pay.holidayBonus.months[0]).toBeGreaterThan(0)
    expect(s.pay.holidayBonus.months[8]).toBeGreaterThan(0)
  })
  it('건강보험은 과세급여 평균 × 3.595% 근처다', () => {
    const s = calculate(base, 'standard')
    const worked = s.grossPay.months.filter((_, i) => s.pay.base.months[i] > 0)
    const avgGross = worked.reduce((a, b) => a + b, 0) / worked.length
    const h = s.deductions.health.months[5]
    expect(h).toBeGreaterThan(avgGross * 0.03595 * 0.9)
    expect(h).toBeLessThanOrEqual(avgGross * 0.03595)
  })
  it('소득세는 그 달 지급액이 많을수록 많다', () => {
    const s = calculate(base, 'standard')
    const i = s.grossPay.months.indexOf(Math.max(...s.grossPay.months))
    const j = s.grossPay.months.indexOf(Math.min(...s.grossPay.months.filter((v) => v > 0)))
    expect(s.deductions.incomeTax.months[i]).toBeGreaterThan(s.deductions.incomeTax.months[j])
  })
})

describe('가족수당 도우미', () => {
  it('인사혁신처 금액표대로 더한다', () => {
    expect(familyAllowance({ spouse: false, children: 0, others: 0 })).toBe(0)
    expect(familyAllowance({ spouse: true, children: 0, others: 0 })).toBe(40000)
    expect(familyAllowance({ spouse: true, children: 2, others: 0 })).toBe(40000 + 50000 + 80000)
    expect(familyAllowance({ spouse: true, children: 4, others: 1 })).toBe(40000 + 50000 + 80000 + 2 * 120000 + 20000)
    // 자녀 외 부양가족은 배우자 포함 4명까지
    expect(familyAllowance({ spouse: true, children: 0, others: 6 })).toBe(40000 + 3 * 20000)
  })
})

describe('공유 링크·저장값 복원', () => {
  it('인코딩 → 디코딩이 같은 입력을 돌려준다', () => {
    const input: SalaryInput = { ...defaultInput(), grade: 33, years: 21, departmentHead: true, overtimeHours: [0, 0, 5, 0, 0, 0, 0, 0, 0, 0, 0, 12] }
    const back = decodeShare(encodeShare({ input, mode: 'standard' }))
    expect(back?.input).toEqual(input)
    expect(back?.mode).toBe('standard')
  })
  it('망가진 값은 안전한 기본값으로 고친다', () => {
    const r = sanitize({ grade: 999, years: -3, taxRate: 7, teacherType: 'hacker', attendance: [1, 2], workStart: 'x' })
    expect(r.grade).toBe(50)
    expect(r.years).toBe(0)
    expect(r.taxRate).toBe(1)
    expect(r.teacherType).toBe('regular')
    expect(r.attendance).toHaveLength(12)
    expect(r.workStart).toBe(`${CURRENT_YEAR}-01-01`)
  })
  it('모든 입력 칸이 저장·공유 후에도 그대로 돌아온다 (새 입력을 추가하면 여기에도 넣을 것)', () => {
    const y = CURRENT_YEAR
    const all: SalaryInput = {
      year: y, teacherType: 'fixedTerm', grade: 27, years: 17, stepMonth: 9, cert1Month: 5, prevH2Months: 4,
      bonusGrade: 'S', bonusMonth: 6, bonusMonths: 7, seolMonth: 1, chuseokMonth: 10, homeroom: false, departmentHead: true,
      seniorTeacher: true, pensionDone: true, familyAllowance: 130000, researchAllowance: 70000, mealAllowance: 150000,
      positionSupplement: 25000, specialAllowance: 'librarian', taxDependents: 5, taxChildren: 2, childcareChildren: 1, taxRate: 0.8,
      workStart: `${y}-02-03`, workEnd: `${y}-11-27`, attendance: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
      overtimeHours: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], otherPay: [0, 0, 10000, 0, 0, 0, 0, 0, 0, 0, 0, 20000],
      otherAllowance1: 11000, otherAllowance2: 22000, deductMutual: 33000, deductSchoolMeal: 44000, deductClub: 5000, deductOther: 6000,
      raiseRate: 0.05,
    }
    // 입력 항목이 새로 생기면 이 줄이 실패한다 → 위 객체와 persist.ts sanitize()에 새 항목을 넣는다
    expect(Object.keys(all).sort()).toEqual(Object.keys(defaultInput()).sort())
    const def = defaultInput() as unknown as Record<string, unknown>
    const changed = Object.entries(all).filter(([k, v]) => k !== 'year' && JSON.stringify(v) === JSON.stringify(def[k])).map(([k]) => k)
    expect(changed).toEqual([])
    expect(decodeShare(encodeShare({ input: all, mode: 'compat' }))?.input).toEqual(all)
    expect(sanitize(JSON.parse(JSON.stringify(all)))).toEqual(all)
  })
  it('알 수 없는 코드는 null', () => {
    expect(decodeShare('!!!')).toBeNull()
  })
})

describe('시나리오', () => {
  it('담임을 그만두면 실수령이 줄고, 부장을 맡으면 는다', () => {
    const rows = runScenarios(defaultInput(), 'compat')
    expect(rows.find((r) => r.id === 'no-homeroom')!.annualNetDiff).toBeLessThan(0)
    expect(rows.find((r) => r.id === 'head')!.annualNetDiff).toBeGreaterThan(0)
  })
})

describe('입력 점검 안내', () => {
  it('날짜 순서·연도 밖·같은 달 승급 등을 알려준다', () => {
    const codes = (x: Partial<SalaryInput>) => calculate({ ...defaultInput(2026), ...x }).warnings.map((w) => w.code)
    expect(codes({})).toEqual([])
    expect(codes({ workStart: '2026-09-01', workEnd: '2026-03-01' })).toContain('date-order')
    expect(codes({ workEnd: '2027-02-28' })).toContain('date-year')
    expect(codes({ stepMonth: 3, cert1Month: 3 })).toContain('step-cert1')
    expect(codes({ bonusMonth: null })).toContain('bonus-month')
    expect(codes({ workStart: '2026-03-02', bonusMonth: 4 })).toContain('bonus-midyear')
    expect(codes({ workStart: '2026-09-01', bonusMonth: 4 })).not.toContain('bonus-midyear')
  })
})

describe('명세서 맞춰보기', () => {
  it('실제 소득세를 넣으면 같은 세액이 나오는 설정을 찾는다', async () => {
    const { suggestTaxSettings, compareWithActual } = await import('../src/calc')
    const truth = calculate({ ...defaultInput(), taxDependents: 3, taxRate: 1 }, 'compat')
    const actualTax = truth.deductions.incomeTax.months[5]
    const best = suggestTaxSettings(defaultInput(), 'compat', 5, actualTax)[0]
    expect(best.diff).toBe(0)
    const d = compareWithActual(truth, 5, { incomeTax: actualTax, net: truth.netPay.months[5] + 100 })
    expect(d.find((x) => x.field === 'incomeTax')!.diff).toBe(0)
    expect(d.find((x) => x.field === 'net')!.diff).toBe(-100)
  })
})

describe('월별 실제 방식: 현행 규정 반영 (2026-10-03 검토 반영)', () => {
  const base = defaultInput(2026)
  it('정근수당 가산금: 재직 5~6년은 4만 원(엑셀은 5만 원)', () => {
    const x = { ...base, years: 5, grade: 14 }
    expect(calculate(x, 'standard').pay.longevityAddon.months[5]).toBe(40000)
    expect(calculate(x, 'compat').pay.longevityAddon.months[5]).toBe(50000)
    expect(calculate({ ...x, years: 7 }, 'standard').pay.longevityAddon.months[5]).toBe(50000)
  })
  it('명절휴가비는 그 달 일부만 근무해도 월봉급액 60%', () => {
    const x = { ...base, workStart: '2026-09-25' }
    const s = calculate(x, 'standard')
    const full = s.pay.base.months[9] // 10월은 만근 → 9월과 같은 호봉의 일할 전 본봉
    expect(s.pay.holidayBonus.months[8]).toBe(Math.floor((full * 0.6) / 10) * 10)
  })
  it('1일이 아닌 날 임용되면 그 달 건강보험료는 없다', () => {
    const s = calculate({ ...base, workStart: '2026-03-31' }, 'standard')
    expect(s.deductions.health.months[2]).toBe(0)
    expect(s.deductions.health.months[3]).toBeGreaterThan(0)
    expect(calculate({ ...base, workStart: '2026-03-01' }, 'standard').deductions.health.months[2]).toBeGreaterThan(0)
  })
  it('출근일수 15일 넘게 넣어도 정액분은 15일과 같다', () => {
    const a = calculate({ ...base, attendance: [0, ...Array(11).fill(22)] }, 'standard')
    const b = calculate({ ...base, attendance: [0, ...Array(11).fill(15)] }, 'standard')
    expect(a.pay.overtimeFixed.months).toEqual(b.pay.overtimeFixed.months)
  })
  it('기간제 국민연금은 과세급여 평균 × 4.75% (상한 이하)', () => {
    const s = calculate({ ...base, teacherType: 'fixedTerm', grade: 20 }, 'standard')
    const p = s.deductions.pension.months[5]
    expect(p).toBeGreaterThan(150000)
    expect(p).toBeLessThanOrEqual(Math.floor(6370000 * 0.0475))
  })
  it('상여가 있는 달 소득세는 그 달 전체를 간이세액표에 넣는 것보다 적다', async () => {
    const { getYearData } = await import('../src/calc')
    const s = calculate(base, 'standard')
    const i = s.pay.performanceBonus.months.findIndex((v) => v > 0)
    const d = getYearData(2026)
    const rows = d.income_tax.simplified_table
    const taxable = s.grossPay.months[i] - Math.min(s.pay.meal.months[i], 200000) - Math.min(s.pay.research.months[i], 200000)
    const naive = [...rows].reverse().find((r) => r.from_krw <= taxable)!.by_dependents[0]
    expect(s.deductions.incomeTax.months[i]).toBeLessThan(naive)
    // 나이스는 기지급 상여를 이후 달에도 12분의 1씩 반영한다.
    expect(s.deductions.incomeTax.months[i]).toBe(s.deductions.incomeTax.months[i + 1])
  })
  it('근무일이 너무 적어 실수령이 마이너스면 안내한다', () => {
    const s = calculate({ ...base, workStart: '2026-03-31', years: 0, grade: 9 }, 'compat')
    expect(s.warnings.map((w) => w.code)).toContain('negative-net')
  })
})

describe('저장값 범위 점검', () => {
  it('범위 밖 값은 고치거나 기본값으로 돌린다', () => {
    const r = sanitize({ prevH2Months: 60, stepMonth: 99, bonusMonth: 30, seolMonth: 0, bonusMonths: 0, mealAllowance: -500000, cert1Month: 'x', specialAllowance: 'hack', year: 2027 }, 2027)
    expect(r.prevH2Months).toBe(6)
    expect(r.stepMonth).toBe(defaultInput().stepMonth)
    expect(r.bonusMonth).toBe(4)
    expect(r.seolMonth).toBe(1)
    expect(r.bonusMonths).toBe(1)
    expect(r.mealAllowance).toBe(0)
    expect(r.cert1Month).toBeNull()
    expect(r.specialAllowance).toBe('none')
    expect(r.year).toBe(CURRENT_YEAR)
    expect(() => calculate(r)).not.toThrow()
  })
})

describe('간이세액표 본표 = 소득세법 시행령 [별표 2] (2026.2.27 개정) 원문', () => {
  // 원문을 옮긴 CSV와 데이터 파일을 칸 단위로 대조. 새 개정이 나오면 CSV를 바꾸고 다른 칸을 고친다.
  it('647구간 × 공제가족 1~11명 = 7,117칸이 모두 같다', () => {
    const d = getYearData(2026)
    const rows = officialTaxCsv.split('\n').filter((l: string) => l && !l.startsWith('#')).map((l: string) => l.split(',').map(Number))
    const ours = new Map(d.income_tax.simplified_table.map((r) => [r.from_k, r]))
    expect(rows.length).toBe(d.income_tax.simplified_table.length)
    const diffs: string[] = []
    let cells = 0
    for (const [from, to, ...tax] of rows) {
      const r = ours.get(from)
      if (!r) { diffs.push(`${from} 없음`); continue }
      if (r.to_k !== to) diffs.push(`${from} 구간 끝 ${r.to_k}≠${to}`)
      tax.forEach((v: number, i: number) => { cells++; if (r.by_dependents[i] !== v) diffs.push(`${from}천원 ${i + 1}명 ${r.by_dependents[i]}≠${v}`) })
    }
    expect(diffs).toEqual([])
    expect(cells).toBe(7117)
    expect(d.income_tax.simplified_table_revision).toBe('2026.2.27 개정')
  })
})

describe('간이세액표 자녀 차감 (2024.3 개정)', () => {
  it('자녀가 있으면 매달 소득세가 줄고, 0명이면 그대로다', () => {
    for (const mode of ['compat', 'standard'] as const) {
      const a = calculate({ ...defaultInput(), taxDependents: 4, taxChildren: 0 }, mode)
      const b = calculate({ ...defaultInput(), taxDependents: 4, taxChildren: 2 }, mode)
      for (let i = 0; i < 12; i++) expect(b.deductions.incomeTax.months[i]).toBeLessThanOrEqual(a.deductions.incomeTax.months[i])
      expect(b.deductions.incomeTax.total).toBeLessThan(a.deductions.incomeTax.total)
    }
  })
})

describe('경계 상황', () => {
  const base = defaultInput(2026)
  it('12월 승급이면 12월만 호봉이 하나 높다', () => {
    const r = calculate({ ...base, grade: 20, stepMonth: 12 })
    expect(r.grades.slice(0, 11).every((g) => g === 20)).toBe(true)
    expect(r.grades[11]).toBe(21)
  })
  it('50호봉(40호봉+근속가봉 10회)은 더 오르지 않고, 실제 방식에서는 재직년수는 계속 는다', () => {
    const c = calculate({ ...base, grade: 50, years: 40, stepMonth: 3 }, 'compat')
    const s = calculate({ ...base, grade: 50, years: 40, stepMonth: 3 }, 'standard')
    expect(Math.max(...c.grades)).toBe(50)
    expect(s.years[11]).toBe(41)
  })
  it('기간제가 8월 31일에 끝나면 9월부터 지급·공제가 없다', () => {
    const r = calculate({ ...base, teacherType: 'fixedTerm', grade: 14, years: 4, workEnd: '2026-08-31' }, 'standard')
    for (let i = 8; i < 12; i++) {
      expect(r.grossPay.months[i]).toBe(0)
      expect(r.totalDeductions.months[i]).toBe(0)
    }
  })
  it('교장은 초과근무 시간을 넣어도 시간외근무수당이 없다', () => {
    const r = calculate({ ...base, teacherType: 'principal', grade: 35, years: 28, overtimeHours: Array(12).fill(30) }, 'standard')
    expect(r.pay.overtime.total).toBe(0)
    expect(r.pay.overtimeFixed.total).toBe(0)
  })
  it('승급월이 지금 달 이후면 지금 호봉은 1월 호봉과 같다 (화면 변환 전제)', () => {
    const r = calculate({ ...base, grade: 20, stepMonth: 11 })
    expect(r.grades[9]).toBe(20)
    expect(r.grades[10]).toBe(21)
  })
})

describe('설명 문장 품질', () => {
  it('어떤 입력에서도 설명에 undefined·NaN·null이 섞이지 않는다', async () => {
    const { explainPay, explainDeduction, payLabel, deductionLabel, PAY_ITEMS: P, DEDUCTION_ITEMS: D } = await import('../src/calc')
    const cases: Partial<SalaryInput>[] = [
      {},
      { teacherType: 'fixedTerm', grade: 12, years: 2, workStart: '2026-03-02' },
      { teacherType: 'vicePrincipal', grade: 31, years: 25, overtimeHours: Array(12).fill(12) },
      { teacherType: 'principal', grade: 45, years: 33, specialAllowance: 'practical', seniorTeacher: true },
      { positionSupplement: 30000, familyAllowance: 170000, taxChildren: 2, taxDependents: 4, taxRate: 1.2, workEnd: '2026-08-15' },
    ]
    for (const c of cases) {
      for (const mode of ['compat', 'standard'] as const) {
        const r = calculate({ ...defaultInput(), ...c }, mode)
        for (let i = 0; i < 12; i++) {
          for (const k of P) {
            const t = explainPay(k, r, i) + payLabel(k, r)
            expect(t, `${mode} ${k} ${i + 1}월`).not.toMatch(/undefined|NaN|null/)
          }
          for (const k of D) {
            const t = explainDeduction(k, r, i) + deductionLabel(k, r)
            expect(t, `${mode} ${k} ${i + 1}월`).not.toMatch(/undefined|NaN|null/)
          }
        }
      }
    }
  })
})

describe('기준 데이터 파일', () => {
  it('모든 연도 파일이 필요한 값을 갖췄다', () => {
    for (const y of AVAILABLE_YEARS) expect(missingPaths(getYearData(y))).toEqual([])
    expect(missingPaths({ year: 2027 }).length).toBeGreaterThan(10)
  })
  it('새해 파일의 확인 필요 목록(_needs_review)이 비어 있다 — 비어 있지 않으면 배포하지 않는다', () => {
    for (const y of AVAILABLE_YEARS) expect({ year: y, todo: (getYearData(y) as unknown as { _needs_review?: string[] })._needs_review ?? [] }).toEqual({ year: y, todo: [] })
  })
  it('초과근무 단가가 그해 본봉으로 계산한 값과 같다 (본봉을 고치고 단가를 안 고친 경우를 잡는다)', () => {
    for (const y of AVAILABLE_YEARS) {
      const d = getYearData(y)
      for (const k of Object.keys(d.overtime.unit_rate) as (keyof typeof d.overtime.unit_rate)[])
        expect({ year: y, k, v: Math.abs(d.overtime.unit_rate[k] - overtimeUnitFormula(d, k)) < 0.01 }).toEqual({ year: y, k, v: true })
    }
  })
  it('화면에 적힌 엑셀 검증 조건 수가 정답지와 같다', () => {
    expect(fixtures.length).toBe(SITE.fixtureCount)
    expect(randomFixtures.length).toBe(SITE.randomFixtureCount)
  })
  it('모든 연도 × 직위 × 방식에서 기본값 계산이 된다', () => {
    for (const y of AVAILABLE_YEARS)
      for (const t of TYPES)
        for (const m of MODES) expect(allFinite(calculate({ ...defaultInput(y), teacherType: t }, m))).toBe(true)
  })
})

describe('6세 이하 자녀 보육 비과세 (실제 방식)', () => {
  const base = { ...defaultInput(2026), familyAllowance: 130000 }
  it('6세 이하 자녀가 있으면 실제 방식 소득세가 줄고, 엑셀 방식은 그대로', () => {
    const a = calculate(base, 'standard').deductions.incomeTax.total
    const b = calculate({ ...base, childcareChildren: 1 }, 'standard').deductions.incomeTax.total
    expect(b).toBeLessThan(a)
    expect(calculate({ ...base, childcareChildren: 1 }, 'compat').netPay.total).toBe(calculate(base, 'compat').netPay.total)
  })
})

describe('검토 10차 회귀 방지', () => {
  const base = defaultInput(2026)
  it('보육 비과세는 가족수당 중 자녀 몫까지만', () => {
    const x = { ...base, familyAllowance: 90000, childcareChildren: 1 }
    const a = calculate({ ...x, childcareChildren: 0 }, 'standard').taxBase[2]
    expect(a - calculate(x, 'standard').taxBase[2]).toBe(50000)
  })
  it('엑셀 소득세 오류 안내는 표의 \'-\' 구간에서만', () => {
    expect(calculate({ ...base, workEnd: '2026-02-28' }, 'compat').warnings.map((w) => w.code)).not.toContain('tax-below-table')
  })
  it('1월만 근무하면 중간 퇴직 소득세 안내를 하지 않는다', () => {
    expect(calculate({ ...base, workStart: '2026-01-15', workEnd: '2026-01-28' }, 'compat').warnings.map((w) => w.code)).not.toContain('excel-midyear-end')
  })
})

describe('명절휴가비 기준일 (실제 방식)', () => {
  const base = defaultInput(2026)
  it('설날(2/17) 뒤에 발령받으면 설 명절휴가비가 없다', () => {
    expect(calculate({ ...base, workStart: '2026-02-20' }, 'standard').pay.holidayBonus.months[1]).toBe(0)
    expect(calculate({ ...base, workStart: '2026-02-10' }, 'standard').pay.holidayBonus.months[1]).toBeGreaterThan(0)
  })
  it('추석날(9/25) 전에 퇴직하면 추석 명절휴가비가 없다', () => {
    expect(calculate({ ...base, workEnd: '2026-09-20' }, 'standard').pay.holidayBonus.months[8]).toBe(0)
    expect(calculate({ ...base, workEnd: '2026-09-30' }, 'standard').pay.holidayBonus.months[8]).toBeGreaterThan(0)
  })
  it('명절 달을 직접 바꾸면 그 달 근무 여부로 판단한다', () => {
    expect(calculate({ ...base, seolMonth: 1 }, 'standard').pay.holidayBonus.months[0]).toBeGreaterThan(0)
  })
})

describe('엑셀 특이점 안내', () => {
  const base = defaultInput(2026)
  it('10월 발령이면 엑셀 방식에서 기여금 0원 안내', () => {
    expect(calculate({ ...base, workStart: '2026-10-01' }, 'compat').warnings.map((w) => w.code)).toContain('excel-pension-zero')
    expect(calculate({ ...base, workStart: '2026-10-01' }, 'standard').warnings.map((w) => w.code)).not.toContain('excel-pension-zero')
  })
  it('8월 초과근무가 사라지는 엑셀 특이점 안내', () => {
    const x = { ...base, seolMonth: 1, overtimeHours: base.overtimeHours.map((_, i) => (i === 7 ? 10 : 0)) }
    expect(calculate(x, 'compat').pay.overtime.months[7]).toBe(0)
    expect(calculate(x, 'compat').warnings.map((w) => w.code)).toContain('excel-overtime-blank')
    expect(calculate(x, 'standard').pay.overtime.months[7]).toBeGreaterThan(0)
  })
  it('기간제 4월 국민연금 1/100 안내', () => {
    expect(calculate({ ...base, teacherType: 'fixedTerm' }, 'compat').warnings.map((w) => w.code)).toContain('excel-april-pension')
    expect(calculate({ ...base, teacherType: 'fixedTerm' }, 'standard').warnings.map((w) => w.code)).not.toContain('excel-april-pension')
  })
  it('중간 퇴직이면 엑셀 방식 소득세 안내', () => {
    expect(calculate({ ...base, workEnd: '2026-08-31' }, 'compat').warnings.map((w) => w.code)).toContain('excel-midyear-end')
    expect(calculate(base, 'compat').warnings).toEqual([])
  })
})

describe('보수인상률 직접 입력 (엑셀 O4 = 집계표 F1)', () => {
  it('고시 인상률로 다시 계산하면 데이터의 본봉표·초과근무 단가와 같다 (엑셀 E열·X열 공식 재현)', () => {
    const d = getYearData(CURRENT_YEAR)
    const re = withRaiseRate({ ...d, raise_rate: -1 }, d.raise_rate)
    for (const g of Object.keys(d.salary_table)) expect(re.salary_table[g][`base_${d.year}`], `${g}호봉`).toBe(d.salary_table[g][`base_${d.year}`])
    for (const k of Object.keys(d.overtime.unit_rate) as (keyof typeof d.overtime.unit_rate)[]) expect(re.overtime.unit_rate[k]).toBeCloseTo(d.overtime.unit_rate[k], 5)
    for (const [g, r] of Object.entries(d.pension_table.rows)) {
      expect(re.pension_table.rows[g].std_income_may_dec, `${g}호봉 5~12월 기준소득월액`).toBe(r.std_income_may_dec)
      expect(re.pension_table.rows[g].contribution_may_dec, `${g}호봉 5~12월 기여금`).toBe(r.contribution_may_dec)
    }
  })
  it('인상률을 바꾸면 13호봉 이상만 바뀌고, null이면 고시 값 그대로', () => {
    const d = getYearData(CURRENT_YEAR)
    const up = withRaiseRate(d, 0.05)
    expect(up.salary_table['12'][`base_${d.year}`]).toBe(d.salary_table['12'][`base_${d.year}`])
    expect(up.salary_table['13'][`base_${d.year}`]).toBeGreaterThan(d.salary_table['13'][`base_${d.year}`] as number)
    expect(withRaiseRate(d, null)).toBe(d)
    const a = calculate({ ...defaultInput(), raiseRate: null })
    const b = calculate({ ...defaultInput(), raiseRate: 0.05 })
    expect(b.pay.base.total).toBeGreaterThan(a.pay.base.total)
    expect(b.warnings.some((w) => w.code === 'raise-rate')).toBe(true)
    expect(sanitize({ raiseRate: 0.9 }).raiseRate).toBe(null)
    expect(sanitize({ raiseRate: 0.03 }).raiseRate).toBe(0.03)
  })
})

describe('화면에 보이는 계산(실제 방식)에는 엑셀 흔적이 없다', () => {
  it('경고·항목 이름·설명 문구에 "엑셀"이 나오지 않는다', () => {
    const bad: string[] = []
    const types: TeacherType[] = ['regular', 'fixedTerm', 'vicePrincipal', 'principal']
    for (const teacherType of types)
      for (const grade of [8, 15, 30, 45])
        for (const workStart of [`${CURRENT_YEAR}-01-01`, `${CURRENT_YEAR}-09-01`, `${CURRENT_YEAR}-10-15`])
          for (const workEnd of [`${CURRENT_YEAR}-12-31`, `${CURRENT_YEAR}-05-20`]) {
            if (workEnd < workStart) continue
            const r = calculate({ ...defaultInput(), teacherType, grade, workStart, workEnd, seolMonth: 1, pensionDone: grade > 40, overtimeHours: Array(12).fill(10), raiseRate: grade === 15 ? 0.05 : null }, 'standard')
            for (const w of r.warnings) if (w.message.includes('엑셀')) bad.push(`경고 ${w.code}`)
            for (const k of PAY_ITEMS) {
              if (r.pay[k].total && payLabel(k, r).includes('엑셀')) bad.push(`이름 ${k}`)
              for (let i = 0; i < 12; i++) if (r.pay[k].months[i] && explainPay(k, r, i).includes('엑셀')) bad.push(`설명 ${k} ${i + 1}월`)
            }
            for (const k of DEDUCTION_ITEMS) {
              if (r.deductions[k].total && deductionLabel(k, r).includes('엑셀')) bad.push(`이름 ${k}`)
              for (let i = 0; i < 12; i++) if (r.deductions[k].months[i] && explainDeduction(k, r, i).includes('엑셀')) bad.push(`설명 ${k} ${i + 1}월`)
            }
          }
    expect([...new Set(bad)]).toEqual([])
  })
})
